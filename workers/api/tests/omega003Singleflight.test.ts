import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import worker, { clearPublicResponseCache } from '../src/index';
import type { Env } from '../src/types';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'workers/api/migrations');

class MeteredAsyncSqliteD1 {
  public db: DatabaseSync;
  public sqlCount = 0;
  public delayMs = 0;
  public failNextQuery = false;
  public onQueryStart: (() => void) | null = null;

  constructor() {
    this.db = new DatabaseSync(':memory:');
    this.db.exec('PRAGMA foreign_keys = ON;');
    for (const file of fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort()) {
      this.db.exec(fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'));
    }
    const now = '2026-12-15T10:00:00.000Z';
    this.db.prepare(`INSERT OR IGNORE INTO universities (id, name, short_name, city, support_status) VALUES ('lnu','LNU','LNU','Lviv','live')`).run();
    this.db.prepare(`INSERT INTO university_groups (id, university_id, faculty_id, group_code, group_name, group_name_norm, schedule_source_type, created_at) VALUES ('lnu:ФЕП-33с','lnu','1005','ФЕП-33с','ФЕП-33с','ФЕП-33С','recurring',?)`).run(now);
    this.db.prepare(`INSERT INTO university_groups (id, university_id, faculty_id, group_code, group_name, group_name_norm, schedule_source_type, created_at) VALUES ('lnu:ФЕМ-21','lnu','1006','ФЕМ-21','ФЕМ-21','ФЕМ-21','recurring',?)`).run(now);
    this.db.prepare(`INSERT INTO academic_events (id, university_id, faculty_id, group_id, scope_type, academic_year, semester_id, event_type, subject, event_date, start_time, confirmation_status, last_verified_at, updated_at) VALUES ('ev-1005','lnu','1005','lnu:ФЕП-33с','group','2026-2027','2026-fall','exam','Фізика','2026-12-20','10:00','confirmed',?,?)`).run(now, now);
    this.db.prepare(`INSERT INTO academic_events (id, university_id, faculty_id, group_id, scope_type, academic_year, semester_id, event_type, subject, event_date, start_time, confirmation_status, last_verified_at, updated_at) VALUES ('ev-1006','lnu','1006','lnu:ФЕМ-21','group','2026-2027','2026-fall','exam','Економіка','2026-12-21','10:00','confirmed',?,?)`).run(now, now);
  }

  public prepare(sql: string): D1PreparedStatement {
    const adapter = this;
    const params: unknown[] = [];
    const exec = async <T>() => {
      adapter.sqlCount += 1;
      if (adapter.onQueryStart) adapter.onQueryStart();
      if (adapter.delayMs > 0) await new Promise((r) => setTimeout(r, adapter.delayMs));
      if (adapter.failNextQuery) {
        throw new Error('Simulated D1 failure');
      }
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
      all: exec,
      async first<T>() { const r = await exec<T>(); return r.results[0] ?? null; },
      run: exec,
    };
    return s as unknown as D1PreparedStatement;
  }

  public async batch<T>(stmts: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    const out: D1Result<T>[] = [];
    for (const s of stmts) out.push(await (s as unknown as { all: () => Promise<D1Result<T>> }).all());
    return out;
  }
}

function makeEnv(d1: MeteredAsyncSqliteD1): Env {
  return {
    DB: d1 as unknown as D1Database,
    ALLOWED_ORIGINS: 'https://uni-schedule-opal.vercel.app,https://staging.uni-schedule.app',
  } as unknown as Env;
}

const dummyCtx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;

describe('OMEGA-003: In-Isolate Singleflight Coalescing for Public GET Routes', () => {
  it('coalesces 1, 10, 50, and 100 concurrent cold requests to ~4 SQL (vs 200 before) and serves warm at 0 SQL', async () => {
    const url = 'https://api.local/api/academic/calendar?universityId=lnu&facultyId=1005&group=%D0%A4%D0%95%D0%9F-33%D1%81';
    const counts: Record<number, number> = {};

    for (const n of [1, 10, 50, 100]) {
      const d1 = new MeteredAsyncSqliteD1();
      d1.delayMs = 8;
      const env = makeEnv(d1);
      clearPublicResponseCache(env.DB);

      const responses = await Promise.all(
        Array.from({ length: n }, (_, i) =>
          worker.fetch(
            new Request(url, {
              headers: {
                Origin: i % 2 === 0 ? 'https://uni-schedule-opal.vercel.app' : 'https://staging.uni-schedule.app',
                'CF-Connecting-IP': `10.0.${Math.floor(i / 20)}.${(i % 20) + 1}`,
              },
            }),
            env,
            dummyCtx
          )
        )
      );

      counts[n] = d1.sqlCount;
      assert.ok(d1.sqlCount <= 6, `n=${n} cold burst must execute <=6 SQL (got ${d1.sqlCount})`);
      for (let i = 0; i < n; i += 1) {
        const res = responses[i]!;
        assert.equal(res.status, 200);
        // Verify per-request CORS header is preserved (not leaked from leader)
        const expectedOrigin = i % 2 === 0 ? 'https://uni-schedule-opal.vercel.app' : 'https://staging.uni-schedule.app';
        assert.equal(res.headers.get('Access-Control-Allow-Origin'), expectedOrigin);
        const body = (await res.json()) as { events: Array<{ id: string }> };
        assert.equal(body.events[0]?.id, 'ev-1005');
      }

      // Warm cache verification: 0 SQL
      const beforeWarm = d1.sqlCount;
      const warmRes = await worker.fetch(new Request(url), env, dummyCtx);
      assert.equal(warmRes.status, 200);
      assert.equal(warmRes.headers.get('X-Uni-Cache'), 'HIT');
      assert.equal(d1.sqlCount, beforeWarm);
    }

    console.log('OMEGA003_COUNTS=' + JSON.stringify(counts));
  });

  it('isolates different faculties/groups, bypasses authenticated requests, never caches errors, and honors mid-flight invalidation', async () => {
    const d1 = new MeteredAsyncSqliteD1();
    d1.delayMs = 10;
    const env = makeEnv(d1);
    clearPublicResponseCache(env.DB);

    const urlA = 'https://api.local/api/academic/calendar?universityId=lnu&facultyId=1005&group=%D0%A4%D0%95%D0%9F-33%D1%81';
    const urlB = 'https://api.local/api/academic/calendar?universityId=lnu&facultyId=1006&group=%D0%A4%D0%95%D0%9C-21';

    // 1. Different faculties/groups never coalesce together
    const [resA, resB] = await Promise.all([
      worker.fetch(new Request(urlA), env, dummyCtx),
      worker.fetch(new Request(urlB), env, dummyCtx),
    ]);
    const bodyA = (await resA.json()) as { facultyId: string; events: Array<{ id: string }> };
    const bodyB = (await resB.json()) as { facultyId: string; events: Array<{ id: string }> };
    assert.equal(bodyA.facultyId, '1005');
    assert.equal(bodyA.events[0]?.id, 'ev-1005');
    assert.equal(bodyB.facultyId, '1006');
    assert.equal(bodyB.events[0]?.id, 'ev-1006');

    // 2. Authenticated requests bypass public cache/singleflight
    const beforeAuthSql = d1.sqlCount;
    const authRes = await worker.fetch(
      new Request(urlA, { headers: { Authorization: 'Bearer some-token' } }),
      env,
      dummyCtx
    );
    assert.equal(authRes.status, 200);
    assert.equal(authRes.headers.get('X-Uni-Cache'), null);
    assert.ok(d1.sqlCount > beforeAuthSql, 'Authenticated request must bypass public cache');

    // 3. Failed upstream request is NOT cached and cleans up in-flight registry
    clearPublicResponseCache(env.DB);
    d1.failNextQuery = true;
    const failRes = await worker.fetch(new Request(urlA), env, dummyCtx);
    assert.ok(failRes.status >= 500 || failRes.status === 503);
    d1.failNextQuery = false;
    const recoverRes = await worker.fetch(new Request(urlA), env, dummyCtx);
    assert.equal(recoverRes.status, 200);
    assert.equal(recoverRes.headers.get('X-Uni-Cache'), 'MISS');

    // 4. Cache invalidation during in-flight request prevents stale response from populating cache
    clearPublicResponseCache(env.DB);
    let invalidated = false;
    d1.onQueryStart = () => {
      if (!invalidated) {
        invalidated = true;
        clearPublicResponseCache(env.DB);
      }
    };
    const staleLeader = await worker.fetch(new Request(urlA), env, dummyCtx);
    assert.equal(staleLeader.status, 200);
    d1.onQueryStart = null;
    const afterInv = await worker.fetch(new Request(urlA), env, dummyCtx);
    assert.equal(afterInv.status, 200);
    assert.equal(afterInv.headers.get('X-Uni-Cache'), 'MISS', 'Response from invalidated generation must NOT populate cache');
  });
});
