import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const ROOT = process.cwd();

describe('Wave 5B.4 — V5-061 CSP Hardening & V5-064 Config Hygiene', () => {
  it('pins vercel.json connect-src to exact Worker origins without *.workers.dev wildcard (V5-061)', () => {
    const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')) as {
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    const rootRule = vercel.headers.find((h) => h.source === '/(.*)');
    assert.ok(rootRule, 'Root header rule must exist in vercel.json');
    const csp = rootRule.headers.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
    assert.ok(csp.length > 0, 'CSP header must be non-empty');

    const directives = new Map<string, string>();
    for (const part of csp.split(';')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const spaceIdx = trimmed.indexOf(' ');
      if (spaceIdx > 0) {
        directives.set(trimmed.slice(0, spaceIdx), trimmed.slice(spaceIdx + 1));
      }
    }

    const connectSrc = directives.get('connect-src') ?? '';
    assert.ok(!connectSrc.includes('*.workers.dev'), 'connect-src must NOT contain broad *.workers.dev wildcard');
    assert.ok(
      connectSrc.includes('https://uni-schedule-api.lev68819.workers.dev'),
      'connect-src must include exact production API Worker origin'
    );
    assert.ok(
      connectSrc.includes('https://uni-schedule-staging.lev68819.workers.dev'),
      'connect-src must include exact staging API Worker origin'
    );

    const scriptSrc = directives.get('script-src') ?? '';
    assert.ok(!scriptSrc.includes("'unsafe-inline'"), 'script-src must never allow unsafe-inline');
    assert.ok(!scriptSrc.includes("'unsafe-eval'"), 'script-src must never allow unsafe-eval');

    // Verify inline SW registration script in index.html matches a pinned sha256 hash in script-src
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    assert.ok(inlineScripts.length >= 1, 'Expected inline SW script in index.html');
    for (const body of inlineScripts) {
      const hash = `'sha256-${crypto.createHash('sha256').update(body, 'utf8').digest('base64')}'`;
      assert.ok(scriptSrc.includes(hash), `Inline script hash ${hash} must be present in script-src`);
    }
  });

  it('removes stale test-build meta tag, legacy preview URLs, and documents TOKEN_PEPPER as required (V5-064)', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.ok(!html.includes('uni-schedule-test-build'), 'Stale v4.4.2 test-build meta tag must be removed');

    const wrangler = fs.readFileSync(path.join(ROOT, 'workers/api/wrangler.toml'), 'utf8');
    assert.ok(!wrangler.includes('uni-schedule-git-feat-final-hardening.vercel.app'));
    assert.ok(!wrangler.includes('uni-schedule-lw02zf1wk-kokos96.vercel.app'));
    assert.ok(!wrangler.includes('uni-schedule-7akhw5030-kokos96.vercel.app'));
    assert.ok(wrangler.includes('database_name = "uni-schedule-db"'));
    assert.ok(wrangler.includes('database_id = "6f4410a0-5082-452a-9a5b-9e58b9cbfe3e"'));
    assert.ok(wrangler.includes('database_name = "uni-schedule-staging-db"'));
    assert.ok(wrangler.includes('database_id = "be373ae1-65ad-4243-96bf-5a7d9cf07aa2"'));

    const devVars = fs.readFileSync(path.join(ROOT, 'workers/api/.dev.vars.example'), 'utf8');
    assert.ok(devVars.includes('REQUIRED when REQUIRE_TOKEN_PEPPER="true"'));
    assert.ok(!devVars.includes('# Optional HMAC pepper'));
  });
});
