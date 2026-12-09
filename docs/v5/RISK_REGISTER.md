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

## Wave 5B.2 Status Snapshot (2026-12-09)

- **Branch:** `v5/wave5b2-backend-d1-cron`
- **Canonical Counts (`64` Total):** `VERIFIED_FIXED_LOCAL: 47` | `FIXED_LOCAL_AWAITING_REVERIFICATION: 1 (V5-030)` | `PARTIALLY_FIXED: 10` | `OPEN: 6` | `REOPENED: 0`
- **Non-Verified by Severity:** `P0: 0 | P1: 2 | P2: 10 | P3: 5` (Total: `17`)
- **Wave 5B.2 Dispositions:** `V5-017, V5-025, V5-026, V5-031, V5-032, V5-058, V5-062, V5-063` -> `VERIFIED_FIXED_LOCAL` (reviewer `c58ea0a3`); `V5-030` -> `FIXED_LOCAL_AWAITING_REVERIFICATION` (post-review commit `c50fefd`); `V5-037` -> adjusted to `PARTIALLY_FIXED` pending Owner decision on Clear All product contract.
- **Deferred Owner Issues:** `V5-001` (4.4.0/4.4.0.1 drafts), `V5-042` (RC SW cutover), `V5-037` (Clear All contract), `V5-063` (`DEVICE_LIMIT_POLICY.md` cap `10`), **Wave 5C / Notion `U59`** (cross-faculty exams/credits FEKT vs Foreign Languages).
