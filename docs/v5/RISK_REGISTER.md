# Wave5B.5 final local evidence — 2026-12-13

005warmcausalproofpending;042leasesgrowth/GCnextactivation/repairedrollback-only; nativeiOS/WebKit/remoteCI/liveD1concurrency NOTTESTED. Ownerclear/drafts/cap10/RCgatespreserved.

FullcurrentOwnerGate: [WAVE5B5_REPORT.md](WAVE5B5_REPORT.md); [independentreview](INDEPENDENT_WAVE5B5_REVIEW.md). Oldercontentbelowhistorical, notcurrentstatus.

---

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

## Wave 5B.4 Status Snapshot (2026-12-10)

- **Branch:** `v5/wave5b4-security-ci-toolchain` (audited implementation SHA: `da8c8534dd1d91e3cea16d636794f5157c283112`)
- **Canonical Counts (`64` Total):** `VERIFIED_FIXED_LOCAL: 54` | `FIXED_LOCAL_AWAITING_REVERIFICATION: 0` | `PARTIALLY_FIXED: 9` | `OPEN: 1` | `REOPENED: 0`
- **Remaining Non-Verified (`10`):** `P0: 0 | P1: 1 | P2: 5 | P3: 4` (`V5-001`, `V5-005`, `V5-014`, `V5-037`, `V5-038`, `V5-042`, `V5-049`, `V5-050`, `V5-060`, `V5-064`).
- **Isolated Toolchain Candidates (NOT integrated):** `v5/toolchain-backend-wrangler` (`9bb532d`, 0/0 advisories), `v5/toolchain-frontend-vite8` (`29a4eee`, 0/0 advisories, Vite 8 Rolldown build `2.00s`, Main JS `389.22 kB` / `106.82 kB` gz).
- **Contingency Hotfix (NOT published):** `hotfix/v4.4.3-academic-2027` @ `b25c37c96575b677b0d26c6544d71150af0c3436`.
- **Deferred Owner Decisions & Wave 5C/U59:** Preserved untouched.
