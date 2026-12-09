# Wave 5B.1 — Backup Merge & Replace Integrity Verification (`V5-048`, `V5-044`)

- **Updated:** 2026-12-09
- **Commit:** `15d1102`

## 1. True Replace Semantics (`V5-048`)
- Added `buildReplacedSettings()` & `replaceSettings()` in `src/hooks/useSettings.ts` — constructs clean settings from `DEFAULT_SETTINGS + incomingSettings` without spreading previous optional fields (`universityProfile`, `selectedElectives`, `selectedTrack`, `selectedParallelGroups`, `seasonal`).
- `src/App.tsx:648,764` restricts `settings.seasonal` fallback to `mode === 'merge'` and dispatches `replaceSettings(nextSettingsPayload)` in Replace mode (leaving Merge mode unchanged).
- Non-portable device auth (`uni_schedule_device_auth_v1`) and push subscription keys remain untouched outside portable backup scope.

## 2. Legacy v1 Merge Precedence (`V5-044`)
- Extracted `resolveAttendanceMerge()` in `src/utils/backupMerge.ts` and wired `useAttendance.mergeRecords()` (`src/hooks/useAttendance.ts:234`) to preserve `undefined` `updatedAt` on legacy v1 records **until after** conflict resolution.
- Verified all 8 precedence cases in `tests/unit/w5b1MergeReplaceIntegrity.test.ts`:
  1. Dated local vs undated legacy v1 incoming → **dated local wins** (no overwrite, no spurious sync).
  2. Undated local vs dated incoming → **dated incoming wins**.
  3. Newer local vs older incoming → **newer local wins**.
  4. Older local vs newer incoming → **newer incoming wins**.
  5. Equal timestamps (same status) → **no-op, no spurious sync**.
  6. Both undated → **incoming wins, stamped `nowIso` after winning**.
  7. Dated local vs invalid timestamp incoming → **dated local wins**.
  8. Pending delete tombstone vs undated/older incoming → **tombstone respected (no resurrection)**; newer dated incoming may restore.
