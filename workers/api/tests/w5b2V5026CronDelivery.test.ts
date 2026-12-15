import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runNotificationCron } from '../src/push/scheduler';
import type { Env } from '../src/types';
import { RealSqliteD1 } from './helpers/realSqliteD1';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'workers/api/migrations');

async function generateTestVapidKeys(): Promise<{ publicKey: string; privateKey: string; clientPub: string; clientAuth: string }> {
  const b64u = (bytes: Uint8Array) =>
    Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  const serverKp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const serverJwk = await crypto.subtle.exportKey('jwk', serverKp.privateKey);
  const serverPubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', serverKp.publicKey));

  const clientKp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const clientPubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', clientKp.publicKey));
  const authBytes = crypto.getRandomValues(new Uint8Array(16));

  return {
    publicKey: b64u(serverPubRaw),
    privateKey: serverJwk.d!,
    clientPub: b64u(clientPubRaw),
    clientAuth: b64u(authBytes),
  };
}

function seedSubscribers(
  db: RealSqliteD1,
  count: number,
  clientPub: string,
  clientAuth: string,
  opts: { morningTime?: string; beforeLessonEnabled?: number; lessonStart?: string } = {}
) {
  const now = '2026-12-09T05:00:00.000Z';
  const morningTime = opts.morningTime ?? '08:00';
  const beforeLessonEnabled = opts.beforeLessonEnabled ?? 0;
  const lessonStart = opts.lessonStart ?? '08:30';

  db.sqlite.exec(`
    INSERT OR IGNORE INTO university_groups (
      id, university_id, faculty_id, course, group_code, group_name, group_name_norm,
      last_synced_at, schedule_source_type, covered_from, covered_to, created_at
    ) VALUES (
      'lnu:ФЕП-33с', 'lnu', '1005', 3, 'ФЕП-33с', 'ФЕП-33с', 'феп-33с',
      '${now}', 'dated', '2026-12-01', '2026-12-31', '${now}'
    );
    INSERT OR IGNORE INTO schedule_entries (
      id, group_id, lesson_id, lesson_date, day_of_week, pair_number,
      start_time, end_time, subject, lesson_type, status, updated_at
    ) VALUES (
      'lnu:ФЕП-33с|2026-12-09|l-1', 'lnu:ФЕП-33с', 'l-1', '2026-12-09', 3, 1,
      '${lessonStart}', '09:50', 'Операційні системи', 'lecture', 'active', '${now}'
    );
  `);

  db.sqlite.exec('BEGIN');
  for (let i = 0; i < count; i += 1) {
    const uid = `u-${i}`;
    const did = `d-${i}`;
    const sid = `s-${i}`;
    const endpoint = `https://fcm.googleapis.com/fcm/send/sub-${i}`;
    db.sqlite.exec(`
      INSERT INTO users (id, created_at, updated_at) VALUES ('${uid}', '${now}', '${now}');
      INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at)
      VALUES ('${did}', '${uid}', 'iPhone', 'tok-${i}', '${now}', '${now}');
      INSERT INTO student_profiles (
        user_id, university_id, group_id, group_name, subgroup, timezone, updated_at, source_mode, revision
      ) VALUES ('${uid}', 'lnu', 'ФЕП-33с', 'ФЕП-33с', 1, 'Europe/Kyiv', '${now}', 'live', 1);
      INSERT INTO notification_preferences (
        user_id, enabled, morning_enabled, morning_time, before_lesson_enabled, before_lesson_minutes,
        before_end_enabled, before_end_minutes, evening_enabled, evening_time, friday_enabled, friday_time, updated_at
      ) VALUES ('${uid}', 1, ${beforeLessonEnabled ? 0 : 1}, '${morningTime}', ${beforeLessonEnabled}, 15, 0, 5, 0, '20:00', 0, '18:00', '${now}');
      INSERT INTO push_subscriptions (
        id, user_id, device_id, endpoint, p256dh, auth, fail_count, created_at
      ) VALUES ('${sid}', '${uid}', '${did}', '${endpoint}', '${clientPub}', '${clientAuth}', 0, '${now}');
    `);
  }
  db.sqlite.exec('COMMIT');
}

