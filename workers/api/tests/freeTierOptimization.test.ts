import assert from 'node:assert/strict';
import path from 'node:path';
import { beforeEach, describe, it } from 'node:test';
import worker, { clearPublicResponseCache } from '../src/index';
import { clearInIsolateRateLimitCache, clearLastSeenThrottleCache, hashSyncToken } from '../src/security';
import type { Env } from '../src/types';
import { RealSqliteD1 } from './helpers/realSqliteD1';

const MIGRATIONS_DIR = path.join(process.cwd(), 'workers/api/migrations');
const ORIGIN = 'https://uni-schedule-opal.vercel.app';
const PEPPER = 'test-pepper-1234567890abcdef';

function makeEnv(db: RealSqliteD1): Env {
  return {
    DB: db.asD1(),
    REQUIRE_TOKEN_PEPPER: 'true',
    TOKEN_PEPPER: PEPPER,
    ALLOWED_ORIGINS: ORIGIN,
    SCHEDULE_CACHE_TTL_SECONDS: '21600',
    GROUPS_CACHE_TTL_SECONDS: '86400',
    VAPID_PUBLIC_KEY: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U',
    MAX_PUSH_SUBREQUESTS_PER_TICK: '40',
  };
}

describe('Free Tier Capacity Optimization (Hybrid Rate Limit + Public Cache + Degradation)', () => {
  beforeEach(() => {
    clearInIsolateRateLimitCache();
    clearLastSeenThrottleCache();
  });

  it('read-only GETs consume 0 D1 writes while still enforcing 429 RATE_LIMITED + Retry-After', async () => {
    const db = new RealSqliteD1(':memory:');
    db.applyMigrations(MIGRATIONS_DIR);
    const env = makeEnv(db);

    db.resetMetrics();
    for (let i = 0; i < 60; i++) {
      const res = await worker.fetch(
        new Request('https://api.local/api/universities/lnu/faculties', {
          headers: { Origin: ORIGIN, 'CF-Connecting-IP': '198.51.100.10' },
        }),
        env
      );
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('Cache-Control'), 'public, max-age=3600');
    }
    assert.equal(db.metrics.writeStatements, 0);
    assert.equal(db.metrics.totalRowsChanged, 0);

    const blocked = await worker.fetch(
      new Request('https://api.local/api/universities/lnu/faculties', {
        headers: { Origin: ORIGIN, 'CF-Connecting-IP': '198.51.100.10' },
      }),
      env
    );
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get('Retry-After')) > 0);
    db.sqlite.close();
  });

  it('public in-isolate cache collapses repeat shared GETs to 0 D1 reads/writes and preserves faculty isolation', async () => {
    const db = new RealSqliteD1(':memory:');
    db.applyMigrations(MIGRATIONS_DIR);
    const now = new Date().toISOString();
    db.sqlite
      .prepare(
        `INSERT OR IGNORE INTO university_groups (id, university_id, faculty_id, course, group_code, group_name, group_name_norm, schedule_source_type, last_synced_at, covered_from, covered_to, created_at)
         VALUES ('lnu:ФЕП-33с', 'lnu', '1005', 3, 'ФЕП-33с', 'ФЕП-33с', 'феп-33с', 'dated', ?, '2026-09-01', '2026-12-31', ?),
                ('lnu:ІНА-35с', 'lnu', '1007', 3, 'ІНА-35с', 'ІНА-35с', 'іна-35с', 'dated', ?, '2026-09-01', '2026-12-31', ?)`
      )
      .run(now, now, now, now);
    db.sqlite
      .prepare(
        `INSERT INTO academic_events (id, university_id, scope_type, faculty_id, group_id, academic_year, semester_id, event_type, subject, event_date, start_time, last_verified_at, confirmation_status, updated_at)
         VALUES ('e1', 'lnu', 'group', '1005', 'lnu:ФЕП-33с', '2026-2027', '2026-2027-autumn', 'exam', 'Фізика ФЕКТ', '2026-12-19', '10:00', ?, 'confirmed', ?),
                ('e2', 'lnu', 'group', '1007', 'lnu:ІНА-35с', '2026-2027', '2026-2027-autumn', 'exam', 'Стилістика ІНА', '2026-12-19', '10:00', ?, 'confirmed', ?)`
      )
      .run(now, now, now, now);

    const env = makeEnv(db);
    clearPublicResponseCache(env.DB);

    db.resetMetrics();
    const r1 = await worker.fetch(
      new Request('https://api.local/api/academic/calendar?universityId=lnu&facultyId=1005&group=%D0%A4%D0%95%D0%9F-33%D1%81&scopeVersion=2', {
        headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.1.1' },
      }),
      env
    );
    assert.equal(r1.status, 200);
    assert.ok(db.metrics.readStatements > 0);
    assert.equal(db.metrics.writeStatements, 0);

    db.resetMetrics();
    const r2 = await worker.fetch(
      new Request('https://api.local/api/academic/calendar?universityId=lnu&facultyId=1005&group=%D0%A4%D0%95%D0%9F-33%D1%81&scopeVersion=2', {
        headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.1.2' },
      }),
      env
    );
    assert.equal(r2.status, 200);
    assert.equal(r2.headers.get('X-Uni-Cache'), 'HIT');
    assert.equal(db.metrics.statementsExecuted, 0);
    const body2 = (await r2.json()) as { events: Array<{ subject: string }> };
    assert.ok(body2.events.some((e) => e.subject === 'Фізика ФЕКТ'));
    assert.ok(!body2.events.some((e) => e.subject === 'Стилістика ІНА'));

    const r3 = await worker.fetch(
      new Request('https://api.local/api/academic/calendar?universityId=lnu&facultyId=1007&group=%D0%86%D0%9D%D0%90-35%D1%81&scopeVersion=2', {
        headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.1.3' },
      }),
      env
    );
    assert.equal(r3.status, 200);
    const body3 = (await r3.json()) as { events: Array<{ subject: string }> };
    assert.ok(body3.events.some((e) => e.subject === 'Стилістика ІНА'));
    assert.ok(!body3.events.some((e) => e.subject === 'Фізика ФЕКТ'));

    const inv1 = await worker.fetch(
      new Request('https://api.local/api/academic/calendar?universityId=lnu&facultyId=1007&group=%D0%A4%D0%95%D0%9F-33%D1%81&scopeVersion=2', {
        headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.1.4' },
      }),
      env
    );
    assert.equal(inv1.status, 200);
    assert.equal(inv1.headers.get('Cache-Control'), 'no-store');
    assert.equal(inv1.headers.get('X-Uni-Cache'), null);
    db.sqlite.close();
  });

  it('never caches authenticated private endpoints and keeps D1 rate limiting on writes', async () => {
    const db = new RealSqliteD1(':memory:');
    db.applyMigrations(MIGRATIONS_DIR);
    const now = new Date().toISOString();
    const token = 'ust_private_cache_test_1234567890abcdef';
    const tokenHash = await hashSyncToken(token, PEPPER);
    db.sqlite.prepare(`INSERT INTO users (id, created_at, updated_at) VALUES ('u1', ?, ?)`).run(now, now);
    db.sqlite
      .prepare(`INSERT INTO user_devices (id, user_id, device_name, token_hash, last_seen_at, created_at) VALUES ('d1', 'u1', 'iPhone', ?, ?, ?)`)
      .run(tokenHash, now, now);
    db.sqlite
      .prepare(`INSERT INTO student_profiles (user_id, university_id, faculty_id, group_id, group_name, source_mode, revision, updated_at) VALUES ('u1', 'lnu', '1005', 'lnu:ФЕП-33с', 'ФЕП-33с', 'live', 1, ?)`)
      .run(now);

    const env = makeEnv(db);
    const res1 = await worker.fetch(
      new Request('https://api.local/api/profile', {
        headers: { Origin: ORIGIN, Authorization: `Bearer ${token}`, 'CF-Connecting-IP': '10.0.2.1' },
      }),
      env
    );
    assert.equal(res1.status, 200);
    assert.equal(res1.headers.get('Cache-Control'), 'no-store');
    assert.equal(res1.headers.get('X-Uni-Cache'), null);

    db.resetMetrics();
    const reg = await worker.fetch(
      new Request('https://api.local/api/auth/register', {
        method: 'POST',
        headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.2.2' },
        body: JSON.stringify({ deviceName: 'Device' }),
      }),
      env
    );
    assert.equal(reg.status, 201);
    assert.ok(db.metrics.writeStatements > 0);

    // User-scoped write must NOT flush shared public GET cache
    const pub1 = await worker.fetch(
      new Request('https://api.local/api/universities/lnu/faculties', {
        headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.2.3' },
      }),
      env
    );
    assert.equal(pub1.status, 200);
    await worker.fetch(
      new Request('https://api.local/api/auth/register', {
        method: 'POST',
        headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.2.4' },
        body: JSON.stringify({ deviceName: 'Device2' }),
      }),
      env
    );
    const pub2 = await worker.fetch(
      new Request('https://api.local/api/universities/lnu/faculties', {
        headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.2.5' },
      }),
      env
    );
    assert.equal(pub2.headers.get('X-Uni-Cache'), 'HIT');
    db.sqlite.close();
  });

  it('returns 503 DATABASE_UNAVAILABLE (not 500) on both read and write routes when D1 is unavailable', async () => {
    const brokenDb = {
      prepare() {
        return {
          bind() { return this; },
          async first() { throw new Error('D1_ERROR: simulated quota exhaustion'); },
          async all() { throw new Error('D1_ERROR: simulated quota exhaustion'); },
          async run() { throw new Error('D1_ERROR: simulated quota exhaustion'); },
        };
      },
      async batch() { throw new Error('D1_ERROR: simulated quota exhaustion'); },
    } as unknown as D1Database;

    const env: Env = {
      DB: brokenDb,
      REQUIRE_TOKEN_PEPPER: 'true',
      TOKEN_PEPPER: PEPPER,
      ALLOWED_ORIGINS: ORIGIN,
    };

    const readRes = await worker.fetch(
      new Request('https://api.local/api/academic/calendar?universityId=lnu&facultyId=1005&group=%D0%A4%D0%95%D0%9F-33%D1%81&scopeVersion=2', {
        headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.3.1' },
      }),
      env
    );
    assert.equal(readRes.status, 503);

    const writeRes = await worker.fetch(
      new Request('https://api.local/api/auth/register', {
        method: 'POST',
        headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.3.2' },
        body: JSON.stringify({ deviceName: 'Device' }),
      }),
      env
    );
    assert.equal(writeRes.status, 503);
  });
});
