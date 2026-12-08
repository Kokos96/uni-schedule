import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../src/index';
import { errorResponse, jsonResponse } from '../src/security';
import type { Env } from '../src/types';

function createMinimalDb(): D1Database {
  return {
    prepare() {
      return {
        bind() {
          return this;
        },
        async first() {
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
  } as unknown as D1Database;
}

describe('W1B-05 (V5-009): Private API Cache-Control: no-store policy', () => {
  it('defaults jsonResponse and errorResponse to Cache-Control: no-store while preserving explicit public caching', () => {
    const privateRes = jsonResponse({ syncToken: 'ust_secret_sample' }, 201);
    assert.equal(privateRes.headers.get('Cache-Control'), 'no-store');

    const errRes = errorResponse('UNAUTHORIZED', 'Auth required', 401);
    assert.equal(errRes.headers.get('Cache-Control'), 'no-store');

    const publicRes = jsonResponse(
      { releases: [] },
      200,
      {},
      { 'Cache-Control': 'public, max-age=300' }
    );
    assert.equal(publicRes.headers.get('Cache-Control'), 'public, max-age=300');
  });

  it('emits Cache-Control: no-store on token-issuing /api/auth/register and authenticated /api/profile, while keeping /api/releases cacheable', async () => {
    const env = { DB: createMinimalDb() } as unknown as Env;

    // 1. Token-issuing endpoint: /api/auth/register
    const registerRes = await worker.fetch(
      new Request('https://api.test/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceName: 'iPhone 15' }),
      }),
      env
    );
    assert.equal(registerRes.status, 201);
    assert.equal(
      registerRes.headers.get('Cache-Control'),
      'no-store',
      '/api/auth/register returns a raw syncToken and MUST emit Cache-Control: no-store'
    );

    // 2. Private authenticated endpoint (even on 401): /api/profile
    const profileRes = await worker.fetch(
      new Request('https://api.test/api/profile', { method: 'GET' }),
      env
    );
    assert.equal(profileRes.status, 401);
    assert.equal(profileRes.headers.get('Cache-Control'), 'no-store');

    // 3. Public releases catalog keeps explicit public caching
    const releasesRes = await worker.fetch(
      new Request('https://api.test/api/releases', { method: 'GET' }),
      env
    );
    assert.equal(releasesRes.status, 200);
    assert.equal(releasesRes.headers.get('Cache-Control'), 'public, max-age=300');
  });
});
