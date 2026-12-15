# UNI SCHEDULE v5.0.0 — IMPORT CRASH RECOVERY TEST RESULTS (`IMPORT_RECOVERY_TEST_RESULTS.md`)

- **Date:** `2026-12-08`
- **Status:** **PASS (Local Unit + Real Chromium E2E)**

| Scenario | Test Location | Result |
|---|---|---|
| Multi-key write success + recovery journal cleanup | `h01SafeMigration.test.ts` | **PASS** |
| `QuotaExceededError` mid-import -> automatic rollback | `h01SafeMigration.test.ts` | **PASS** |
| Tight-quota rollback with grown touched keys (pre-clear before restore, `V5-048`) | `w3GroupCSafeMigration.test.ts` | **PASS** |
| Recovery journal strict `PORTABLE_STORAGE_KEYS` allowlist (ignores `uni_schedule_device_auth_v1`, `V5-013`) | `w3GroupCSafeMigration.test.ts` | **PASS** |
| Interrupted import crash recovery **synchronously in `src/main.tsx` BEFORE React hydration** (`V5-045`) | `w3_safe_migration_e2e.py` (Context C) | **PASS** (`crashRecoveryRestoredPreImport: true`, `crashRecoveryJournalCleared: true`) |
| `seenReleaseIds` & `uni_schedule_backup_push_restored_v1` gated strictly AFTER `writeResult.ok` | `src/App.tsx` + `w3GroupCSafeMigration.test.ts` | **PASS** |
