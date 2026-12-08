import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../src/index';
import { timingSafeEqualSecret } from '../src/routes/releases';
import type { Env } from '../src/types';

function createRateLimitTrackingDb() {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  const db = {
    buckets,
    prepare(sql: string) {
      let bound: unknown[] = [];
      return {
        bind(...args: unknown[]) {
          bound = args;
          return this;
        },
        async first() {
          if (sql.includes('INSERT INTO rate_limit_buckets')) {
            const key = String(bound[0]);
            const nextResetAt = Number(bound[1]);
            const nowSec = Number(bound[2]);
            const existing = buckets.get(key);
            if (!existing || existing.resetAt <= nowSec) {
              const row = { count: 1, resetAt: nextResetAt };
              buckets.set(key, row);
              return { count: row.count, reset_at: row.resetAt };
            }
            existing.count += 1;
            return { count: existing.count, reset_at: existing.resetAt };
          }
          return null;
        },
        async all() {
          return { results: [] };
        },
        async run() {
          return { success: true };
        },
      };
    },
    async batch() {
      return [];
    },
  };
  return db;
}

describe('W1B-06 (V5-010): Admin API constant-time auth & strict rate limit', () => {
  it('compares secrets over fixed-size buffers without length-based short-circuit or null-byte confusion', () => {
    assert.equal(timingSafeEqualSecret('exact-secret-123', 'exact-secret-123'), true);
    assert.equal(timingSafeEqualSecret('exact-secret-124', 'exact-secret-123'), false);
    assert.equal(timingSafeEqualSecret('short', 'much-longer-secret-token'), false);
    assert.equal(timingSafeEqualSecret('abc', 'abc\0'), false);
    assert.equal(timingSafeEqualSecret('', 'exact-secret-123'), false);
    assert.equal(timingSafeEqualSecret('', ''), false);
  });

  it('enforces a dedicated strict /api/admin/* rate-limit bucket (10 req / 15 min) returning 429 + Retry-After', async () => {
    const db = createRateLimitTrackingDb();
    const env = {
      DB: db as unknown as D1Database,
      RELEASE_ADMIN_TOKEN: 'super-secret-admin-token-v5',
    } as unknown as Env;

    for (let i = 0; i < 10; i += 1) {
      const res = await worker.fetch(
        new Request('https://api.test/api/admin/releases/publish', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'CF-Connecting-IP': '198.51.100.77',
            Authorization: 'Bearer wrong-token',
          },
          body: JSON.stringify({ version: '4.4.2' }),
        }),
        env
      );
      assert.equal(res.status, 401, `Attempt ${i + 1} should return 401 before rate limit trips`);
      assert.equal(res.headers.get('Cache-Control'), 'no-store');
    }

    // 11th request from same IP MUST be rate-limited (429) in dedicated admin: bucket
    const blocked = await worker.fetch(
      new Request('https://api.test/api/admin/releases/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '198.51.100.77',
          Authorization: 'Bearer super-secret-admin-token-v5',
        },
        body: JSON.stringify({ version: '4.4.2' }),
      }),
      env
    );
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get('Retry-After')) >= 1);
    assert.ok(db.buckets.has('admin:198.51.100.77'), 'Must use isolated admin:<ip> bucket');
  });
});
