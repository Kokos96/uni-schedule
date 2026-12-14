import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import worker from '../src/index';
import { handleUpsertAcademicCompletions } from '../src/routes/academic';
import { authenticateRequest, clearLastSeenThrottleCache, hashSyncToken } from '../src/security';
import type { Env } from '../src/types';
import { RealSqliteD1 } from './helpers/realSqliteD1';

const MIGRATIONS_DIR = path.join(process.cwd(), 'workers/api/migrations');

describe('Wave 2 (V5-031 & V5-032): Clock-skew clamp, atomic push ownership, last_seen_at throttle & structured error logs', () => {
  it('clamps future updatedAt timestamps on PUT /api/academic/completions (V5-031)', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const now = new Date().toISOString();
      db.sqlite.prepare(`INSERT INTO users (id, created_at, updated_at) VALUES ('u_clk', ?, ?)`).run(now, now);

      const futureIso = '2099-12-31T23:59:59.000Z';
      const res = await handleUpsertAcademicCompletions(
        new Request('https://api.test/api/academic/completions', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            completions: [{ eventId: 'ev_1', completed: true, updatedAt: futureIso }],
          }),
        }),
        { userId: 'u_clk', deviceId: 'd_1' },
        { DB: db.asD1() } as unknown as Env,
        {}
      );
      assert.equal(res.status, 200);
      const row = db.sqlite
        .prepare(`SELECT updated_at FROM academic_event_completions WHERE user_id = 'u_clk' AND event_id = 'ev_1'`)
        .get() as { updated_at: string };
      assert.ok(Date.parse(row.updated_at) <= Date.now() + 6 * 60 * 1000, `Expected clamped timestamp, got ${row.updated_at}`);
      assert.notEqual(row.updated_at, futureIso);
    } finally {
      db.close();
    }
  });

  it('throttles user_devices.last_seen_at writes to once per 15 minutes (0 writes on repeated GETs) (V5-032)', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const token = 'ust_throttle_token_1234567890abcdef';
      const pepper = 'test-pepper-1234567890';
      const tokenHash = await hashSyncToken(token, pepper);
      const recent = new Date().toISOString();

      db.sqlite.prepare(`INSERT INTO users (id, created_at, updated_at) VALUES ('u_thr', ?, ?)`).run(recent, recent);
      db.sqlite
        .prepare(
          `INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at)
           VALUES ('d_thr', 'u_thr', 'Phone', ?, ?, ?)`
        )
        .run(tokenHash, recent, recent);

      const env = { DB: db.asD1(), TOKEN_PEPPER: pepper } as unknown as Env;
      clearLastSeenThrottleCache();
      // First call primes the isolate cache & SQL guard (0 rows changed since last_seen_at is already fresh!)
      await authenticateRequest(
        new Request('https://api.test/api/profile', { headers: { Authorization: `Bearer ${token}` } }),
        env
      );
      assert.equal(db.metrics.totalRowsChanged, 0, 'Fresh last_seen_at must change 0 rows even on cold isolate');

      db.resetMetrics();
      for (let i = 0; i < 10; i += 1) {
        const auth = await authenticateRequest(
          new Request('https://api.test/api/profile', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          env
        );
        assert.equal(auth?.userId, 'u_thr');
      }

      assert.equal(db.metrics.writeStatements, 0, 'Repeated auth within 15 min must perform 0 last_seen_at writes');
      assert.equal(db.metrics.readStatements, 10);

      // Now backdate last_seen_at by 20 minutes & clear isolate cache -> next auth performs exactly 1 write
      clearLastSeenThrottleCache();
      const stale = new Date(Date.now() - 20 * 60 * 1000).toISOString();
      db.sqlite.prepare(`UPDATE user_devices SET last_seen_at = ? WHERE id = 'd_thr'`).run(stale);
      db.resetMetrics();

      await authenticateRequest(
        new Request('https://api.test/api/profile', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        env
      );
      assert.equal(db.metrics.writeStatements, 1, 'Stale last_seen_at (>15m) must trigger exactly 1 update');
      assert.equal(db.metrics.totalRowsChanged, 1);
    } finally {
      db.close();
    }
  });

  it('emits sanitized structured console.error on unhandled Worker exception without leaking internals to client (V5-032)', async () => {
    const logged: string[] = [];
    const origError = console.error;
    console.error = (...args: unknown[]) => {
      logged.push(args.map(String).join(' '));
    };
    try {
      const brokenDb = {
        prepare() {
          throw new Error('SQLITE_BUSY: database is locked');
        },
      };
      const res = await worker.fetch(
        new Request('https://api.test/api/universities', { method: 'GET' }),
        { DB: brokenDb as unknown as D1Database } as unknown as Env
      );
      assert.equal(res.status, 500);
      const body = (await res.json()) as { error?: { code?: string; message?: string } };
      assert.equal(body.error?.code, 'INTERNAL_ERROR');
      assert.ok(!JSON.stringify(body).includes('SQLITE_BUSY'), 'Client response must never leak SQL error');
      assert.ok(logged.some((l) => l.includes('api_unhandled_error') && l.includes('/api/universities')));
    } finally {
      console.error = origError;
    }
  });
});
