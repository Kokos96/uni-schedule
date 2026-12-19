import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { handleGetAttendance, handleSyncAttendance } from '../src/routes/attendance';
import { handleClearSyncedAccountData } from '../src/routes/accountData';
import type { AuthContext, Env } from '../src/types';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'workers/api/migrations');

/**
 * Real SQLite 3 D1 adapter with optional pre-batch hook to deterministically
 * interleave concurrent requests (reproducing OMEGA-001 delayed-commit races).
 */
class SqliteTestD1 {
  public db: DatabaseSync;
  public beforeBatchHook: ((stmts: SqliteBoundStmt[]) => Promise<void>) | null = null;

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

  public prepare(sql: string): D1PreparedStatement {
    return new SqliteBoundStmt(this, sql) as unknown as D1PreparedStatement;
  }

  public async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    const boundStmts = statements as unknown as SqliteBoundStmt[];
    if (this.beforeBatchHook) {
      await this.beforeBatchHook(boundStmts);
    }
    const results: D1Result<T>[] = [];
    this.db.exec('BEGIN');
    try {
      for (const s of boundStmts) {
        results.push(s.execSync<T>());
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
    return results;
  }
}

class SqliteBoundStmt {
  public sql: string;
  public params: unknown[] = [];
  private adapter: SqliteTestD1;

  constructor(adapter: SqliteTestD1, sql: string) {
    this.adapter = adapter;
    this.sql = sql;
  }

  public bind(...values: unknown[]) {
    this.params.push(...values);
    return this;
  }

  public execSync<T = unknown>(): D1Result<T> {
    const trimmed = this.sql.trim().toUpperCase();
    const prepared = this.adapter.db.prepare(this.sql);
    const args = this.params as (string | number | null | Uint8Array)[];
    if (trimmed.startsWith('SELECT') || trimmed.startsWith('PRAGMA') || trimmed.startsWith('WITH')) {
      const rows = prepared.all(...args) as T[];
      return {
        results: rows,
        success: true,
        meta: {
          duration: 0,
          changes: 0,
          last_row_id: 0,
          served_by: 'node-sqlite',
          rows_read: rows.length,
          rows_written: 0,
          changed_db: false,
          size_after: 0,
        },
      };
    }
    const info = prepared.run(...args);
    return {
      results: [] as T[],
      success: true,
      meta: {
        duration: 0,
        changes: Number(info.changes ?? 0),
        last_row_id: Number(info.lastInsertRowid ?? 0),
        served_by: 'node-sqlite',
        rows_read: 0,
        rows_written: Number(info.changes ?? 0),
        changed_db: Number(info.changes ?? 0) > 0,
        size_after: 0,
      },
    };
  }

  public async all<T = unknown>(): Promise<D1Result<T>> {
    return this.execSync<T>();
  }

  public async first<T = unknown>(): Promise<T | null> {
    const res = this.execSync<T>();
    return res.results[0] ?? null;
  }

