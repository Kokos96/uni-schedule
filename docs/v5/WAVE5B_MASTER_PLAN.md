# Wave5B.5 final local evidence — 2026-12-13

Wave5B.5 atOwnerGate:6localverified,005partial; total60verified/4partial. Wave5B.6NOTAUTHORIZED;Wave5C/U59deferred. Historicalpriorstatusbelow superseded.

FullcurrentOwnerGate: [WAVE5B5_REPORT.md](WAVE5B5_REPORT.md); [independentreview](INDEPENDENT_WAVE5B5_REVIEW.md). Oldercontentbelowhistorical, notcurrentstatus.

---

# Uni Schedule v5.0.0 — Wave 5B Remediation Master Plan (Updated Post-Wave 5B.3)

- **Updated:** 2026-12-09
- **Execution Order (Owner-Approved Calendar Priority):**
  1. **Wave 5B.1 — Data Integrity & Safe Migration (`7`):** **COMPLETED (LOCAL)** (`5d639e1`, `7/7 VERIFIED_FIXED_LOCAL`)
  2. **Wave 5B.3 — Academic Calendar, Parser, PWA & Functional Integrity (`8`):** **COMPLETED (LOCAL — PRIORITIZED FOR 2027 ROLLOVER)** (`5/8 VERIFIED_FIXED_LOCAL`, `1` `V5-017` `FIXED_LOCAL_AWAITING_REVERIFICATION`, `2` `PARTIALLY_FIXED`: `V5-001` Owner disposition / `V5-042` SW40 cutover)
  3. **Wave 5B.2 — Backend, D1, Cron & Device Integrity (`8`):** **NEXT RECOMMENDED — NOT AUTHORIZED YET** (`V5-025`, `V5-026`, `V5-030`, `V5-031`, `V5-032`, `V5-058`, `V5-062`, `V5-063`) — *Note: coordinate `workers/api/src/routes/universities.ts:724-725` (`31940e3`) during Wave 5B.2.*
  4. **Wave 5B.4 — Security, CI & Toolchain (`8`):** **NOT AUTHORIZED YET** (`V5-004`, `V5-010`, `V5-014`, `V5-053`, `V5-056`, `V5-057`, `V5-061`, `V5-064`)
  5. **Wave 5B.5 — Architecture, Performance & Cleanup (`5`):** **NOT AUTHORIZED YET** (`V5-005`, `V5-038`, `V5-049`, `V5-050`, `V5-060`)
  6. **Wave 5B.6 — Independent Re-Verification (`64`):** **NOT AUTHORIZED YET** (re-verify all `64` findings including `V5-017` `31940e3`, `V5-001`, `V5-042`)
  7. **Wave 5C — Deferred Owner-Reported Issue (`Notion U59`):** **DEFERRED — NOT AUTHORIZED YET**
     - **Symptom:** FEKT displays winter exams/credits, whereas Faculty of Foreign Languages shows none despite prior materials; other faculties unchecked; root cause unknown.
     - **Sequence:** Cross-faculty diagnostics → separately authorized fix → cross-faculty QA (after Wave 5B.1–5B.6 and before final v5.0.0 QA/release). No canonical finding ID assigned until duplicate check during Wave 5C diagnostics.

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
