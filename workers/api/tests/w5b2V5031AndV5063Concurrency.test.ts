import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import { handleLinkDevice, MAX_ACTIVE_DEVICES_PER_USER } from '../src/routes/authDevices';
import {
  handleListPushSubscriptions,
  handleUpdateNotificationPreferences,
  handleUpsertPushSubscription,
} from '../src/routes/push';
import type { AuthContext, Env } from '../src/types';
import { RealSqliteD1 } from './helpers/realSqliteD1';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'workers/api/migrations');

function makeValidPushKeys(): { p256dh: string; auth: string } {
  const b64u = (len: number) =>
    Buffer.from(crypto.getRandomValues(new Uint8Array(len)))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
  return { p256dh: b64u(65), auth: b64u(16) };
}

describe('Wave 5B.2 — V5-031 Server Concurrency & V5-063 Device Registration Integrity', () => {
  it('returns 409 CONFLICT (not 201) when push endpoint ownership conflict occurs in SQLite upsert (V5-031)', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const now = '2026-12-09T12:00:00.000Z';
      db.sqlite.exec(`
        INSERT INTO users (id, created_at, updated_at) VALUES ('u1', '${now}', '${now}'), ('u2', '${now}', '${now}');
        INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at)
        VALUES ('d1', 'u1', 'iPhone 1', 'h1', '${now}', '${now}'), ('d2', 'u2', 'iPhone 2', 'h2', '${now}', '${now}');
      `);

      const env: Env = { DB: db.asD1() };
      const endpoint = 'https://fcm.googleapis.com/fcm/send/shared-endpoint-race';
      const keys = makeValidPushKeys();

      // User 1 registers endpoint first
      const r1 = await handleUpsertPushSubscription(
        new Request('https://api.example/api/push/subscriptions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint, keys }),
        }),
        { userId: 'u1', deviceId: 'd1' } as AuthContext,
        env,
        {}
      );
      assert.equal(r1.status, 201);

      // Simulate TOCTOU race: wrap DB so pre-SELECT returns null, forcing SQL ON CONFLICT WHERE guard to catch conflict
      const baseD1 = db.asD1();
      const raceD1 = {
        prepare(sql: string) {
          const stmt = baseD1.prepare(sql);
          if (sql.includes('SELECT user_id FROM push_subscriptions WHERE endpoint = ?')) {
            return {
              bind(..._args: unknown[]) {
                return {
                  async first() {
                    return null;
                  },
                };
              },
            } as unknown as D1PreparedStatement;
          }
          return stmt;
        },
        batch: baseD1.batch.bind(baseD1),
      } as unknown as D1Database;

      const r2 = await handleUpsertPushSubscription(
        new Request('https://api.example/api/push/subscriptions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint, keys: makeValidPushKeys() }),
        }),
        { userId: 'u2', deviceId: 'd2' } as AuthContext,
        { DB: raceD1 },
        {}
      );
      assert.equal(r2.status, 409, 'Ownership conflict in SQLite upsert must return 409, never 201');

      const owner = db.sqlite
        .prepare(`SELECT user_id FROM push_subscriptions WHERE endpoint = ?`)
        .get(endpoint) as { user_id: string };
      assert.equal(owner.user_id, 'u1', 'Original owner subscription must remain intact');
    } finally {
      db.close();
    }
  });

  it('preserves both changes on concurrent partial PUT /api/push/preferences (V5-031)', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const now = '2026-12-09T12:00:00.000Z';
      db.sqlite.exec(`
        INSERT INTO users (id, created_at, updated_at) VALUES ('u-pref', '${now}', '${now}');
        INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at)
        VALUES ('d-pref', 'u-pref', 'iPhone', 'hp', '${now}', '${now}');
        INSERT INTO notification_preferences (user_id, enabled, morning_enabled, evening_enabled, updated_at)
        VALUES ('u-pref', 1, 1, 1, '${now}');
      `);

      const env: Env = { DB: db.asD1() };
      const auth = { userId: 'u-pref', deviceId: 'd-pref' } as AuthContext;

      const [resA, resB] = await Promise.all([
        handleUpdateNotificationPreferences(
          new Request('https://api.example/api/push/preferences', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ morningEnabled: false }),
          }),
          auth,
          env,
          {}
        ),
        handleUpdateNotificationPreferences(
          new Request('https://api.example/api/push/preferences', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ eveningEnabled: false }),
          }),
          auth,
          env,
          {}
        ),
      ]);
      assert.equal(resA.status, 200);
      assert.equal(resB.status, 200);

      const finalRow = db.sqlite
        .prepare(`SELECT morning_enabled, evening_enabled FROM notification_preferences WHERE user_id = 'u-pref'`)
        .get() as { morning_enabled: number; evening_enabled: number };
      assert.equal(finalRow.morning_enabled, 0, 'morningEnabled=false must not be clobbered');
      assert.equal(finalRow.evening_enabled, 0, 'eveningEnabled=false must not be clobbered');
    } finally {
      db.close();
    }
  });

  it('enforces MAX_ACTIVE_DEVICES_PER_USER atomically under concurrent bursts & hides revoked device subscriptions (V5-063)', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const now = '2026-12-09T12:00:00.000Z';
      db.sqlite.exec(`INSERT INTO users (id, created_at, updated_at) VALUES ('u-dev', '${now}', '${now}');`);

      // Seed 8 active devices + 1 revoked device (revoked must not count against cap)
      for (let i = 0; i < 8; i += 1) {
        db.sqlite.exec(`
          INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at, revoked_at)
          VALUES ('dev-${i}', 'u-dev', 'Device ${i}', 'tok-${i}', '${now}', '${now}', NULL);
        `);
      }
      db.sqlite.exec(`
        INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at, revoked_at)
        VALUES ('dev-revoked', 'u-dev', 'Old Phone', 'tok-rev', '${now}', '${now}', '${now}');
      `);

      const env: Env = { DB: db.asD1(), TOKEN_PEPPER: 'test-pepper-1234567890' };
      const auth = { userId: 'u-dev', deviceId: 'dev-0' } as AuthContext;

      // Fire 5 concurrent link requests when 8 active exist -> exact 2 succeed, 3 rejected!
      const results = await Promise.all(
        Array.from({ length: 5 }, (_, idx) =>
          handleLinkDevice(
            new Request('https://api.example/api/auth/devices/link', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ deviceName: `Concurrent-${idx}` }),
            }),
            auth,
            env,
            {}
          )
        )
      );

      const created = results.filter((r) => r.status === 201).length;
      const rejected = results.filter((r) => r.status === 400).length;
      assert.equal(created, 2, 'Exactly 2 concurrent requests may succeed to reach cap 10');
      assert.equal(rejected, 3, 'Remaining 3 concurrent requests must fail with 400 DEVICE_LIMIT_EXCEEDED');

      const activeCount = db.sqlite
        .prepare(`SELECT COUNT(*) AS c FROM user_devices WHERE user_id = 'u-dev' AND revoked_at IS NULL`)
        .get() as { c: number };
      assert.equal(activeCount.c, MAX_ACTIVE_DEVICES_PER_USER);

      // Seed push subscriptions on 1 active device and 1 revoked device -> GET /api/push/subscriptions must hide revoked!
      const keys = makeValidPushKeys();
      db.sqlite.exec(`
        INSERT INTO push_subscriptions (id, user_id, device_id, endpoint, p256dh, auth, fail_count, created_at)
        VALUES
          ('sub-active', 'u-dev', 'dev-0', 'https://fcm.googleapis.com/fcm/send/active', '${keys.p256dh}', '${keys.auth}', 0, '${now}'),
          ('sub-revoked', 'u-dev', 'dev-revoked', 'https://fcm.googleapis.com/fcm/send/revoked', '${keys.p256dh}', '${keys.auth}', 0, '${now}');
      `);

      const listRes = await handleListPushSubscriptions(auth, env, {});
      assert.equal(listRes.status, 200);
      const listBody = (await listRes.json()) as { subscriptions: Array<{ id: string; deviceId: string }> };
      assert.equal(listBody.subscriptions.length, 1);
      assert.equal(listBody.subscriptions[0].id, 'sub-active');
    } finally {
      db.close();
    }
  });
});
