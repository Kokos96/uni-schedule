# Uni Schedule v5.0.0 — Risk Register (Updated Post-Wave 5B.3)

- **Updated:** 2026-12-09

| Risk ID | Severity | Status | Description & Next Package |
| :--- | :---: | :---: | :--- |
| `RISK-SAFE-MIGRATION-PHYSICAL` | **High** | **BLOCKED FOR PRODUCTION** | Physical iPhone Safari + Standalone PWA acceptance pending (Wave 6). |
| `RISK-CLEAR-ALL-SYNC-SCOPE` (`V5-037`) | **Med** | **OWNER CONFIRMATION NEEDED** | Current Clear All enqueues delete tombstones for attendance & session completions (propagating to linked devices). Confirm whether this is the desired product contract or if a device-only wipe without server tombstones is preferred. |
| `RISK-ACADEMIC-2027` (`V5-016`/`V5-017`) | **P1 / High** | **LOCAL FIXED (`31940e3` awaiting re-verify) / PROD UNPATCHED** | Milestones `2026-12-22`, `2026-12-27`, `2027-01-01`; isolated hotfix plan ready in `CONTINGENCY_HOTFIX_PLAN.md`. |
| `RISK-CRON-D1` (`V5-025`/`V5-026`/`V5-030`) | **P1 / High** | **NEXT: WAVE 5B.2** | 5-min Cron tail starvation, retry subrequest budget, dead `group_name_norm` index, D1 snapshot concurrency. |
| `RISK-WAVE5C-U59` | **High (Deferred)** | **DEFERRED (WAVE 5C / U59)** | Cross-faculty winter exams/credits missing on Faculty of Foreign Languages; other faculties unchecked; scheduled after Wave 5B.1–5B.6. |
| `RISK-V5001-V5042-DISPOSITION` | **P1 / P2** | **AWAITING OWNER / CUTOVER** | `V5-001` (`4.4.0`/`4.4.0.1` draft disposition) & `V5-042` (`CACHE_VERSION` bump `v39 -> v40` deferred to release cutover). |
