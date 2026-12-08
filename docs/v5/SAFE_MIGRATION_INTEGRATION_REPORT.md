# UNI SCHEDULE v5.0.0 — SAFE MIGRATION INTEGRATION REPORT (`SAFE_MIGRATION_INTEGRATION_REPORT.md`)

- **Date:** `2026-12-08`
- **Sub-Branch Checkpoint:** `v5/wave3-safe-migration-sub` (`e3849c1`, branched from Wave 3 Group A+B `7aecb09`, cherry-picked `8999fbc` cleanly with `0` conflicts, stabilized all 7 findings, fast-forward merged into `v5/wave3-ux-parser-safe-migration`).
- **Current Status:** **`LOCAL INTEGRATION VERIFIED / PHYSICAL ACCEPTANCE PENDING`** (**`BLOCKED FOR PRODUCTION`** until Gate G5 physical iOS acceptance).

## 1. All 7 Safe Migration Findings Resolved Locally
- **`V5-012` (`P2`):** Hardened Backup v3 parser/validator (`2 MiB` cap, depth/record limits, URL scheme validation, prototype-pollution & credential rejection) integrated from `8999fbc`.
- **`V5-013` (`P3`):** Rejected `PROTOTYPE_POLLUTION_KEYS` in `eventId` value inside `validateAcademicCompletions()`; strictly allowlisted `recoverInterruptedImportIfNeeded()` snapshot keys to `PORTABLE_STORAGE_KEYS` with `string | null` values.
- **`V5-044` (`P2`):** Fixed `isIncomingTimestampNewer()` so dated local attendance records always win over undated legacy v1 incoming records during Merge.
- **`V5-045` (`P1`):** Executed `runStartupRecoveryOnce()` **synchronously in `src/main.tsx` BEFORE `renderApp()`**, guaranteeing all React hooks hydrate directly from the restored pre-import snapshot (verified via Playwright Crash Recovery E2E).
- **`V5-046` (`P1`):** Fixed `classifyViewportCapability()` to compare against the most recent sample `>= 500ms` earlier, gated focus sampling on `isTextInputFocused()` transitions, and added `+600ms` follow-up timer on `TRANSIENT_VIEWPORT` so `ViewportMigrationCard` never permanently self-unmounts on tap.
- **`V5-047` (`P1`):** Added `isCheckingSubscription` + explicit `uni_schedule_backup_push_restored_v1` flag (set ONLY on backup import and cleared on re-subscribe), eliminating false-positive push-restored banner flashes.
- **`V5-048` (`P2`):** `restoreStorageSnapshot()` pre-clears touched keys before restoring `prevValues` (prevents secondary `QuotaExceededError`); `replace` mode constructs clean settings from `DEFAULT_SETTINGS` without leaking old optional fields; `setSeenReleaseIds()` updates React state immediately after `writeResult.ok`.

## 2. Honest Storage Guarantees & Limitations
- Browser `localStorage` is **not** a full ACID database; `applyRecoverableStorageWrites()` provides best-effort pre-import snapshot, recovery journal, read-back verification, and automatic rollback (with pre-clear quota safety).
- Authentication credentials (`syncToken`, `uni_schedule_device_auth_v1`, push endpoints/keys) are **never** exported or imported; each installation keeps an independent device identity.
