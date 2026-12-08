import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

interface VercelHeaderRule {
  source: string;
  headers: Array<{ key: string; value: string }>;
}

describe('W1B-02 (V5-008): Vercel Global Security Headers & CSP Policy', () => {
  it('declares all 6 required security headers on /(.*) without blanket wildcards', () => {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf-8');
    const cfg = JSON.parse(raw) as { headers: VercelHeaderRule[] };
    const globalRule = cfg.headers.find((h) => h.source === '/(.*)');
    assert.ok(globalRule, 'vercel.json must define a global /(.*) security headers rule');

    const map = new Map(globalRule.headers.map((h) => [h.key.toLowerCase(), h.value]));
    assert.ok(map.get('strict-transport-security')?.includes('max-age='));
    assert.equal(map.get('x-content-type-options'), 'nosniff');
    assert.equal(map.get('x-frame-options'), 'DENY');
    assert.equal(map.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.ok(map.get('permissions-policy')?.includes('camera=()'));

    const csp = map.get('content-security-policy') ?? '';
    assert.ok(csp.includes("default-src 'self'"), 'CSP must set default-src self');
    assert.ok(csp.includes("frame-ancestors 'none'"), 'CSP must block framing');
    assert.ok(csp.includes("object-src 'none'"), 'CSP must disable plugins/objects');
    assert.ok(csp.includes("base-uri 'self'"), 'CSP must restrict base-uri');
    assert.ok(csp.includes("worker-src 'self'"), 'CSP must permit same-origin Service Worker');
    assert.ok(csp.includes("manifest-src 'self'"), 'CSP must permit PWA manifest');
    assert.equal(csp.includes('*;'), false, 'CSP must not use blanket wildcards');
    assert.equal(csp.includes('unsafe-eval'), false, 'CSP must never allow unsafe-eval');
  });
});
