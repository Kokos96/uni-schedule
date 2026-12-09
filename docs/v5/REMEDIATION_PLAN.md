# Uni Schedule v5.0.0 — Remediation Plan (Updated Post-Wave 5B.3)

- **Updated:** 2026-12-09
- **Completed Locally:** Wave 5B.1 (`5d639e1`, `7/7`) & Wave 5B.3 (`5/8 VERIFIED_FIXED_LOCAL`, `1` `V5-017` `FIXED_LOCAL_AWAITING_REVERIFICATION`, `2` `PARTIALLY_FIXED`).
- **Next Recommended Package (Requires Owner Authorization):** **Wave 5B.2** (`8` findings: Backend, D1, Cron & Device Integrity).
- **Subsequent Planned Packages (Not Authorized Yet):** Wave 5B.4 (`8`) → Wave 5B.5 (`5`) → Wave 5B.6 (Full 64-finding Independent Re-Verification) → **Wave 5C (`U59` Cross-Faculty Exams/Credits Diagnostics & Fix)** → Wave 6 (Staging, Physical QA, Docs & Legal).

## Wave 5B.2 Status Snapshot (2026-12-09)

- **Branch:** `v5/wave5b2-backend-d1-cron`
- **Canonical Counts (`64` Total):** `VERIFIED_FIXED_LOCAL: 47` | `FIXED_LOCAL_AWAITING_REVERIFICATION: 1 (V5-030)` | `PARTIALLY_FIXED: 10` | `OPEN: 6` | `REOPENED: 0`
- **Non-Verified by Severity:** `P0: 0 | P1: 2 | P2: 10 | P3: 5` (Total: `17`)
- **Wave 5B.2 Dispositions:** `V5-017, V5-025, V5-026, V5-031, V5-032, V5-058, V5-062, V5-063` -> `VERIFIED_FIXED_LOCAL` (reviewer `c58ea0a3`); `V5-030` -> `FIXED_LOCAL_AWAITING_REVERIFICATION` (post-review commit `c50fefd`); `V5-037` -> adjusted to `PARTIALLY_FIXED` pending Owner decision on Clear All product contract.
- **Deferred Owner Issues:** `V5-001` (4.4.0/4.4.0.1 drafts), `V5-042` (RC SW cutover), `V5-037` (Clear All contract), `V5-063` (`DEVICE_LIMIT_POLICY.md` cap `10`), **Wave 5C / Notion `U59`** (cross-faculty exams/credits FEKT vs Foreign Languages).
