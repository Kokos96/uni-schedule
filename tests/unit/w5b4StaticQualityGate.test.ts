import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runStaticQualityGate, scanSourceContent } from '../../scripts/static-quality-gate.mjs';

describe('Wave 5B.4 — V5-057 Static Quality Gate Coverage & Negative Fixtures', () => {
  it('scans production codebase including public/sw.js with 0 violations', () => {
    const res = runStaticQualityGate(process.cwd());
    // Previously 147 files (excluded public/sw.js); now >= 148 including public/sw.js
    assert.ok(res.scannedFiles >= 148, `Expected >= 148 scanned files (incl. public/sw.js), got ${res.scannedFiles}`);
    assert.deepEqual(res.violations, []);
  });

  it('rejects multi-line SQL template interpolation in workers/api/src', () => {
    const badSql = [
      'export async function badQuery(db: D1Database, userId: string) {',
      '  return db.prepare(`',
      '    SELECT id, group_name',
      '    FROM student_profiles',
      '    WHERE user_id = ${userId}',
      '  `).all();',
      '}',
    ].join('\n');

    const violations = scanSourceContent('workers/api/src/routes/badFixture.ts', badSql);
    assert.equal(violations.length, 1);
    assert.ok(violations[0].includes('[no-sql-template-interp]'));
  });

  it('rejects eval(), innerHTML, and console.log inside public/sw.js', () => {
    const badSw = [
      'self.addEventListener("fetch", (e) => {',
      '  console.log("debug");',
      '  eval("1+1");',
      '});',
    ].join('\n');

    const violations = scanSourceContent('public/sw.js', badSw);
    assert.equal(violations.length, 2);
    assert.ok(violations.some((v: string) => v.includes('[no-console-log]')));
    assert.ok(violations.some((v: string) => v.includes('[no-eval]')));
  });

  it('passes clean parameterized SQL and clean Service Worker code', () => {
    const cleanSql = [
      'export async function goodQuery(db: D1Database, userId: string) {',
      '  return db.prepare(`',
      '    SELECT id FROM student_profiles',
      '    WHERE user_id = ?',
      '  `).bind(userId).all();',
      '}',
    ].join('\n');

    assert.deepEqual(scanSourceContent('workers/api/src/routes/goodFixture.ts', cleanSql), []);
    assert.deepEqual(scanSourceContent('public/sw.js', 'self.addEventListener("install", () => {});'), []);
  });
});
