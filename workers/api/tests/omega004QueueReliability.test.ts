import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { runNotificationCron } from '../src/push/scheduler';
import type { Env } from '../src/types';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'workers/api/migrations');

class SqliteQueueD1 {
  public db: DatabaseSync;
  public sqlCount = 0;

  constructor() {
    this.db = new DatabaseSync(':memory:');
    this.db.exec('PRAGMA foreign_keys = ON;');
    for (const file of fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort()) {
      this.db.exec(fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'));
    }
  }

  public prepare(sql: string): D1PreparedStatement {
    const adapter = this;
    const params: unknown[] = [];
    const exec = <T>() => {
      adapter.sqlCount += 1;
      const norm = sql.trim().toUpperCase();
      const stmt = adapter.db.prepare(sql);
      const args = params as (string | number | null | Uint8Array)[];
      if (norm.startsWith('SELECT') || norm.startsWith('PRAGMA') || norm.startsWith('WITH')) {
        const rows = stmt.all(...args) as T[];
        return { results: rows, success: true, meta: { duration: 0, changes: 0, last_row_id: 0, served_by: 'sqlite', rows_read: rows.length, rows_written: 0, changed_db: false, size_after: 0 } };
      }
      const info = stmt.run(...args);
      return { results: [] as T[], success: true, meta: { duration: 0, changes: Number(info.changes ?? 0), last_row_id: 0, served_by: 'sqlite', rows_read: 0, rows_written: Number(info.changes ?? 0), changed_db: true, size_after: 0 } };
    };
    const s = {
      bind(...v: unknown[]) { params.push(...v); return s; },
      async all<T>() { return exec<T>(); },
      async first<T>() { return exec<T>().results[0] ?? null; },
      async run() { return exec(); },
    };
    return s as unknown as D1PreparedStatement;
  }

  public async batch<T>(stmts: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    const out: D1Result<T>[] = [];
    this.db.exec('BEGIN');
    try {
      for (const s of stmts) out.push(await (s as unknown as { all: () => Promise<D1Result<T>> }).all());
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
    return out;
  }
}

function seedQueueUser(
  d1: SqliteQueueD1,
  idx: number,
  opts: {
    enabled?: number;
    morningEnabled?: number;
    revoked?: boolean;
    type?: string;
    expired?: boolean;
    claimToken?: string | null;
    claimedAt?: string | null;
  } = {}
) {
  const now = '2026-12-15T10:00:00.000Z';
  const uid = `u-${idx}`;
  const did = `d-${idx}`;
  const sid = `s-${idx}`;
  d1.db.prepare('INSERT INTO users (id, created_at, updated_at) VALUES (?, ?, ?)').run(uid, now, now);
  d1.db
    .prepare('INSERT INTO user_devices (id, user_id, device_name, token_hash, revoked_at, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(did, uid, 'Phone', `h-${idx}`, opts.revoked ? now : null, now, now);
  d1.db
    .prepare(
      `INSERT INTO student_profiles (user_id, university_id, faculty_id, group_id, group_name, subgroup, timezone, source_mode, revision, updated_at)
       VALUES (?, 'lnu', '1005', 'ФЕП-33с', 'ФЕП-33с', 1, 'Europe/Kyiv', 'live', 1, ?)`
    )
    .run(uid, now);
  d1.db
    .prepare(
      `INSERT INTO notification_preferences (user_id, enabled, morning_enabled, morning_time, before_lesson_enabled, before_lesson_minutes, before_end_enabled, before_end_minutes, evening_enabled, evening_time, friday_enabled, friday_time, updated_at)
       VALUES (?, ?, ?, '07:30', 1, 15, 0, 5, 0, '20:00', 0, '18:00', ?)`
    )
    .run(uid, opts.enabled ?? 1, opts.morningEnabled ?? 1, now);
  d1.db
    .prepare(
      `INSERT INTO push_subscriptions (id, user_id, device_id, endpoint, p256dh, auth, fail_count, created_at)
       VALUES (?, ?, ?, ?, 'p256dh', 'auth', 0, ?)`
    )
    .run(sid, uid, did, `https://fcm.googleapis.com/fcm/send/q-${idx}`, now);
  d1.db
    .prepare(
      `INSERT INTO notification_delivery_queue (
         id, dedup_key, user_id, device_id, subscription_id, type, payload_json,
         scheduled_at, expires_at, next_retry_at, status, attempt_count, claim_token, claimed_at, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, '{"title":"T","body":"B"}', '2026-12-15T09:55:00.000Z', ?, '2026-12-15T09:55:00.000Z', 'pending', 0, ?, ?, ?, ?)`
    )
    .run(
      `q-${idx}`,
      `dk-${idx}`,
      uid,
      did,
      sid,
      opts.type ?? 'morning',
      opts.expired ? '2026-12-15T09:59:00.000Z' : '2026-12-15T12:00:00.000Z',
      opts.claimToken ?? null,
      opts.claimedAt ?? null,
      now,
      now
    );
}

describe('OMEGA-004: Notification Delivery Queue Preferences & Atomic Lease Claim Suite', () => {
  it('blocks queued items when globally disabled, type-disabled, revoked, or expired', async () => {
    const d1 = new SqliteQueueD1();
    seedQueueUser(d1, 1, { enabled: 0 }); // globally disabled
    seedQueueUser(d1, 2, { enabled: 1, morningEnabled: 0, type: 'morning' }); // type disabled
    seedQueueUser(d1, 3, { enabled: 1, revoked: true }); // revoked device
    seedQueueUser(d1, 4, { enabled: 1, expired: true }); // expired
    seedQueueUser(d1, 5, { enabled: 1, morningEnabled: 1, type: 'morning' }); // valid!

    const env = {
      DB: d1 as unknown as D1Database,
      VAPID_PUBLIC_KEY: 'pub',
      VAPID_PRIVATE_KEY: 'priv',
      VAPID_SUBJECT: 'mailto:t@uni.app',
      MAX_PUSH_SUBREQUESTS_PER_TICK: '40',
    } as unknown as Env;

    const origFetch = globalThis.fetch;
    const hitEndpoints: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      hitEndpoints.push(String(input));
      return new Response(null, { status: 201 });
    }) as typeof fetch;

    try {
      const stats = await runNotificationCron(env, new Date('2026-12-15T10:00:00.000Z'));
      // Only user 5 is eligible (will attempt push via dummy VAPID, failing locally on crypto key or succeeding)
      assert.equal(stats.attempted, 1, 'Only 1 of 5 queued items (valid user 5) must be attempted');
      const expRow = d1.db.prepare("SELECT status FROM notification_delivery_queue WHERE id = 'q-4'").get() as { status: string };
      assert.equal(expRow.status, 'expired');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('prevents overlapping Cron ticks from double-selecting claimed items and recovers stale claims after 4-min lease', async () => {
    const d1 = new SqliteQueueD1();
    // Freshly claimed 1 minute ago -> must NOT be selected by an overlapping tick
    seedQueueUser(d1, 1, {
      claimToken: 'active-other-tick',
      claimedAt: '2026-12-15T09:59:00.000Z',
    });
    // Interrupted tick claimed 5 minutes ago (> 4-min lease) -> MUST be recovered!
    seedQueueUser(d1, 2, {
      claimToken: 'crashed-tick',
      claimedAt: '2026-12-15T09:55:00.000Z',
    });
    // Unclaimed pending item -> MUST be claimed & processed!
    seedQueueUser(d1, 3);

    const env = {
      DB: d1 as unknown as D1Database,
      VAPID_PUBLIC_KEY: 'pub',
      VAPID_PRIVATE_KEY: 'priv',
      VAPID_SUBJECT: 'mailto:t@uni.app',
      MAX_PUSH_SUBREQUESTS_PER_TICK: '40',
    } as unknown as Env;

    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response(null, { status: 503 })) as typeof fetch;

    try {
      const stats = await runNotificationCron(env, new Date('2026-12-15T10:00:00.000Z'));
      // Users 2 (stale claim recovered) and 3 (unclaimed) attempted; User 1 (active claim) skipped!
      assert.equal(stats.attempted, 2, 'Active claim must be skipped; stale claim + unclaimed must be processed');
      const activeRow = d1.db.prepare("SELECT claim_token FROM notification_delivery_queue WHERE id = 'q-1'").get() as { claim_token: string };
      assert.equal(activeRow.claim_token, 'active-other-tick', 'Active lease of another tick must remain untouched');
      const recoveredRow = d1.db.prepare("SELECT claim_token, attempt_count FROM notification_delivery_queue WHERE id = 'q-2'").get() as { claim_token: string | null; attempt_count: number };
      assert.equal(recoveredRow.claim_token, null, 'Processed/retried item must release claim_token');
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});

it('rechecks retry eligibility if another tick released the lease after scheduling a retry', async () => {
  const d1 = new SqliteQueueD1();
  seedQueueUser(d1, 1, { enabled: 1, morningEnabled: 1, type: 'morning' });
  const prepare = d1.prepare.bind(d1);
  let raced = false;
  d1.prepare = (sql) => {
    if (sql.includes('SET claim_token = ?, claimed_at = ?')) {
      raced = true;
      d1.db.exec("UPDATE notification_delivery_queue SET next_retry_at='2026-12-15T10:05:00.000Z', attempt_count=1");
    }
    return prepare(sql);
  };
  const env = { DB: d1, VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv' } as unknown as Env;
  const stats = await runNotificationCron(env, new Date('2026-12-15T10:00:00Z'));
  assert.ok(raced);
  assert.equal(stats.attempted, 0);
  assert.equal(d1.db.prepare('SELECT attempt_count FROM notification_delivery_queue').get()?.attempt_count, 1);
});

it('never falls back to unleased delivery on a transient query error', async () => {
  const d1 = new SqliteQueueD1();
  seedQueueUser(d1, 1);
  const prepare = d1.prepare.bind(d1);
  d1.prepare = (sql) => {
    if (sql.includes('q.claim_token IS NULL')) throw new Error('temporary D1 failure');
    return prepare(sql);
  };
  const env = { DB: d1, VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv' } as unknown as Env;
  await assert.rejects(runNotificationCron(env, new Date('2026-12-15T10:00:00Z')), /temporary D1 failure/);
});

it('fails closed instead of using direct delivery when queue discovery fails', async () => {
  const d1 = new SqliteQueueD1();
  const prepare = d1.prepare.bind(d1);
  d1.prepare = (sql) => {
    if (sql.includes('sqlite_master')) throw new Error('queue discovery failed');
    return prepare(sql);
  };
  const env = { DB: d1, VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv' } as unknown as Env;
  await assert.rejects(runNotificationCron(env, new Date('2026-12-15T10:00:00Z')), /queue discovery failed/);
});
