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
