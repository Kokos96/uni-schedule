import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { runNotificationCron } from '../src/push/scheduler';
import type { Env } from '../src/types';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'workers/api/migrations');

class InstrumentedSqliteD1 {
  public db: DatabaseSync;
  public sqlCount = 0;
  public executedPlans: Array<{ sql: string; plan: string[] }> = [];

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
      const args = params as (string | number | null | Uint8Array)[];
      if (norm.startsWith('SELECT')) {
        try {
          const planRows = adapter.db.prepare('EXPLAIN QUERY PLAN ' + sql).all(...args) as Array<{ detail?: string }>;
          adapter.executedPlans.push({
            sql: sql.replace(/\s+/g, ' ').trim().slice(0, 120),
            plan: planRows.map((r) => String(r.detail ?? '')),
          });
        } catch {
          // ignore
        }
      }
      const stmt = adapter.db.prepare(sql);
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

describe('OMEGA-007: Idle Cron Index-Search Plans & Warm Isolate Fast-Exit', () => {
  it('eliminates full-table SCAN on university_groups & academic_events and skips sqlite_master + Phase 2 on warm idle ticks', async () => {
    const d1 = new InstrumentedSqliteD1();
    const now = '2026-12-15T10:00:00.000Z';

    // Seed 500 university_groups & 500 academic_events to verify SEARCH (not SCAN) plans
    d1.db.exec('BEGIN');
    const ugIns = d1.db.prepare(
      `INSERT INTO university_groups (id, university_id, faculty_id, group_code, group_name, group_name_norm, schedule_source_type, created_at)
       VALUES (?, 'lnu', '1005', ?, ?, ?, 'recurring', ?)`
    );
    const aeIns = d1.db.prepare(
      `INSERT INTO academic_events (id, university_id, faculty_id, group_id, scope_type, academic_year, semester_id, event_type, subject, event_date, start_time, confirmation_status, last_verified_at, updated_at)
       VALUES (?, 'lnu', '1005', ?, 'group', '2026-2027', '2026-fall', 'exam', 'Фізика', '2026-12-20', '10:00', 'confirmed', ?, ?)`
    );
    for (let i = 0; i < 500; i += 1) {
      const g = `ФЕП-${100 + i}`;
      ugIns.run(`lnu:${g}`, g, g, g.toUpperCase(), now);
      aeIns.run(`ev-${i}`, `lnu:${g}`, now, now);
    }
    // Seed 10 active subscribers across 5 groups
    for (let i = 0; i < 10; i += 1) {
      const g = `ФЕП-${100 + (i % 5)}`;
      d1.db.prepare('INSERT INTO users (id, created_at, updated_at) VALUES (?, ?, ?)').run(`u-${i}`, now, now);
      d1.db.prepare('INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)').run(`d-${i}`, `u-${i}`, 'Phone', `h-${i}`, now, now);
      d1.db.prepare(`INSERT INTO student_profiles (user_id, university_id, faculty_id, group_id, group_name, subgroup, timezone, source_mode, revision, updated_at) VALUES (?, 'lnu', '1005', ?, ?, 1, 'Europe/Kyiv', 'live', 1, ?)`).run(`u-${i}`, g, g, now);
      d1.db.prepare(`INSERT INTO notification_preferences (user_id, enabled, morning_enabled, morning_time, updated_at) VALUES (?, 1, 1, '07:30', ?)`).run(`u-${i}`, now);
      d1.db.prepare(`INSERT INTO push_subscriptions (id, user_id, device_id, endpoint, p256dh, auth, fail_count, created_at) VALUES (?, ?, ?, ?, 'p', 'a', 0, ?)`).run(`s-${i}`, `u-${i}`, `d-${i}`, `https://fcm.googleapis.com/fcm/send/o7-${i}`, now);
    }
    d1.db.exec('COMMIT');

    const env = {
      DB: d1 as unknown as D1Database,
      VAPID_PUBLIC_KEY: 'pub',
      VAPID_PRIVATE_KEY: 'priv',
      VAPID_SUBJECT: 'mailto:t@uni.app',
      MAX_PUSH_SUBREQUESTS_PER_TICK: '40',
    } as unknown as Env;

    // Tick 1 (cold isolate): caches hasDurableQueue
    d1.sqlCount = 0;
    d1.executedPlans = [];
    await runNotificationCron(env, new Date('2026-12-15T15:00:00.000Z'));
    const coldSql = d1.sqlCount;

    // Tick 2 (warm isolate): skips sqlite_master AND skips Phase 2 dueRes (empty queue)
    d1.sqlCount = 0;
    d1.executedPlans = [];
    await runNotificationCron(env, new Date('2026-12-15T15:05:00.000Z'));
    const warmSql = d1.sqlCount;

    assert.ok(warmSql < coldSql, `Warm tick (${warmSql}) must execute fewer SQL than cold tick (${coldSql})`);
    assert.ok(warmSql <= 9, `Warm idle tick with 10 subs / 5 groups must be <= 9 SQL (got ${warmSql})`);

    // Verify ZERO full table scans on university_groups and ZERO full index scans on academic_events!
    for (const p of d1.executedPlans) {
      const joined = p.plan.join(' | ');
      assert.ok(!joined.includes('SCAN university_groups'), `Unexpected full SCAN university_groups: ${p.sql} -> ${joined}`);
      assert.ok(!joined.includes('SCAN academic_events'), `Unexpected full SCAN academic_events: ${p.sql} -> ${joined}`);
    }
    console.log('OMEGA007_PLANS_OK', JSON.stringify({ coldSql, warmSql, checkedPlans: d1.executedPlans.length }));
  });
});
