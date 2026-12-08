import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  errorResponse,
  getAllowedOrigins,
  isOriginAllowed,
  jsonResponse,
} from '../src/security';
import type { Env } from '../src/types';

describe('W1B-08 (V5-015): Fail-closed prod CORS, Worker Referrer-Policy & diagnostics privacy', () => {
  it('fails closed on CORS when REQUIRE_TOKEN_PEPPER=true and ALLOWED_ORIGINS is omitted', () => {
    const prodMissingCorsEnv = { REQUIRE_TOKEN_PEPPER: 'true' } as unknown as Env;
    assert.deepEqual(getAllowedOrigins(prodMissingCorsEnv), []);
    assert.equal(
      isOriginAllowed(
        new Request('https://api.test/api/profile', {
          headers: { Origin: 'http://localhost:5173' },
        }),
        prodMissingCorsEnv
      ),
      false
    );

    const prodExplicitCorsEnv = {
      REQUIRE_TOKEN_PEPPER: 'true',
      ALLOWED_ORIGINS: 'https://uni-schedule-opal.vercel.app',
    } as unknown as Env;
    assert.equal(
      isOriginAllowed(
        new Request('https://api.test/api/profile', {
          headers: { Origin: 'https://uni-schedule-opal.vercel.app' },
        }),
        prodExplicitCorsEnv
      ),
      true
    );
    assert.equal(
      isOriginAllowed(
        new Request('https://api.test/api/profile', {
          headers: { Origin: 'http://localhost:5173' },
        }),
        prodExplicitCorsEnv
      ),
      false
    );
  });

  it('emits Referrer-Policy: no-referrer on all Worker JSON and error responses', () => {
    const okRes = jsonResponse({ ok: true }, 200);
    assert.equal(okRes.headers.get('Referrer-Policy'), 'no-referrer');

    const errRes = errorResponse('FORBIDDEN', 'Origin denied', 403);
    assert.equal(errRes.headers.get('Referrer-Policy'), 'no-referrer');
  });

  it('strips origin from controllerScript in viewportSnapshot diagnostics', () => {
    const file = path.join(process.cwd(), 'src/diagnostics/viewportSnapshot.ts');
    const source = fs.readFileSync(file, 'utf8');
    assert.match(source, /new URL\(raw\)\.pathname/);
    assert.doesNotMatch(
      source,
      /controllerScript:\s*navigator\.serviceWorker\?\.controller\?\.scriptURL\s*\?\?\s*null/
    );
  });
});
