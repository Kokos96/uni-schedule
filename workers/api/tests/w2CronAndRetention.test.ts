import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import { pruneOperationalTables, runNotificationCron } from '../src/push/scheduler';
import { clearVapidCaches, createVapidJwt } from '../src/push/webPush';
import type { Env } from '../src/types';
import { RealSqliteD1 } from './helpers/realSqliteD1';

const MIGRATIONS_DIR = path.join(process.cwd(), 'workers/api/migrations');

async function generateVapid() {
  const pair = (await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  )) as CryptoKeyPair;
  const pubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const toB64Url = (b: Uint8Array) =>
    Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { publicKey: toB64Url(pubRaw), privateKey: jwk.d!, subject: 'mailto:test@uni-schedule.app' };
}

describe('Wave 2 (V5-026 & V5-028): Cron VAPID cache, subrequest budget & D1 TTL retention', () => {
  it('caches imported VAPID signing key and per-origin JWT across repeated pushes', async () => {
    clearVapidCaches();
    const vapid = await generateVapid();
    const nowSec = Math.floor(Date.now() / 1000);

    const jwt1 = await createVapidJwt('https://fcm.googleapis.com/fcm/send/sub-1', vapid, nowSec);
    const jwt2 = await createVapidJwt('https://fcm.googleapis.com/fcm/send/sub-2', vapid, nowSec + 10);
    const jwtApple = await createVapidJwt('https://web.push.apple.com/sub-3', vapid, nowSec + 10);

    assert.equal(jwt1, jwt2, 'Same-origin push endpoints should reuse cached VAPID JWT within validity window');
    assert.notEqual(jwt1, jwtApple, 'Different push provider origins must receive distinct aud JWTs');
  });

  it('defers excess pushes cleanly under MAX_PUSH_SUBREQUESTS_PER_TICK and delivers them on the next tick with 0 losses', async () => {
    const db = new RealSqliteD1(':memory:');
    const origFetch = globalThis.fetch;
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const now = '2026-12-08T06:00:00.000Z';
      const vapid = await generateVapid();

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

      for (let i = 0; i < 15; i += 1) {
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
          .run(`s_${i}`, uId, `d_${i}`, `https://fcm.googleapis.com/fcm/send/budget_${i}`, p256dh, auth, now);
        db.sqlite
          .prepare(
            `INSERT INTO notification_preferences (user_id, enabled, morning_enabled, morning_time, before_lesson_enabled, evening_enabled, friday_enabled, updated_at)
             VALUES (?, 1, 1, '08:00', 0, 0, 0, ?)`
          )
          .run(uId, now);
      }

      let pushCalls = 0;
      globalThis.fetch = (async () => {
        pushCalls += 1;
        return new Response('', { status: 201 });
      }) as typeof fetch;

      const env = {
        DB: db.asD1(),
        VAPID_PUBLIC_KEY: vapid.publicKey,
        VAPID_PRIVATE_KEY: vapid.privateKey,
        VAPID_SUBJECT: vapid.subject,
        MAX_PUSH_SUBREQUESTS_PER_TICK: '10',
      } as unknown as Env;

      // Tick 1: sends exactly 10, defers 5 without burning their dedup_keys
      const tick1 = await runNotificationCron(env, new Date(now));
      assert.equal(tick1.sent, 10);
      assert.equal(tick1.deferredByBudget, 5);
      assert.equal(pushCalls, 10);

      // Tick 2 (1 minute later, still in 08:00 window): delivers remaining 5 cleanly!
      const tick2 = await runNotificationCron(env, new Date('2026-12-08T06:01:00.000Z'));
      assert.equal(tick2.sent, 5);
      assert.equal(tick2.deduplicated, 10);
      assert.equal(pushCalls, 15, 'All 15 subscribers must receive exactly 1 notification across 2 ticks');
    } finally {
      globalThis.fetch = origFetch;
      db.close();
    }
  });

  it('prunes expired operational rows while strictly preserving history_backfill markers (V5-028)', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const now = new Date('2026-12-08T01:02:00.000Z'); // 03:02 Kyiv
      const nowIso = now.toISOString();
      const oldIso = '2026-01-01T00:00:00.000Z';

      db.sqlite.prepare(`INSERT INTO users (id, created_at, updated_at) VALUES ('u1', ?, ?)`).run(oldIso, oldIso);
      db.sqlite
        .prepare(`INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at) VALUES ('d1', 'u1', 'D', 'h1', ?, ?)`)
        .run(oldIso, oldIso);
      db.sqlite
        .prepare(`INSERT INTO push_subscriptions (id, user_id, device_id, endpoint, p256dh, auth, fail_count, created_at) VALUES ('s1', 'u1', 'd1', 'https://fcm.googleapis.com/fcm/send/x', 'p', 'a', 0, ?)`)
        .run(oldIso);

      // Expired & fresh rate_limit_buckets
      db.sqlite.prepare(`INSERT INTO rate_limit_buckets (bucket_key, count, reset_at) VALUES ('old_ip', 5, 1000)`).run();
      db.sqlite
        .prepare(`INSERT INTO rate_limit_buckets (bucket_key, count, reset_at) VALUES ('fresh_ip', 1, ?)`)
        .run(Math.floor(now.getTime() / 1000) + 60);

      // Expired & fresh notification_logs
      db.sqlite
        .prepare(`INSERT INTO notification_logs (id, user_id, device_id, subscription_id, dedup_key, type, status, sent_at) VALUES ('n_old', 'u1', 'd1', 's1', 'k_old', 'morning', 'sent', ?)`)
        .run(oldIso);
      db.sqlite
        .prepare(`INSERT INTO notification_logs (id, user_id, device_id, subscription_id, dedup_key, type, status, sent_at) VALUES ('n_new', 'u1', 'd1', 's1', 'k_new', 'morning', 'sent', ?)`)
        .run(nowIso);

      // Old normal sync log (MUST delete) vs old history_backfill marker (MUST preserve!)
      db.sqlite
        .prepare(`INSERT INTO schedule_sync_logs (id, group_id, status, entries_count, error_message, synced_at) VALUES ('sl_old', 'lnu:G1', 'success', 10, NULL, ?)`)
        .run(oldIso);
      db.sqlite
        .prepare(`INSERT INTO schedule_sync_logs (id, group_id, status, entries_count, error_message, synced_at) VALUES ('sl_bf', 'lnu:G1', 'success', 5, 'history_backfill:2026-09-01..2026-09-30', ?)`)
        .run(oldIso);

      const res = await pruneOperationalTables(db.asD1(), now);
      assert.equal(res.rateLimitBucketsDeleted, 1);
      assert.equal(res.notificationLogsDeleted, 1);
      assert.equal(res.scheduleSyncLogsDeleted, 1);

      // Verify history_backfill marker survived untouched!
      const bfSurvived = db.sqlite.prepare(`SELECT id FROM schedule_sync_logs WHERE id = 'sl_bf'`).get();
      assert.ok(bfSurvived, 'history_backfill:% marker MUST survive TTL pruning');
      const freshRateSurvived = db.sqlite.prepare(`SELECT bucket_key FROM rate_limit_buckets WHERE bucket_key = 'fresh_ip'`).get();
      assert.ok(freshRateSurvived, 'Active rate limit bucket MUST survive');
    } finally {
      db.close();
    }
  });
});
