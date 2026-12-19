import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { runNotificationCron } from '../src/push/scheduler';
import type { Env } from '../src/types';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'workers/api/migrations');

interface SqlMetrics {
  statementsExecuted: number;
  readStatements: number;
  writeStatements: number;
  batchCalls: number;
  d1ApiInvocations: number;
  rowsReturned: number;
  rowsChanged: number;
}

class MeteredSqliteD1 {
  public db: DatabaseSync;
  public metrics: SqlMetrics = {
    statementsExecuted: 0,
    readStatements: 0,
    writeStatements: 0,
    batchCalls: 0,
    d1ApiInvocations: 0,
    rowsReturned: 0,
    rowsChanged: 0,
  };

  constructor() {
    this.db = new DatabaseSync(':memory:');
    this.db.exec('PRAGMA foreign_keys = ON;');
    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort();
    for (const file of files) {
      this.db.exec(fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'));
    }
  }

  public resetMetrics() {
    this.metrics = {
      statementsExecuted: 0,
      readStatements: 0,
      writeStatements: 0,
      batchCalls: 0,
      d1ApiInvocations: 0,
      rowsReturned: 0,
      rowsChanged: 0,
    };
  }

  public prepare(sql: string): D1PreparedStatement {
    return new MeteredStmt(this, sql) as unknown as D1PreparedStatement;
  }

  public async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    this.metrics.batchCalls += 1;
    this.metrics.d1ApiInvocations += 1;
    const out: D1Result<T>[] = [];
    this.db.exec('BEGIN');
    try {
      for (const s of statements as unknown as MeteredStmt[]) {
        out.push(s.execSync<T>(false));
      }
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
    return out;
  }
}

class MeteredStmt {
  public sql: string;
  public params: unknown[] = [];
  private d1: MeteredSqliteD1;

  constructor(d1: MeteredSqliteD1, sql: string) {
    this.d1 = d1;
    this.sql = sql;
  }

  public bind(...values: unknown[]) {
    this.params.push(...values);
    return this;
  }

  public execSync<T = unknown>(countApiCall = true): D1Result<T> {
    if (countApiCall) this.d1.metrics.d1ApiInvocations += 1;
    this.d1.metrics.statementsExecuted += 1;
    const norm = this.sql.trim().toUpperCase();
    const prep = this.d1.db.prepare(this.sql);
    const args = this.params as (string | number | null | Uint8Array)[];
    if (norm.startsWith('SELECT') || norm.startsWith('PRAGMA') || norm.startsWith('WITH')) {
      this.d1.metrics.readStatements += 1;
      const rows = prep.all(...args) as T[];
      this.d1.metrics.rowsReturned += rows.length;
      return {
        results: rows,
        success: true,
        meta: { duration: 0, changes: 0, last_row_id: 0, served_by: 'sqlite', rows_read: rows.length, rows_written: 0, changed_db: false, size_after: 0 },
      };
    }
    this.d1.metrics.writeStatements += 1;
    const info = prep.run(...args);
    const ch = Number(info.changes ?? 0);
    this.d1.metrics.rowsChanged += ch;
    return {
      results: [] as T[],
      success: true,
      meta: { duration: 0, changes: ch, last_row_id: Number(info.lastInsertRowid ?? 0), served_by: 'sqlite', rows_read: 0, rows_written: ch, changed_db: ch > 0, size_after: 0 },
    };
  }