  public async run(): Promise<D1Result> {
    return this.execSync();
  }
}

function createHarness() {
  const d1 = new SqliteTestD1();
  const now = new Date().toISOString();
  d1.db
    .prepare('INSERT INTO users (id, created_at, updated_at) VALUES (?, ?, ?)')
    .run('user-1', now, now);
  d1.db
    .prepare('INSERT INTO users (id, created_at, updated_at) VALUES (?, ?, ?)')
    .run('user-2', now, now);
  d1.db
    .prepare(
      'INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run('dev-a', 'user-1', 'iPhone', 'hash-a', now, now);
  d1.db
    .prepare(
      'INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run('dev-b', 'user-1', 'Laptop', 'hash-b', now, now);
  d1.db
    .prepare(
      'INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run('dev-other', 'user-2', 'Other', 'hash-other', now, now);

  const env = { DB: d1 as unknown as D1Database } as Env;
  const authA: AuthContext = { userId: 'user-1', deviceId: 'dev-a' };
  const authB: AuthContext = { userId: 'user-1', deviceId: 'dev-b' };
  const authOther: AuthContext = { userId: 'user-2', deviceId: 'dev-other' };
  return { d1, env, authA, authB, authOther };
}

async function postSync(
  env: Env,
  auth: AuthContext,
  body: Record<string, unknown>
): Promise<{
  status: number;
  applied: number;
  skippedOlder: number;
  serverTime: string;
  syncCursor?: number;
  records: Array<{
    lessonId: string;
    lessonDate: string;
    status: string;
    updatedAt: string;
    serverVersion: number;
    serverUpdatedAt: string;
    syncSeq?: number;
    deviceId?: string;
  }>;
}> {
  const req = new Request('https://api.local/api/attendance/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const res = await handleSyncAttendance(req, auth, env, {});
  const json = (await res.json()) as {
    applied: number;
    skippedOlder: number;
    serverTime: string;
    syncCursor?: number;
    records: Array<{
      lessonId: string;
      lessonDate: string;
      status: string;
      updatedAt: string;
      serverVersion: number;
      serverUpdatedAt: string;
      syncSeq?: number;
      deviceId?: string;
    }>;
  };
  return { status: res.status, ...json };
}

describe('OMEGA-001: Attendance Sync Monotonic Cursor & Concurrency Regression Suite', () => {
  it('1. Delayed commit barrier (v5.1 cursor): Device B never skips Device A in-flight write', async () => {
    const { d1, env, authA, authB } = createHarness();
    const updatedAt = new Date().toISOString();

    let delayedOnce = false;
    let deviceBFirstCursor: number | undefined;
    let deviceBFirstServerTime = '';

    d1.beforeBatchHook = async (stmts) => {
      const isMutationBatch = stmts.some((s) => s.sql.includes('INSERT INTO attendance_records'));
      if (!delayedOnce && isMutationBatch) {
        delayedOnce = true;
        // Wait 30ms so wall clock advances, then let Device B finish a pull while Device A is in-flight
        await new Promise((r) => setTimeout(r, 30));
        const b1 = await postSync(env, authB, { mutations: [], lastSyncSeq: 0 });
        assert.equal(b1.status, 200);
        deviceBFirstCursor = b1.syncCursor;
        deviceBFirstServerTime = b1.serverTime;
        // Wait another 10ms before Device A actually commits
        await new Promise((r) => setTimeout(r, 10));
      }
    };

    const aRes = await postSync(env, authA, {
      mutations: [{ lessonId: 'L1', lessonDate: '2026-12-15', status: 'attended', updatedAt }],
    });
    assert.equal(aRes.status, 200);
    assert.equal(aRes.applied, 1);
    assert.equal(typeof aRes.syncCursor, 'number');
    assert.ok((aRes.syncCursor ?? 0) > (deviceBFirstCursor ?? 0));

    // Device B performs incremental sync using the cursor it got BEFORE Device A committed
    const b2 = await postSync(env, authB, {
      mutations: [],
      lastSyncSeq: deviceBFirstCursor,
      lastSyncAt: deviceBFirstServerTime,
    });
    assert.equal(b2.status, 200);
    assert.equal(b2.records.length, 1, 'Device B must observe Device A record on next incremental sync');
    assert.equal(b2.records[0]!.lessonId, 'L1');
    assert.equal(b2.records[0]!.status, 'attended');
  });

  it('2. Delayed commit barrier (legacy v5.0.0 client using only lastSyncAt): still observes delayed write', async () => {
    const { d1, env, authA, authB } = createHarness();
    const updatedAt = new Date().toISOString();

    let delayedOnce = false;
    let legacyLastSyncAt = '';

    d1.beforeBatchHook = async (stmts) => {
      const isMutationBatch = stmts.some((s) => s.sql.includes('INSERT INTO attendance_records'));
      if (!delayedOnce && isMutationBatch) {
        delayedOnce = true;
        await new Promise((r) => setTimeout(r, 30));
        const b1 = await postSync(env, authB, { mutations: [] });
        legacyLastSyncAt = b1.serverTime;
        await new Promise((r) => setTimeout(r, 15));
      }
    };

    const aRes = await postSync(env, authA, {
      mutations: [{ lessonId: 'L-legacy', lessonDate: '2026-12-15', status: 'absent', updatedAt }],
    });
    assert.equal(aRes.status, 200);

    // Legacy v5.0.0 client sends only lastSyncAt (no lastSyncSeq)
    const b2 = await postSync(env, authB, {
      mutations: [],
      lastSyncAt: legacyLastSyncAt,
    });
    assert.equal(b2.status, 200);
    assert.equal(b2.records.length, 1, 'Legacy v5.0.0 client must also see delayed commit');
    assert.equal(b2.records[0]!.lessonId, 'L-legacy');
  });

  it('3. Identical client timestamps across two devices: monotonic sync_seq delivers all records', async () => {
    const { env, authA, authB } = createHarness();
    const sameTs = '2026-12-15T10:00:00.000Z';

    const r1 = await postSync(env, authA, {
      mutations: [{ lessonId: 'L1', lessonDate: '2026-12-15', status: 'attended', updatedAt: sameTs }],
    });
    const r2 = await postSync(env, authB, {
      mutations: [{ lessonId: 'L2', lessonDate: '2026-12-15', status: 'excused', updatedAt: sameTs }],
      lastSyncSeq: 0,
    });
    assert.equal(r2.records.length, 2);

    // Device A pulls since r1.syncCursor — must see L2 even though updatedAt is identical
    const aPull = await postSync(env, authA, {
      mutations: [],
      lastSyncSeq: r1.syncCursor,
    });
    assert.equal(aPull.records.length, 1);
    assert.equal(aPull.records[0]!.lessonId, 'L2');
  });

  it('4. Concurrent update of same record preserves LWW + server_version and propagates winner', async () => {
    const { env, authA, authB } = createHarness();
    const t1 = '2026-12-15T10:00:00.000Z';
    const t2 = '2026-12-15T10:01:00.000Z';

    const r1 = await postSync(env, authA, {
      mutations: [{ lessonId: 'L1', lessonDate: '2026-12-15', status: 'attended', updatedAt: t1 }],
    });
    const r2 = await postSync(env, authB, {
      mutations: [{ lessonId: 'L1', lessonDate: '2026-12-15', status: 'absent', updatedAt: t2 }],
      lastSyncSeq: r1.syncCursor,
    });
    assert.equal(r2.applied, 1);
    assert.equal(r2.records[0]!.serverVersion, 2);
    assert.equal(r2.records[0]!.status, 'absent');

    // Older write from Device A is rejected by LWW
    const stale = await postSync(env, authA, {
      mutations: [{ lessonId: 'L1', lessonDate: '2026-12-15', status: 'excused', updatedAt: '2026-12-15T09:59:00.000Z' }],
      lastSyncSeq: r1.syncCursor,
    });
    assert.equal(stale.applied, 0);
    assert.equal(stale.skippedOlder, 1);
    assert.equal(stale.records[0]!.status, 'absent');
    assert.equal(stale.records[0]!.serverVersion, 2);
  });

  it('5. Tombstones, account-wide deletion, user isolation, full sync, repeated & interrupted sync', async () => {
    const { env, authA, authB, authOther } = createHarness();
    const t1 = '2026-12-15T10:00:00.000Z';
    const t2 = '2026-12-15T10:05:00.000Z';

    // Seed user-1 and user-2
    const seed = await postSync(env, authA, {
      mutations: [
        { lessonId: 'L1', lessonDate: '2026-12-15', status: 'attended', updatedAt: t1 },
        { lessonId: 'L2', lessonDate: '2026-12-15', status: 'absent', updatedAt: t1 },
      ],
    });
    await postSync(env, authOther, {
      mutations: [{ lessonId: 'L-other', lessonDate: '2026-12-15', status: 'attended', updatedAt: t1 }],
    });

    // User isolation: Device B sees only user-1 records on full sync
    const bFull = await postSync(env, authB, { mutations: [] });
    assert.equal(bFull.records.length, 2);
    assert.ok(bFull.records.every((r) => r.lessonId !== 'L-other'));

    // Single tombstone (unmarked)
    const tomb = await postSync(env, authA, {
      mutations: [{ lessonId: 'L1', lessonDate: '2026-12-15', status: 'unmarked', updatedAt: t2 }],
      lastSyncSeq: seed.syncCursor,
    });
    const bInc1 = await postSync(env, authB, { mutations: [], lastSyncSeq: bFull.syncCursor });
    assert.equal(bInc1.records.length, 1);
    assert.equal(bInc1.records[0]!.lessonId, 'L1');
    assert.equal(bInc1.records[0]!.status, 'unmarked');

    // Account-wide deletion advances sync_seq so Device B receives tombstones on incremental sync
    const clearReq = new Request('https://api.local/api/account/data', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirm: 'DELETE_SYNCED_DATA' }),
    });
    const clearRes = await handleClearSyncedAccountData(clearReq, authA, env, {});
    assert.equal(clearRes.status, 200);

    const bAfterClear = await postSync(env, authB, { mutations: [], lastSyncSeq: bInc1.syncCursor });
    assert.equal(bAfterClear.records.length, 2, 'Device B must receive all account-wide deletion tombstones');
    assert.ok(bAfterClear.records.every((r) => r.status === 'unmarked'));

    // Repeated request with same cursor is idempotent (0 records)
    const bRepeat = await postSync(env, authB, { mutations: [], lastSyncSeq: bAfterClear.syncCursor });
    assert.equal(bRepeat.records.length, 0);

    // Interrupted sync (re-sending old cursor) safely replays all rows since that cursor
    const bReplay = await postSync(env, authB, { mutations: [], lastSyncSeq: tomb.syncCursor });
    assert.equal(bReplay.records.length, 2);

    // GET /api/attendance?sinceSeq= also works
    const getRes = await handleGetAttendance(
      new URL(`https://api.local/api/attendance?sinceSeq=${bInc1.syncCursor}`),
      authB,
      env,
      {}
    );
    assert.equal(getRes.status, 200);
    const getJson = (await getRes.json()) as { records: unknown[]; syncCursor: number };
    assert.equal(getJson.records.length, 2);
    assert.equal(typeof getJson.syncCursor, 'number');
  });

  it('6. Worker rollback after 0014 + v5.0.0 INSERT & UPDATE + re-upgrade to v5.1.0: zero missed records', async () => {
    const { d1, env, authA, authB } = createHarness();
    const t1 = '2026-12-15T10:00:00.000Z';
    const t2 = '2026-12-15T10:05:00.000Z';

    // 1. v5.1.0 Worker writes L1 -> sync_seq = 1, Device B pulls cursor = 1
    const r1 = await postSync(env, authA, {
      mutations: [{ lessonId: 'L1', lessonDate: '2026-12-15', status: 'attended', updatedAt: t1 }],
    });
    assert.equal(r1.syncCursor, 1);
    const bBeforeRollback = await postSync(env, authB, { mutations: [], lastSyncSeq: 0 });
    assert.equal(bBeforeRollback.syncCursor, 1);
    assert.equal(bBeforeRollback.records.length, 1);

    // 2. Simulate emergency rollback to v5.0.0 Worker:
    // Old v5.0.0 SQL inserts L_rollback WITHOUT mentioning sync_seq (defaults to 0)
    // and updates L1 WITHOUT changing sync_seq.
    d1.db
      .prepare(
        `INSERT INTO attendance_records (
           user_id, lesson_id, lesson_date, status, updated_at, server_version, server_updated_at, device_id
         ) VALUES (?, 'L_rollback', '2026-12-15', 'excused', ?, 1, ?, 'dev-a')`
      )
      .run('user-1', t2, t2);
    d1.db
      .prepare(
        `UPDATE attendance_records
         SET status = 'absent', updated_at = ?, server_version = server_version + 1, server_updated_at = ?
         WHERE user_id = ? AND lesson_id = 'L1' AND lesson_date = '2026-12-15'`
      )
      .run(t2, t2, 'user-1');

    // 3. Re-upgrade to v5.1.0 Worker: Device B pulls incrementally from lastSyncSeq = 1
    const bAfterReupgrade = await postSync(env, authB, {
      mutations: [],
      lastSyncSeq: bBeforeRollback.syncCursor,
    });
    assert.equal(bAfterReupgrade.status, 200);
    assert.equal(bAfterReupgrade.records.length, 2, 'Both INSERT and UPDATE made during v5.0.0 rollback must be visible');
    const byId = new Map(bAfterReupgrade.records.map((r) => [r.lessonId, r]));
    assert.equal(byId.get('L_rollback')?.status, 'excused');
    assert.equal(byId.get('L1')?.status, 'absent');
    assert.ok((bAfterReupgrade.syncCursor ?? 0) > 1);
  });

  it('7. Identical commit-time server_updated_at for legacy v5.0.0 client & smooth transition to sync_seq', async () => {
    const { d1, env, authB } = createHarness();
    const sameCommitTs = '2026-12-15T12:00:00.500Z';

    // Two rows committed in the exact same millisecond
    d1.db
      .prepare(
        `INSERT INTO attendance_records (
           user_id, lesson_id, lesson_date, status, updated_at, server_version, server_updated_at, device_id
         ) VALUES ('user-1', 'L_same_1', '2026-12-15', 'attended', ?, 1, ?, 'dev-a')`
      )
      .run(sameCommitTs, sameCommitTs);
    d1.db
      .prepare(
        `INSERT INTO attendance_records (
           user_id, lesson_id, lesson_date, status, updated_at, server_version, server_updated_at, device_id
         ) VALUES ('user-1', 'L_same_2', '2026-12-15', 'absent', ?, 1, ?, 'dev-a')`
      )
      .run(sameCommitTs, sameCommitTs);

    // Legacy v5.0.0 client pulling with lastSyncAt === sameCommitTs still receives both rows (>=)
    // and receives syncCursor to transition seamlessly to v5.1.0 sync_seq
    const legacyPull = await postSync(env, authB, {
      mutations: [],
      lastSyncAt: sameCommitTs,
    });
    assert.equal(legacyPull.records.length, 2);
    assert.equal(typeof legacyPull.syncCursor, 'number');

    // Subsequent sync using syncCursor returns 0 duplicates
    const nextPull = await postSync(env, authB, {
      mutations: [],
      lastSyncSeq: legacyPull.syncCursor,
    });
    assert.equal(nextPull.records.length, 0);
  });
});
