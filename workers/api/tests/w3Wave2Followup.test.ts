import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import { pruneOperationalTables, runNotificationCron } from '../src/push/scheduler';
import { clearVapidCaches, createVapidJwt } from '../src/push/webPush';
import { handleLinkDevice } from '../src/routes/authDevices';
import type { Env } from '../src/types';
import { RealSqliteD1 } from './helpers/realSqliteD1';

const MIGRATIONS_DIR = path.join(process.cwd(), 'workers/api/migrations');

async function genVapid() {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  const pubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const b64 = (u: Uint8Array) =>
    Buffer.from(u).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { publicKey: b64(pubRaw), privateKey: jwk.d!, subject: 'mailto:followup@uni-schedule.app' };
}

describe('Wave 2 Follow-Up Verification (Sections 2.1 - 2.5)', () => {
  it('2.1: Multi-tick Cron under MAX_PUSH_SUBREQUESTS_PER_TICK=40 delivers 100/100 subscribers across 3 ticks with 0 starvation & 0 duplicates', async () => {
    const db = new RealSqliteD1(':memory:');
    const origFetch = globalThis.fetch;
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const now = '2026-12-08T06:00:00.000Z';
      const vapid = await genVapid();

      db.sqlite
        .prepare(
          `INSERT INTO university_groups (id, university_id, faculty_id, course, group_code, group_name, last_synced_at, schedule_source_type, covered_from, covered_to, created_at)
           VALUES ('lnu:ГРП-10', 'lnu', '1004', 1, 'ГРП-10', 'ГРП-10', ?, 'dated', '2026-12-05', '2026-12-22', ?)`
        )
        .run(now, now);
      db.sqlite
        .prepare(
          `INSERT INTO schedule_entries (id, group_id, lesson_id, lesson_date, day_of_week, pair_number, start_time, end_time, subject, lesson_type, is_elective, status, updated_at)
           VALUES ('lnu:ГРП-10|2026-12-08|l1', 'lnu:ГРП-10', 'l1', '2026-12-08', 2, 1, '08:30', '09:50', 'Algorithms', 'lecture', 0, 'active', ?)`
        )
        .run(now);

      const subPair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
        'deriveBits',
      ])) as CryptoKeyPair;
      const p256dh = Buffer.from(new Uint8Array(await crypto.subtle.exportKey('raw', subPair.publicKey)))
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
      const auth = Buffer.from(crypto.getRandomValues(new Uint8Array(16)))
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      db.sqlite.exec('BEGIN');
      for (let i = 0; i < 100; i += 1) {
        const uId = `u_${i}`;
        db.sqlite.prepare(`INSERT INTO users (id, created_at, updated_at) VALUES (?, ?, ?)`).run(uId, now, now);
        db.sqlite
          .prepare(
            `INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at)
             VALUES (?, ?, 'Dev', ?, ?, ?)`
          )
          .run(`d_${i}`, uId, `h_${i}`, now, now);
        db.sqlite
          .prepare(
            `INSERT INTO student_profiles (user_id, university_id, faculty_id, course, group_id, group_name, subgroup, source_mode, revision, updated_at)
             VALUES (?, 'lnu', '1004', 1, 'ГРП-10', 'ГРП-10', 1, 'live', 1, ?)`
          )
          .run(uId, now);
        db.sqlite
          .prepare(
            `INSERT INTO push_subscriptions (id, user_id, device_id, endpoint, p256dh, auth, fail_count, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
          )
          .run(`s_${i}`, uId, `d_${i}`, `https://fcm.googleapis.com/fcm/send/mt_${i}`, p256dh, auth, now);
        db.sqlite
          .prepare(
            `INSERT INTO notification_preferences (user_id, enabled, morning_enabled, morning_time, before_lesson_enabled, evening_enabled, friday_enabled, updated_at)
             VALUES (?, 1, 1, '08:00', 0, 0, 0, ?)`
          )
          .run(uId, now);
      }
      db.sqlite.exec('COMMIT');

      const deliveredEndpoints = new Set<string>();
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        assert.ok(!deliveredEndpoints.has(url), `Duplicate delivery detected for ${url}`);
        deliveredEndpoints.add(url);
        return new Response('', { status: 201 });
      }) as typeof fetch;

      const env = {
        DB: db.asD1(),
        VAPID_PUBLIC_KEY: vapid.publicKey,
        VAPID_PRIVATE_KEY: vapid.privateKey,
        VAPID_SUBJECT: vapid.subject,
        MAX_PUSH_SUBREQUESTS_PER_TICK: '40',
      } as unknown as Env;

      const t1 = await runNotificationCron(env, new Date('2026-12-08T06:00:00.000Z'));
      const t2 = await runNotificationCron(env, new Date('2026-12-08T06:01:00.000Z'));
      const t3 = await runNotificationCron(env, new Date('2026-12-08T06:02:00.000Z'));

      assert.equal(t1.sent, 40);
      assert.equal(t2.sent, 40);
      assert.equal(t3.sent, 20);
      assert.equal(t1.sent + t2.sent + t3.sent, 100);
      assert.equal(deliveredEndpoints.size, 100, 'Every single subscriber including tail #99 must be delivered once');
    } finally {
      globalThis.fetch = origFetch;
      db.close();
    }
  });

  it('2.2 & 2.3: Upgrade 0011 -> 0012 on populated DB preserves all user data; repeated pruneOperationalTables is idempotent', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      // Apply 0001..0011 first (simulate live production state)
      db.applyMigrations(MIGRATIONS_DIR, '0011_academic_calendar_session.sql');
      const oldIso = '2026-01-01T00:00:00.000Z';
      db.sqlite.prepare(`INSERT INTO users (id, created_at, updated_at) VALUES ('u_keep', ?, ?)`).run(oldIso, oldIso);
      db.sqlite
        .prepare(
          `INSERT INTO attendance_records (user_id, lesson_id, lesson_date, status, updated_at, server_updated_at)
           VALUES ('u_keep', 'l1', '2026-01-10', 'present', ?, ?)`
        )
        .run(oldIso, oldIso);
      db.sqlite
        .prepare(
          `INSERT INTO academic_event_completions (user_id, event_id, completed, updated_at)
           VALUES ('u_keep', 'ev_1', 1, ?)`
        )
        .run(oldIso);
      db.sqlite
        .prepare(
          `INSERT INTO schedule_sync_logs (id, group_id, status, entries_count, error_message, synced_at)
           VALUES ('bf_1', 'lnu:G1', 'success', 5, 'history_backfill:2026-09-01..2026-09-30', ?)`
        )
        .run(oldIso);

      // Now upgrade 0011 -> 0012 on populated DB
      const sql0012 = (await import('node:fs')).readFileSync(
        path.join(MIGRATIONS_DIR, '0012_wave2_indexes_and_hygiene.sql'),
        'utf8'
      );
      db.sqlite.exec(sql0012);

      // Run pruneOperationalTables twice (idempotency + missed window safety)
      const now = new Date('2026-12-08T01:02:00.000Z');
      await pruneOperationalTables(db.asD1(), now);
      const secondRun = await pruneOperationalTables(db.asD1(), now);
      assert.equal(secondRun.rateLimitBucketsDeleted, 0);
      assert.equal(secondRun.notificationLogsDeleted, 0);
      assert.equal(secondRun.scheduleSyncLogsDeleted, 0);

      // Verify ALL user data + backfill markers 100% preserved
      assert.ok(db.sqlite.prepare(`SELECT 1 FROM attendance_records WHERE user_id = 'u_keep'`).get());
      assert.ok(db.sqlite.prepare(`SELECT 1 FROM academic_event_completions WHERE user_id = 'u_keep'`).get());
      assert.ok(db.sqlite.prepare(`SELECT 1 FROM schedule_sync_logs WHERE id = 'bf_1'`).get());
    } finally {
      db.close();
    }
  });

  it('2.4 & 2.5: Revoking 1 of 10 devices re-enables linking; VAPID JWT rotates on expiry and key change', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const now = new Date().toISOString();
      db.sqlite.prepare(`INSERT INTO users (id, created_at, updated_at) VALUES ('u_rev', ?, ?)`).run(now, now);
      for (let i = 0; i < 10; i += 1) {
        db.sqlite
          .prepare(
            `INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at, revoked_at)
             VALUES (?, 'u_rev', ?, ?, ?, ?, NULL)`
          )
          .run(`d_${i}`, `Dev ${i}`, `hash_${i}`, now, now);
      }
      // Revoke device 9 -> active count becomes 9 -> linking succeeds (201) without deleting any device row
      db.sqlite.prepare(`UPDATE user_devices SET revoked_at = ? WHERE id = 'd_9'`).run(now);
      const env = { DB: db.asD1(), TOKEN_PEPPER: 'test-pepper-1234567890' } as unknown as Env;
      const res = await handleLinkDevice(
        new Request('https://api.test/api/devices/link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceName: 'New iPhone' }),
        }),
        { userId: 'u_rev', deviceId: 'd_0' },
        env,
        {}
      );
      assert.equal(res.status, 201);

      // 2.5 VAPID expiry & key rotation
      clearVapidCaches();
      const v1 = await genVapid();
      const v2 = await genVapid();
      const t0 = 1_700_000_000;
      const j1 = await createVapidJwt('https://fcm.googleapis.com/fcm/send/a', v1, t0);
      const j1Expired = await createVapidJwt('https://fcm.googleapis.com/fcm/send/a', v1, t0 + 12 * 3600);
      const j2KeyChanged = await createVapidJwt('https://fcm.googleapis.com/fcm/send/a', v2, t0);
      assert.notEqual(j1, j1Expired, 'Expired VAPID JWT must rotate cleanly');
      assert.notEqual(j1, j2KeyChanged, 'Changed VAPID key must not reuse stale key cache');
    } finally {
      db.close();
    }
  });
});