  public async all<T = unknown>(): Promise<D1Result<T>> { return this.execSync<T>(true); }
  public async first<T = unknown>(): Promise<T | null> { return (this.execSync<T>(true).results[0] ?? null); }
  public async run(): Promise<D1Result> { return this.execSync(true); }
}

function seedSubscribers(
  d1: MeteredSqliteD1,
  subCount: number,
  groupCount: number,
  options?: { addAcademicExam?: boolean; addPendingRetries?: number }
) {
  const now = '2026-12-15T09:00:00.000Z';
  d1.db
    .prepare(
      `INSERT OR IGNORE INTO universities (id, name, short_name, city, support_status)
       VALUES ('lnu', 'LNU', 'LNU', 'Lviv', 'live')`
    )
    .run();

  for (let g = 0; g < groupCount; g += 1) {
    const groupName = `ФЕП-${100 + g}`;
    const groupKey = `lnu:${groupName}`;
    const facultyId = g % 2 === 0 ? '1005' : '1006';
    d1.db
      .prepare(
        `INSERT INTO university_groups (id, university_id, faculty_id, group_code, group_name, group_name_norm, schedule_source_type, created_at)
         VALUES (?, 'lnu', ?, ?, ?, ?, 'recurring', ?)`
      )
      .run(groupKey, facultyId, groupName, groupName, groupName.toUpperCase(), now);
    d1.db
      .prepare(
        `INSERT INTO schedule_entries (
           group_id, lesson_id, lesson_date, day_of_week, pair_number, start_time, end_time,
           subject, lesson_type, teacher, room, building, subgroup, is_elective, status, updated_at
         ) VALUES (?, ?, NULL, 2, 1, '08:30', '09:50', ?, 'Лекція', 'Викладач', '101', 'Головний', NULL, 0, 'active', ?)`
      )
      .run(groupKey, `lesson-${g}-1`, `Предмет ${g}`, now);

    if (options?.addAcademicExam) {
      d1.db
        .prepare(
          `INSERT INTO academic_events (
             id, university_id, faculty_id, group_id, scope_type, academic_year, semester_id, event_type, subject,
             event_date, start_time, confirmation_status, last_verified_at, updated_at
           ) VALUES (?, 'lnu', ?, ?, 'group', '2026-2027', '2026-fall', 'exam', ?, '2026-12-16', '12:00', 'confirmed', ?, ?)`
        )
        .run(`ev-${g}`, facultyId, groupKey, `Іспит ${g}`, now, now);
    }
  }

  for (let i = 0; i < subCount; i += 1) {
    const uid = `u-${i}`;
    const did = `d-${i}`;
    const sid = `s-${i}`;
    const g = i % Math.max(1, groupCount);
    const groupName = `ФЕП-${100 + g}`;
    const facultyId = g % 2 === 0 ? '1005' : '1006';
    d1.db.prepare('INSERT INTO users (id, created_at, updated_at) VALUES (?, ?, ?)').run(uid, now, now);
    d1.db
      .prepare('INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(did, uid, 'Phone', `h-${i}`, now, now);
    d1.db
      .prepare(
        `INSERT INTO student_profiles (
           user_id, university_id, faculty_id, group_id, group_name, subgroup, timezone, source_mode, revision, updated_at
         ) VALUES (?, 'lnu', ?, ?, ?, 1, 'Europe/Kyiv', 'live', 1, ?)`
      )
      .run(uid, facultyId, groupName, groupName, now);
    d1.db
      .prepare(
        `INSERT INTO notification_preferences (
           user_id, enabled, morning_enabled, morning_time, before_lesson_enabled, before_lesson_minutes,
           before_end_enabled, before_end_minutes, evening_enabled, evening_time, friday_enabled, friday_time, updated_at
         ) VALUES (?, 1, 1, '07:30', 1, 15, 0, 5, 0, '20:00', 0, '18:00', ?)`
      )
      .run(uid, now);
    d1.db
      .prepare(
        `INSERT INTO push_subscriptions (
           id, user_id, device_id, endpoint, p256dh, auth, fail_count, created_at
         ) VALUES (?, ?, ?, ?, 'p256dh-dummy', 'auth-dummy', 0, ?)`
      )
      .run(sid, uid, did, `https://fcm.googleapis.com/fcm/send/sub-${i}`, now);
  }

  if (options?.addPendingRetries && subCount > 0) {
    for (let r = 0; r < options.addPendingRetries; r += 1) {
      const idx = r % subCount;
      d1.db
        .prepare(
          `INSERT INTO notification_delivery_queue (
             id, dedup_key, user_id, device_id, subscription_id, type, payload_json,
             scheduled_at, expires_at, next_retry_at, status, attempt_count, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, 'morning', '{"title":"t","body":"b"}', '2026-12-15T09:50:00.000Z', '2026-12-15T12:00:00.000Z', '2026-12-15T10:30:00.000Z', 'pending', 1, ?, ?)`
        )
        .run(`q-${r}`, `dk-${r}`, `u-${idx}`, `d-${idx}`, `s-${idx}`, now, now);
    }
  }
}

async function runScenario(
  label: string,
  subCount: number,
  groupCount: number,
  options?: { addAcademicExam?: boolean; addPendingRetries?: number }
) {
  const d1 = new MeteredSqliteD1();
  if (subCount > 0) seedSubscribers(d1, subCount, groupCount, options);
  d1.resetMetrics();

  const env = {
    DB: d1 as unknown as D1Database,
    VAPID_PUBLIC_KEY: 'dummy-pub',
    VAPID_PRIVATE_KEY: 'dummy-priv',
    VAPID_SUBJECT: 'mailto:test@uni-schedule.app',
    MAX_PUSH_SUBREQUESTS_PER_TICK: '40',
  } as unknown as Env;

  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response(null, { status: 201 })) as typeof fetch;
  const t0 = performance.now();
  const c0 = process.cpuUsage();
  let stats;
  try {
    stats = await runNotificationCron(env, new Date('2026-12-15T10:00:00.000Z'));
  } finally {
    globalThis.fetch = origFetch;
  }
  const cpu = process.cpuUsage(c0);
  const wallMs = Number((performance.now() - t0).toFixed(2));
  return {
    label,
    subCount,
    groupCount,
    wallMs,
    cpuUserMs: Number((cpu.user / 1000).toFixed(2)),
    ...d1.metrics,
    checked: stats.checkedSubscriptions,
    failed: stats.failed,
  };
}

describe('OMEGA-002: Cron Scheduler Batched SQL & Free Tier Ceiling Suite', () => {
  it('bounds SQL statements well below 50/invocation across 0..1000 subscribers and 1..100 distinct groups', async () => {
    const scenarios = [
      await runScenario('idle_0', 0, 0),
      await runScenario('sub1_g1', 1, 1),
      await runScenario('sub100_g1', 100, 1),
      await runScenario('sub100_g10', 100, 10),
      await runScenario('sub100_g100', 100, 100),
      await runScenario('sub1000_g1', 1000, 1),
      await runScenario('sub1000_g100', 1000, 100),
      await runScenario('acad_burst_100g', 100, 100, { addAcademicExam: true }),
      await runScenario('retry_workload_100', 100, 10, { addPendingRetries: 20 }),
    ];

    // Print machine-readable benchmark summary for Wave A BEFORE/AFTER report
    console.log('OMEGA002_BENCH=' + JSON.stringify(scenarios));

    const g100 = scenarios.find((s) => s.label === 'sub100_g100')!;
    const s1000g100 = scenarios.find((s) => s.label === 'sub1000_g100')!;
    const acadBurst = scenarios.find((s) => s.label === 'acad_burst_100g')!;
    assert.equal(g100.checked, 100);
    assert.equal(g100.failed, 0);
    assert.ok(
      g100.statementsExecuted <= 25,
      `100 subs / 100 groups must stay <= 25 SQL statements (got ${g100.statementsExecuted})`
    );
    assert.ok(
      s1000g100.statementsExecuted <= 35,
      `1000 subs / 100 groups must stay <= 35 SQL statements (got ${s1000g100.statementsExecuted})`
    );
    assert.ok(
      acadBurst.statementsExecuted <= 45,
      `100-group academic burst must stay <= 45 SQL statements under Free cap (got ${acadBurst.statementsExecuted})`
    );
  });

  it('preserves strict cross-faculty academic scope isolation when batching', async () => {
    const d1 = new MeteredSqliteD1();
    const now = '2026-12-15T09:00:00.000Z';
    d1.db.prepare(`INSERT OR IGNORE INTO universities (id, name, short_name, city, support_status) VALUES ('lnu','LNU','LNU','Lviv','live')`).run();
    // Group belongs to faculty 1005, but user profile claims mismatched faculty 1006 -> must NOT leak 1005 events
    d1.db.prepare(`INSERT INTO university_groups (id, university_id, faculty_id, group_code, group_name, group_name_norm, schedule_source_type, created_at) VALUES ('lnu:ФЕП-33с','lnu','1005','ФЕП-33с','ФЕП-33с','ФЕП-33С','recurring',?)`).run(now);
    d1.db.prepare(`INSERT INTO academic_events (id, university_id, faculty_id, group_id, scope_type, academic_year, semester_id, event_type, subject, event_date, start_time, confirmation_status, last_verified_at, updated_at) VALUES ('ev-1005','lnu','1005','lnu:ФЕП-33с','group','2026-2027','2026-fall','exam','Фізика','2026-12-16','12:00','confirmed',?,?)`).run(now, now);
    d1.db.prepare('INSERT INTO users (id, created_at, updated_at) VALUES (?, ?, ?)').run('u-mismatch', now, now);
    d1.db.prepare('INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)').run('d-mismatch', 'u-mismatch', 'Phone', 'h-m', now, now);
    d1.db.prepare(`INSERT INTO student_profiles (user_id, university_id, faculty_id, group_id, group_name, subgroup, timezone, source_mode, revision, updated_at) VALUES ('u-mismatch','lnu','1006','ФЕП-33с','ФЕП-33с',1,'Europe/Kyiv','live',1,?)`).run(now);
    d1.db.prepare(`INSERT INTO notification_preferences (user_id, enabled, exam_24h_enabled, updated_at) VALUES ('u-mismatch',1,1,?)`).run(now);
    d1.db.prepare(`INSERT INTO push_subscriptions (id, user_id, device_id, endpoint, p256dh, auth, fail_count, created_at) VALUES ('s-m','u-mismatch','d-mismatch','https://fcm.googleapis.com/fcm/send/m','p','a',0,?)`).run(now);

    const env = {
      DB: d1 as unknown as D1Database,
      VAPID_PUBLIC_KEY: 'dummy-pub',
      VAPID_PRIVATE_KEY: 'dummy-priv',
      VAPID_SUBJECT: 'mailto:test@uni-schedule.app',
      MAX_PUSH_SUBREQUESTS_PER_TICK: '40',
    } as unknown as Env;

    const stats = await runNotificationCron(env, new Date('2026-12-15T10:00:00.000Z'));
    assert.equal(stats.checkedSubscriptions, 1);
    assert.equal(stats.sent, 0);
    const queued = d1.db.prepare('SELECT COUNT(*) AS cnt FROM notification_delivery_queue').get() as { cnt: number };
    assert.equal(queued.cnt, 0, 'Mismatched faculty must never enqueue another faculty academic exam');
  });
});
