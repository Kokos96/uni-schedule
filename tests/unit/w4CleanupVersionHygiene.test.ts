import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { INSTALLED_APP_VERSION } from '../../src/data/releases';
import { normalizeSubjectForAttendance } from '../../src/utils/attendanceResolution';
import { BACKUP_APP_VERSION } from '../../src/utils/backup';

const ROOT = process.cwd();

describe('Wave 4 W4-B/C (V5-003, V5-049, V5-050, V5-051): Version Contract, Dead Code Cleanup & Hygiene', () => {
  it('V5-003: enforces single source of truth for product version across package.json, workers/api, releases.ts, backup.ts & /api/health', () => {
    const rootPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { version: string };
    const apiPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'workers/api/package.json'), 'utf8')) as { version: string };
    const workerSrc = fs.readFileSync(path.join(ROOT, 'workers/api/src/index.ts'), 'utf8');

    assert.equal(rootPkg.version, INSTALLED_APP_VERSION);
    assert.equal(apiPkg.version, INSTALLED_APP_VERSION);
    assert.equal(BACKUP_APP_VERSION, INSTALLED_APP_VERSION);
    assert.match(workerSrc, /version:\s*INSTALLED_APP_VERSION/);
  });

  it('V5-049: confirms dead code removed (SessionOverviewCard, useScrollCompact, duplicate /api/health) while preserving active cn.ts', () => {
    assert.equal(fs.existsSync(path.join(ROOT, 'src/components/schedule/SessionOverviewCard.tsx')), false);
    assert.equal(fs.existsSync(path.join(ROOT, 'src/utils/cn.ts')), true, 'cn.ts is actively used by 18 UI components');

    const scrollSrc = fs.readFileSync(path.join(ROOT, 'src/hooks/useScrollCompact.ts'), 'utf8');
    assert.doesNotMatch(scrollSrc, /export function useScrollCompact\b/);
    assert.match(scrollSrc, /export function useScrollDockProgress\b/);

    const workerSrc = fs.readFileSync(path.join(ROOT, 'workers/api/src/index.ts'), 'utf8');
    const healthMatches = workerSrc.match(/['"]\/api\/health['"]/g) ?? [];
    assert.equal(healthMatches.length, 1, 'Duplicate unreachable /api/health route must be removed');
  });

  it('V5-050 & V5-051: verifies updated docs/TESTING.md, generic offline.html, clean Share MIME & Latin y->у homoglyph', () => {
    const testingDoc = fs.readFileSync(path.join(ROOT, 'docs/TESTING.md'), 'utf8');
    assert.match(testingDoc, /npm run check:all/);
    assert.match(testingDoc, /Node\.js:\*\* `v22\.x`/);

    const offlineHtml = fs.readFileSync(path.join(ROOT, 'public/offline.html'), 'utf8');
    assert.doesNotMatch(offlineHtml, /ФЕП-33с/);

    const backupUi = fs.readFileSync(path.join(ROOT, 'src/components/settings/BackupSection.tsx'), 'utf8');
    assert.match(backupUi, /new File\(\[json\], filename, \{ type: 'application\/json' \}\)/);

    assert.equal(
      normalizeSubjectForAttendance('Cyчасна історія'),
      normalizeSubjectForAttendance('Сучасна історія'),
      'Latin y must normalize to Cyrillic у'
    );
  });
});
