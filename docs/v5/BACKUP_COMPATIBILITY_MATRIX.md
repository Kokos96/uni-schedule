# UNI SCHEDULE v5.0.0 — BACKUP SCHEMA COMPATIBILITY MATRIX (`BACKUP_COMPATIBILITY_MATRIX.md`)

- **Date:** `2026-12-08`
- **Test Evidence:** `tests/unit/h01SafeMigration.test.ts` (`18/18 PASS`), `tests/unit/w3GroupCSafeMigration.test.ts` (`5/5 PASS`), `w3_safe_migration_e2e.py` (2-context Chromium E2E PASS).

| Schema / Scenario | Result | Verified Behavior |
|---|---|---|
| **v3 Full Roundtrip** | **PASS** | Preserves `settings`, `universityProfile`, `seasonal`, `attendance`, `notes`, `deadlines`, `academicCompletions`, `statsOnlyMyLessons`, `notificationPreferences`, `seenReleases`; `0` secrets exported |
| **v2 -> v3 Compatible Import** | **PASS** | Imports v2 sections cleanly without marking absent v3 sections as present or wiping local v3 data |
| **v1 Raw `AttendanceRecord[]` -> v3** | **PASS** | Imports legacy v1 attendance safely; dated local attendance wins over undated v1 records (`V5-044`) |
| **Future Unsupported Schema (`schemaVersion: 99`)** | **PASS (Rejected)** | Rejected cleanly with validation error; zero storage mutation |
| **Malformed / Oversized (`> 2 MiB`) JSON** | **PASS (Rejected)** | Rejected before `JSON.parse` / mutation |
| **Prototype Pollution (`__proto__`, `constructor`, `prototype`, value-level `eventId`)** | **PASS (Rejected)** | Rejected at both JSON key reviver and `validateAcademicCompletions()` value check (`V5-013`) |
| **Secret / Credential Exclusion (`syncToken`, `p256dh`, `endpoint`, `userId`)** | **PASS (Rejected)** | Rejected on import; never serialized on export |
| **Unsafe URLs (`javascript:`, `data:`) in Notes/Deadlines** | **PASS (Rejected)** | Rejected via `normalizeExternalUrl()` |
| **Replace Mode (Clean Settings)** | **PASS** | Constructs clean settings from `DEFAULT_SETTINGS` without leaking old `universityProfile`/`electives`/`track` (`V5-048`) |
| **Merge Mode (Duplicate Import Idempotency)** | **PASS** | Newer timestamps win deterministically; repeated import produces identical normalized state |
| **OLD -> NEW Isolated 2-Context E2E** | **PASS** | Exported in Context A -> imported in isolated Context B -> verified field-level parity after reload (`0` CSP violations, independent device auth) |
| **Empty Remote Sync After Restore** | **PASS** | Empty remote state never wipes locally restored attendance or academic completions |
