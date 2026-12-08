import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('V5-006: App.tsx does not statically import heavy Settings/Backup/Release/Modal modules on startup', () => {
  const appSrc = readSrc('src/App.tsx');

  // Must not statically import value symbols from backup.ts (only type-only imports allowed)
  const staticBackupValueImport = /^import\s+(?!type\b)[^;]+from\s+['"]\.\/utils\/backup['"]/m;
  assert.equal(
    staticBackupValueImport.test(appSrc),
    false,
    'App.tsx must import merge helpers from ./utils/backupMerge, not value imports from ./utils/backup'
  );

  // Must not statically import NotificationsSettingsSection (use ./constants/events instead)
  assert.equal(
    appSrc.includes("from './components/settings/NotificationsSettingsSection'"),
    false,
    'App.tsx must import PUSH_PREFS_UPDATED_EVENT from ./constants/events'
  );

  // Must not statically import full RELEASES_CATALOG from ./data/releases
  const staticReleasesImport = /^import\s+(?!type\b)[^;]+from\s+['"]\.\/data\/releases['"]/m;
  assert.equal(
    staticReleasesImport.test(appSrc),
    false,
    'App.tsx must import lightweight metadata from ./data/releaseMeta and lazy-load ./data/releases'
  );

  // FirstLaunchOnboarding, WhatsNewModal, UpdateHistoryModal must be lazy-loaded
  assert.match(appSrc, /const FirstLaunchOnboarding = lazy\(/);
  assert.match(appSrc, /const WhatsNewModal = lazy\(/);
  assert.match(appSrc, /const UpdateHistoryModal = lazy\(/);
});

test('V5-005: useScheduleSource.ts loads university adapter registry dynamically off startup path', () => {
  const src = readSrc('src/hooks/useScheduleSource.ts');
  const staticRegistryImport = /^import\s+[^;]+from\s+['"]\.\.\/integrations\/universities\/registry['"]/m;
  assert.equal(
    staticRegistryImport.test(src),
    false,
    'useScheduleSource.ts must dynamically import ../integrations/universities/registry inside async paths'
  );
  assert.match(src, /await import\(['"]\.\.\/integrations\/universities\/registry['"]\)/);
});

test('V5-005: main.tsx keeps synchronous runStartupRecoveryOnce() before React mount (V5-045)', () => {
  const mainSrc = readSrc('src/main.tsx');
  const recoveryIdx = mainSrc.indexOf('runStartupRecoveryOnce()');
  const createRootIdx = mainSrc.indexOf('createRoot(');
  assert.ok(recoveryIdx !== -1, 'main.tsx must call runStartupRecoveryOnce()');
  assert.ok(createRootIdx !== -1, 'main.tsx must call createRoot()');
  assert.ok(recoveryIdx < createRootIdx, 'runStartupRecoveryOnce() must execute before createRoot()');
});
