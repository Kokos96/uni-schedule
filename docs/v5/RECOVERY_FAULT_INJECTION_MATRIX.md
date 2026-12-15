# Wave 5B.1 — Startup Recovery Fault-Injection Matrix (`V5-052`, `V5-045`)

- **Updated:** 2026-12-09
- **Commit:** `8c3d4c4`
- **Architectural Limitation:** Web `localStorage` is **NOT** an ACID transactional database. Fail-safe protection is achieved via pre-import snapshot, persistent recovery journal (`uni_schedule_import_recovery_v1`), per-key write + read-back verification, pre-clear quota-safe rollback, journal retention on rollback failure, and synchronous pre-mount `<RecoverySafeMode>` gating in `src/main.tsx`.

| # | Fault / Boundary Scenario | Expected State | Verified Result | Test / Proof |
| :-: | :--- | :--- | :---: | :--- |
| 1 | No recovery journal present | `NO_RECOVERY_REQUIRED` | **PASS** | `w5b1RecoveryFaultInjection.test.ts` #1 |
| 2 | Crash before journal creation | Original state untouched | **PASS** | `w5b1RecoveryFaultInjection.test.ts` #2 |
| 3 | Crash after journal creation & mid-import | `RECOVERY_SUCCESS`, original restored, journal cleared | **PASS** | `w5b1RecoveryFaultInjection.test.ts` #3 |
| 4 | `QuotaExceededError` on `setItem()` during restore | `RECOVERY_FAILED`, journal retained, errors preserved | **PASS** | `w5b1RecoveryFaultInjection.test.ts` #4 + Playwright E2E |
| 5 | Retry after freeing space / clearing fault | `RECOVERY_SUCCESS`, all original keys restored, journal cleared | **PASS** | `w5b1RecoveryFaultInjection.test.ts` #4 + Playwright E2E |
| 6 | Failure on `removeItem()` for `prevValue === null` | `RECOVERY_FAILED`, `failedKeys` tracked, journal retained | **PASS** | `w5b1RecoveryFaultInjection.test.ts` #5 |
| 7 | Read-back verification mismatch on restore | `ok: false`, `failedKeys` tracked | **PASS** | `w5b1RecoveryFaultInjection.test.ts` #6 |
| 8 | Repeated startup recovery after success | Idempotent `NO_RECOVERY_REQUIRED` | **PASS** | `w5b1RecoveryFaultInjection.test.ts` #7 |
| 9 | Corrupt JSON / unsupported format / disallowed keys | Cleared safely, `NO_RECOVERY_REQUIRED`, non-portable keys untouched | **PASS** | `w5b1RecoveryFaultInjection.test.ts` #8 |
| 10 | `QuotaExceededError` during `applyRecoverableStorageWrites` | Touched keys rolled back, journal cleared | **PASS** | `w5b1RecoveryFaultInjection.test.ts` #9 |
| 11 | Recovery without network & without lazy `backup.ts` | Synchronous, 0 `fetch()`, 0 `backup.ts` import | **PASS** | `w5b1RecoveryFaultInjection.test.ts` #10 |
| 12 | Browser E2E: `RECOVERY_FAILED` blocks `<App />` & sync | `<RecoverySafeMode>` mounted, `navMounted: false`, retry boots `<App />` | **PASS** | `w5b1_browser_e2e.py` (`ALL_PASS`) |
