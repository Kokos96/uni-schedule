# Wave5B.5 final local evidence — 2026-12-13

App1253→939, purebackup/releaselifecycle boundaries, fourstablehooks, completiontransactions/navigationpure, unmountguard. IndependentreviewlocalPASS.

FullcurrentOwnerGate: [WAVE5B5_REPORT.md](WAVE5B5_REPORT.md); [independentreview](INDEPENDENT_WAVE5B5_REVIEW.md). Oldercontentbelowhistorical, notcurrentstatus.

---

# Wave 4 — Global Refactoring Report

- **Updated:** 2026-12-08
- **Branch:** `v5/wave4-perf-cleanup-qa`

## Key Architectural Refactorings
1. **Decoupled Startup Entry from Settings, Backup & Notifications (`V5-006`, `8c82efe`):**
   - Extracted `src/constants/events.ts` (`PUSH_PREFS_UPDATED_EVENT`) so `App.tsx` no longer statically imports `NotificationsSettingsSection.tsx` (`21 kB`).
   - Extracted `src/utils/backupMerge.ts` (`deduplicateAttendanceRecords`, `mergeByIdWithTimestamp`, `mergeAcademicCompletionsMap`) so `App.tsx`, `useAttendance`, `useNotes`, `useDeadlines`, and `useAcademicCalendar` no longer statically pull the `48 kB` `src/utils/backup.ts` monolith into startup.
   - Kept `src/utils/backupRecovery.ts` (`~3 kB`) synchronous in `src/main.tsx` before `createRoot()` (`V5-045`).
2. **Decoupled Release Metadata from Historical Changelog Prose (`V5-005`, `8c82efe`):**
   - Extracted `src/data/releaseMeta.ts` (`INSTALLED_APP_VERSION`, SemVer helpers) and `src/utils/releaseStateCore.ts`; `App.tsx` lazily hydrates full `RELEASES_CATALOG` (`20.73 kB` chunk) after mount while keeping `src/data/releases.ts` and `src/utils/releaseTracking.ts` 100% backwards-compatible.
3. **Decoupled LNU Parser/Adapter from Synchronous Startup (`V5-005`, `8c82efe`):**
   - Added `src/integrations/universities/meta.ts` (`isLiveUniversityId`); `useScheduleSource.ts` dynamically imports `../integrations/universities/registry` inside async sync/history paths, moving `lnuAdapter` + `lnuParser` into a `12.06 kB` lazy chunk.
4. **Modal, Sheet & Non-Critical Seasonal Lazy Boundaries (`V5-005`, `8c82efe`):**
   - Extracted `src/components/schedule/AcademicSessionSheet.tsx` out of `AcademicExperience.tsx` and lazy-loaded it alongside `AcademicEventDrawer`, `HistoricalAttendanceSection`, `FirstLaunchOnboarding`, `WhatsNewModal`, `UpdateHistoryModal`, `DesktopWinterFrame` (`>= 1024px` only), `SnowfallLayer`, and `CozyWinterScene`.
   - Because `AcademicSessionSheet` was the sole eager caller of `ModalDrawer`, both `ModalDrawer` (`5.55 kB`) and `useBottomSheetSwipe` (`4.73 kB`) moved cleanly off the startup critical path.
   - Deduplicated `Gear` -> `GearSix` in `SidebarNav.tsx` (matching `BottomNav.tsx`, saving `11.82 kB`).
5. **Single Version Contract (`V5-003`, `b8d6932`):**
   - Unified `BACKUP_APP_VERSION = INSTALLED_APP_VERSION` (`4.4.2`), `workers/api/package.json` (`4.4.2`), and `/api/health` (`version: INSTALLED_APP_VERSION`), preserving `405 Method Not Allowed` (`Allow: GET`) on non-GET `/api/health` (`e51187f`).


## Resume from c329359 — 2026-12-10 / Wave5B.5 IN PROGRESS
- Confirmed branch, c329359 ancestry includes48ac987/e0cb1ec; tracked tree clean at resume, all historical untracked retained. Existing combined core raw logs inspected, not rerun. Production/STRUM untouched.
- Integrated toolchain browser evidence at implementation e0cb1ec (runtime identical c329359): actual local CSP served; all three inline script hashes in index/offline match; mobile390x844 +desktop1366x768 installation/controller, offline reload and four lazy routes PASS, page errors0/CSP violations0. Raw integrated-browser-acceptance.json. External API requests intercepted, DNS blocked; existing synthetic returning-user fixture. Not native gestures/physical WebKit, not full Backup/PWA update/recovery/multi-tab acceptance. Browser harness preliminary runs failed due CSP string-eval and release modal intercept; fixed harness to function callbacks and user-visible modal dismissal, no source/CSP weakening.
- Preliminary independent read-only architecture review (wave5b5_review): App baseline1253LOC; release lifecycle222–416, academic derivation435–546, legacy activation549–577, navigation579–637, backup650–835, historical attendance904–953, UI955–1237. Reviewer qualified unmount concerns as risks, not proven findings; existing schedule generation guards preserved.
- First architecture implementation de39dcf: App1144LOC, pure135LOC backupWritePlan module. Pure portable write planning now explicit; React/journal/state/sync/push effects remain ordered after successful journal write. No opaque Godhook, no schemas/keys/contracts changed. Narrow reviewer found no blocking defect (uncommitted identical runtime source review); FINAL exact-SHA review still pending. Return-object coupling remains; no performance claim from LOC change.
- Tests: initial extraction301/303 with2 source-guard location failures, not behavior regressions. Guards now assert App planner call AND original invariant in planner; no assertions removed. Full303/303 +production typecheck PASS; then fourth behavioral test added and targeted4/4 PASS. Full final304 suite NOT RUN yet. New tests cover Replace optional leakage, attendance-only scope, idempotent seen merge, absent sections. Logs backup-plan-tests/types/behavior. Test-typecheck expansion still pending (current test config excludes new w5b5 tests, acknowledged).
- Findings statuses NOT changed:54verified/9partial/1open. V5-005/014/038/049/050/060/064 not fully accepted. Wave5B.5 NOT complete, production readiness NOT READY, Safe Migration BLOCKED FOR PRODUCTION.
- NEXT EXACT ACTION: finish behavioral acceptance (local populated D1 migrations/Cron evidence, PWA update+rollback under frozenSW39 constraints, multiple tabs, Backup/Recovery/attendance/native gesture coverage); continue responsibility decomposition and measured optimization; complete full tests/scripts typecheck and cleanup evidence; final exactimplementationSHA regression and independent review; only then owner gate. Do not repeat toolchain integration, baseline ci/tests or completed browser scenario without changed inputs.
- No push/deploy/remote migrations/production/historical archive deletion/data operations/H01/next waves. Frozen production4.4.2/SW39/a07777d; deferred policy decisions unchanged.
