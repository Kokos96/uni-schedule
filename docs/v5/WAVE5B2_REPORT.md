# UNI SCHEDULE v5.0.0 — WAVE 5B.2 REPORT (Backend, D1, Cron & Device Integrity)

- **Date:** 2026-12-09
- **Branch:** `v5/wave5b2-backend-d1-cron` (based on Wave 5B.3 `8bfb14a790c56a1801088a5144f2ec3df0fd6d49`)
- **Production Baseline (FROZEN):** `v4.4.2` / `SW39` / `a07777d79de0237aa612c121e30f8ec1362fe118` (UNCHANGED)
- **Safe Migration Status:** `BLOCKED FOR PRODUCTION` (local candidate only; physical iPhone QA pending)
- **Production Readiness:** `NOT READY` (Waves 5B.4, 5B.5, 5B.6, Wave 5C/U59, Staging & Physical iPhone QA pending)

## 1. Executive Summary

Wave 5B.2 addressed all 8 authorized backend/D1/Cron/device findings (`V5-025`, `V5-026`, `V5-030`, `V5-031`, `V5-032`, `V5-058`, `V5-062`, `V5-063`) plus independent real-SQLite re-verification of `V5-017`, built and verified the isolated production contingency hotfix branch `hotfix/v4.4.3-academic-2027` (`480868380ad73c6dad6383765b060ac95e6e787a`), executed realistic `*/5 * * * *` multi-tick Cron benchmarks (`10..5000` subscriptions), and underwent independent read-only review (`c58ea0a3`).

## 2. Finding Dispositions & Commits

| ID | Severity | Commit(s) | Independent Reviewer (`c58ea0a3`) | Post-Review Status |
|---|---|---|---|---|
| **V5-017** | P1 | `8403d7a`, `c50fefd`, `8d4d72a` | `VERIFIED_FIXED_LOCAL` | `VERIFIED_FIXED_LOCAL` |
| **V5-025** | P1 | `012767f` | `VERIFIED_FIXED_LOCAL` | `VERIFIED_FIXED_LOCAL` |
| **V5-026** | P1 | `7fd4ff1`, `ae8fc27` | `VERIFIED_FIXED_LOCAL` | `VERIFIED_FIXED_LOCAL` |
| **V5-030** | P2 | `9d0ad20`, `b0070ad`, `c50fefd` | `PARTIALLY_FIXED` (pre-`c50fefd`) | `FIXED_LOCAL_AWAITING_REVERIFICATION` |
| **V5-031** | P2 | `92589fe` | `VERIFIED_FIXED_LOCAL` | `VERIFIED_FIXED_LOCAL` |
| **V5-032** | P2 | `866ee62` | `VERIFIED_FIXED_LOCAL` | `VERIFIED_FIXED_LOCAL` |
| **V5-058** | P2 | `866ee62` | `VERIFIED_FIXED_LOCAL` | `VERIFIED_FIXED_LOCAL` |
| **V5-062** | P3 | `866ee62`, `c50fefd` | `VERIFIED_FIXED_LOCAL` | `VERIFIED_FIXED_LOCAL` |
| **V5-063** | P3 | `92589fe` | `VERIFIED_FIXED_LOCAL` | `VERIFIED_FIXED_LOCAL` (cap `10` pending Owner decision) |
| **V5-037** | P2 | (Wave 5B.1) | Owner Gate adjustment | `PARTIALLY_FIXED` (account-wide Clear All NOT approved) |

## 3. Updated Canonical Registry Counts (`64` Total)

- `VERIFIED_FIXED_LOCAL`: **47**
- `FIXED_LOCAL_AWAITING_REVERIFICATION`: **1** (`V5-030` post-review commit `c50fefd`)
- `PARTIALLY_FIXED`: **10** (`V5-001`, `V5-037`, `V5-042`, plus Wave 5B.4/5B.5 items)
- `OPEN`: **6**
- `REOPENED`: **0**
- Non-verified by severity: `P0: 0 | P1: 2 | P2: 10 | P3: 5` (Total non-verified: `17`)

## 4. Deferred Owner Decisions & Wave 5C

- **`V5-001`:** Historical `4.4.0` / `4.4.0.1` remain `draft` pending Owner disposition (see `WAVE5B3_FOLLOWUP_VERIFICATION.md`).
- **`V5-042`:** Live `SW39` untouched; atomic `v40` cache cutover planned for Release Candidate.
- **`V5-037`:** Account-wide Clear All deletion is NOT approved; comparison of Device-local wipe vs Account-wide deletion documented in `WAVE5B3_FOLLOWUP_VERIFICATION.md`.
- **`V5-063` Device Cap (`10`):** Policy recommendation & alternatives documented in `DEVICE_LIMIT_POLICY.md`.
- **Wave 5C / Notion `U59`:** Cross-faculty exams/credits discrepancy (FEKT vs Foreign Languages) preserved as DEFERRED (note: `V5-058` ensures D1 outages no longer mask missing data as `200 []`, but does not close `U59`).