describe('Wave 5B.2 — V5-026 Durable Cron Delivery Architecture (*/5 * * * * Cadence)', () => {
  it('delivers all 50 subscribers across 08:00 -> 08:05 ticks under 40-subrequest Free cap with 0 starvation & 0 duplicates', async () => {
    const db = new RealSqliteD1(':memory:');
    const keys = await generateTestVapidKeys();
    const origFetch = globalThis.fetch;
    let fetchCalls = 0;

    try {
      db.applyMigrations(MIGRATIONS_DIR);
      seedSubscribers(db, 50, keys.clientPub, keys.clientAuth);

      const env: Env = {
        DB: db.asD1(),
        VAPID_PUBLIC_KEY: keys.publicKey,
        VAPID_PRIVATE_KEY: keys.privateKey,
        VAPID_SUBJECT: 'mailto:test@uni-schedule.app',
        MAX_PUSH_SUBREQUESTS_PER_TICK: '40',
      };

      globalThis.fetch = (async () => {
        fetchCalls += 1;
        return new Response(null, { status: 201 });
      }) as typeof fetch;

      // 2026-12-09 08:00 Europe/Kyiv (UTC+2 in winter) = 06:00 UTC
      const tick1 = await runNotificationCron(env, new Date('2026-12-09T06:00:00.000Z'));
      assert.equal(tick1.eligible, 50);
      assert.equal(tick1.sent, 40);
      assert.equal(tick1.externalRequests, 40);
      assert.equal(fetchCalls, 40);
      assert.equal(tick1.pendingQueueSize, 10, '10 deferred subscribers must remain in durable queue');

      // 2026-12-09 08:05 Europe/Kyiv (5 min later — outside 08:00 [0,5) window!)
      const tick2 = await runNotificationCron(env, new Date('2026-12-09T06:05:00.000Z'));
      assert.equal(tick2.sent, 10, 'All 10 deferred subscribers must be delivered at 08:05 with 0 starvation');
      assert.equal(tick2.pendingQueueSize, 0);
      assert.equal(fetchCalls, 50);

      // 2026-12-09 08:10 Europe/Kyiv -> 0 duplicate sends
      const tick3 = await runNotificationCron(env, new Date('2026-12-09T06:10:00.000Z'));
      assert.equal(tick3.sent, 0);
      assert.equal(fetchCalls, 50);
    } finally {
      globalThis.fetch = origFetch;
      db.close();
    }
  });

  it('enforces synchronous subrequest budget across retries (never overshoots) and recovers after 429 Retry-After', async () => {
    const db = new RealSqliteD1(':memory:');
    const keys = await generateTestVapidKeys();
    const origFetch = globalThis.fetch;
    let fetchCalls = 0;

    try {
      db.applyMigrations(MIGRATIONS_DIR);
      seedSubscribers(db, 4, keys.clientPub, keys.clientAuth);

      const env: Env = {
        DB: db.asD1(),
        VAPID_PUBLIC_KEY: keys.publicKey,
        VAPID_PRIVATE_KEY: keys.privateKey,
        MAX_PUSH_SUBREQUESTS_PER_TICK: '5',
      };

      let phase: 'rate_limited' | 'healthy' = 'rate_limited';
      globalThis.fetch = (async () => {
        fetchCalls += 1;
        if (phase === 'rate_limited') {
          return new Response(null, { status: 429, headers: { 'Retry-After': '240' } });
        }
        return new Response(null, { status: 201 });
      }) as typeof fetch;

      // Tick 1 (08:00): 4 subs each hit 429 Retry-After: 240 -> 4 fetches (<= budget 5), all queued for retry (NOT locked out!)
      const tick1 = await runNotificationCron(env, new Date('2026-12-09T06:00:00.000Z'));
      assert.ok(fetchCalls <= 5, `Total fetches (${fetchCalls}) must never exceed budget 5`);
      assert.equal(tick1.sent, 0);
      assert.equal(tick1.retried, 4);
      assert.equal(tick1.pendingQueueSize, 4);

      // Tick 2 (08:05): provider healthy -> all 4 retried and delivered!
      phase = 'healthy';
      const tick2 = await runNotificationCron(env, new Date('2026-12-09T06:05:00.000Z'));
      assert.equal(tick2.sent, 4, 'Failed/rate-limited sends must NOT be permanently blocked by UNIQUE(dedup_key)');
      assert.equal(tick2.pendingQueueSize, 0);
    } finally {
      globalThis.fetch = origFetch;
      db.close();
    }
  });

  it('expires overdue before_lesson reminders past max lateness (15 min) and cleans 410 subscriptions', async () => {
    const db = new RealSqliteD1(':memory:');
    const keys = await generateTestVapidKeys();
    const origFetch = globalThis.fetch;
    let fetchCalls = 0;

    try {
      db.applyMigrations(MIGRATIONS_DIR);
      // 3 subscribers with before_lesson 15m before 08:30 -> eligible at 08:15
      seedSubscribers(db, 3, keys.clientPub, keys.clientAuth, {
        beforeLessonEnabled: 1,
        lessonStart: '08:30',
      });

      const env: Env = {
        DB: db.asD1(),
        VAPID_PUBLIC_KEY: keys.publicKey,
        VAPID_PRIVATE_KEY: keys.privateKey,
        MAX_PUSH_SUBREQUESTS_PER_TICK: '1', // Only 1 push per tick!
      };

      globalThis.fetch = (async () => {
        fetchCalls += 1;
        // First sub returns 410 Gone
        return new Response(null, { status: 410 });
      }) as typeof fetch;

      // 08:15 Kyiv = 06:15 UTC: 3 eligible, 1 attempted -> 410 deleted, 2 deferred (expires_at = 08:30 Kyiv / 06:30 UTC)
      const tick1 = await runNotificationCron(env, new Date('2026-12-09T06:15:00.000Z'));
      assert.equal(tick1.eligible, 3);
      assert.equal(tick1.expiredDeleted, 1);
      assert.equal(tick1.pendingQueueSize, 2);

      // Jump to 08:35 Kyiv (06:35 UTC — 20 min late, past 15-min max lateness for before_lesson!)
      const tickLate = await runNotificationCron(env, new Date('2026-12-09T06:35:00.000Z'));
      assert.equal(tickLate.expiredByLateness, 2, 'Overdue before_lesson reminders must expire instead of arriving late');
      assert.equal(tickLate.sent, 0);
      assert.equal(fetchCalls, 1, 'Expired notifications must not trigger external fetches');
    } finally {
      globalThis.fetch = origFetch;
      db.close();
    }
  });
});
