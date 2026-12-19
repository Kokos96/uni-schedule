import assert from 'node:assert/strict';
import test from 'node:test';
import { INSTALLED_APP_VERSION } from '../../src/data/releaseMeta';
import { compareSemver, getReleaseByVersion } from '../../src/data/releases';
import { readFileSync } from 'node:fs';

test('RC versioning: INSTALLED_APP_VERSION is 5.1.0-rc.1 and SemVer orders 4.4.2 < 5.0.0-rc.1 < 5.0.0', () => {
  assert.equal(INSTALLED_APP_VERSION, '5.1.0-rc.1');
  assert.ok(compareSemver(INSTALLED_APP_VERSION, '5.0.0') > 0);
  assert.ok(compareSemver('5.0.0-rc.1', '4.4.2') > 0);
  assert.ok(compareSemver('5.0.0', '5.0.0-rc.1') > 0);
});

test('V5-001 Option B: historical 4.4.0 and 4.4.0.1 are archived published with verified 2026-12-03 dates', () => {
  const r440 = getReleaseByVersion('4.4.0', { includeDraft: false });
  const r4401 = getReleaseByVersion('4.4.0.1', { includeDraft: false });
  assert.ok(r440);
  assert.ok(r4401);
  assert.equal(r440.publishedAt, '2026-12-03');
  assert.equal(r4401.publishedAt, '2026-12-03');
  assert.equal(r440.publicationStatus, 'published');
  assert.equal(r4401.publicationStatus, 'published');
});

test('V5-037 Option C: useAttendance exposes clearRecordsLocalOnly without enqueuing server delete tombstones', () => {
  const source = readFileSync(new URL('../../src/hooks/useAttendance.ts', import.meta.url), 'utf8');
  assert.match(source, /const clearRecordsLocalOnly = useCallback\(\(\) => \{/);
  // Verify clearRecordsLocalOnly clears pending queue directly without building unmarked tombstones
  const fnMatch = source.match(/const clearRecordsLocalOnly = useCallback\(\(\) => \{[\s\S]*?\}, \[\]\);/);
  assert.ok(fnMatch, 'clearRecordsLocalOnly callback must exist');
  assert.equal(fnMatch[0].includes("status: 'unmarked'"), false, 'Local-only clear must not emit server tombstones');
  assert.ok(fnMatch[0].includes('writeStorage(ATTENDANCE_QUEUE_KEY, [])'), 'Local-only clear must drop pending local queue');
});

test('SW cutover: public/sw.js uses fresh CACHE_VERSION v44 isolated from production v43', () => {
  const sw = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /const CACHE_VERSION = 'v44';/);
});
