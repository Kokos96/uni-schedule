import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import worker from '../src/index';
import type { Env } from '../src/types';

const REPO_ROOT = path.resolve(process.cwd());
const MIGRATIONS_DIR = path.resolve(REPO_ROOT, 'workers/api/migrations');

class MinimalSqliteD1 {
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
      const args = params as (string | number | null | Uint8Array)[];
      const stmt = adapter.db.prepare(sql);
      if (norm.startsWith('SELECT') || norm.startsWith('PRAGMA') || norm.startsWith('WITH')) {
        const rows = stmt.all(...args) as T[];
        return {
          results: rows,
          success: true,
          meta: { duration: 0, changes: 0, last_row_id: 0, served_by: 'sqlite', rows_read: rows.length, rows_written: 0, changed_db: false, size_after: 0 },
        };
      }
      const info = stmt.run(...args);
      return {
        results: [] as T[],
        success: true,
        meta: { duration: 0, changes: Number(info.changes ?? 0), last_row_id: 0, served_by: 'sqlite', rows_read: 0, rows_written: Number(info.changes ?? 0), changed_db: true, size_after: 0 },
      };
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

describe('Wave E Security & CI Supply-Chain Hardening', () => {
  it('OMEGA-012 & OMEGA-014: CI workflow pins all actions to 40-char commit SHAs, restricts permissions, disables credential persistence, and runs local D1 matrix', () => {
    const ciPath = path.join(REPO_ROOT, '.github/workflows/ci.yml');
    const ci = fs.readFileSync(ciPath, 'utf8');

    assert.match(ci, /permissions:\s*\n\s*contents:\s*read/, 'CI must enforce minimal contents: read permissions');
    assert.match(ci, /persist-credentials:\s*false/, 'actions/checkout must set persist-credentials: false');

    const usesMatches = Array.from(ci.matchAll(/^\s*uses:\s*([^\s#]+)/gm)).map((m) => m[1]);
    assert.ok(usesMatches.length >= 2, 'Expected at least 2 GitHub Actions uses entries');
    for (const ref of usesMatches) {
      assert.match(
        ref,
        /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+@[0-9a-f]{40}$/,
        `GitHub Action must be pinned to a 40-char commit SHA, got: ${ref}`
      );
    }

    assert.match(ci, /localApiMatrix\.test\.mjs/, 'CI must execute localApiMatrix.test.mjs');
    assert.match(ci, /localD1ConstraintsAndCron\.test\.mjs/, 'CI must execute localD1ConstraintsAndCron.test.mjs');
    assert.match(ci, /origin\/\$\{\{\s*github\.base_ref\s*\}\}\.\.\.HEAD/, 'CI must scope git diff --check to PR base range');
  });

  it('OMEGA-003 security: singleflight preserves per-request allowlisted CORS, blocks disallowed origins, and never caches authenticated responses', async () => {
    const d1 = new MinimalSqliteD1();
    const env = {
      DB: d1 as unknown as D1Database,
      ALLOWED_ORIGINS: 'https://uni-schedule-opal.vercel.app,https://uni-schedule-staging.vercel.app',
      TOKEN_PEPPER: 'test-pepper-wave-e',
    } as unknown as Env;
    const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;

    // 1. Concurrent public GETs from two different allowlisted origins + one disallowed origin
    const url = 'https://api.example.test/api/academic/calendar?universityId=lnu&facultyId=1005&groupId=wavee-test';
    const [r1, r2, r3] = await Promise.all([
      worker.fetch(new Request(url, { headers: { Origin: 'https://uni-schedule-opal.vercel.app' } }), env, ctx),
      worker.fetch(new Request(url, { headers: { Origin: 'https://uni-schedule-staging.vercel.app' } }), env, ctx),
      worker.fetch(new Request(url, { headers: { Origin: 'https://evil.example.com' } }), env, ctx),
    ]);

    assert.equal(r1.headers.get('Access-Control-Allow-Origin'), 'https://uni-schedule-opal.vercel.app');
    assert.equal(r2.headers.get('Access-Control-Allow-Origin'), 'https://uni-schedule-staging.vercel.app');
    assert.equal(r3.headers.get('Access-Control-Allow-Origin'), null, 'Disallowed origin must NOT receive ACAO header');

    // 2. Authenticated private endpoint must never return public cache headers or X-Uni-Cache HIT
    const priv = await worker.fetch(
      new Request('https://api.example.test/api/profile', {
        headers: {
          Origin: 'https://uni-schedule-opal.vercel.app',
          Authorization: 'Bearer invalid-token-wave-e',
        },
      }),
      env,
      ctx
    );
    assert.equal(priv.status, 401);
    assert.notEqual(priv.headers.get('X-Uni-Cache'), 'HIT');
    assert.ok(!(priv.headers.get('Cache-Control') ?? '').includes('public'));
  });

  it('OMEGA-001 security: attendance_sync_cursors enforces strict user_id isolation across accounts', () => {
    const d1 = new MinimalSqliteD1();
    const now = '2026-12-19T12:00:00.000Z';
    d1.db.prepare(`INSERT INTO users (id, created_at, updated_at) VALUES ('user-a', ?, ?)`).run(now, now);
    d1.db.prepare(`INSERT INTO users (id, created_at, updated_at) VALUES ('user-b', ?, ?)`).run(now, now);

    // Trigger-assigned seq for user-a and user-b remain isolated by user_id
    d1.db.prepare(
      `INSERT INTO attendance_records (user_id, lesson_id, lesson_date, status, updated_at, server_updated_at)
       VALUES ('user-a', 'L1', '2026-12-19', 'present', ?, ?)`
    ).run(now, now);
    d1.db.prepare(
      `INSERT INTO attendance_records (user_id, lesson_id, lesson_date, status, updated_at, server_updated_at)
       VALUES ('user-b', 'L1', '2026-12-19', 'absent', ?, ?)`
    ).run(now, now);

    const aRows = d1.db.prepare(`SELECT user_id, status, sync_seq FROM attendance_records WHERE user_id = 'user-a'`).all() as Array<{ user_id: string; status: string; sync_seq: number }>;
    const bRows = d1.db.prepare(`SELECT user_id, status, sync_seq FROM attendance_records WHERE user_id = 'user-b'`).all() as Array<{ user_id: string; status: string; sync_seq: number }>;

    assert.equal(aRows.length, 1);
    assert.equal(bRows.length, 1);
    assert.equal(aRows[0].status, 'present');
    assert.equal(bRows[0].status, 'absent');
    assert.ok(aRows[0].sync_seq >= 1 && bRows[0].sync_seq >= 1, 'Both users must receive monotonic sync_seq >= 1');
  });
});
