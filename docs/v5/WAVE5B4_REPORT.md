# UNI SCHEDULE v5.0.0 — WAVE 5B.4 REPORT (Security, CI & Toolchain Hardening)

- **Date:** 2026-12-10
- **Active Branch:** `v5/wave5b4-security-ci-toolchain` (based on Wave 5B.2 `320382c825470c44af976360f5780829e8311d20`)
- **Implementation Checkpoint Audited by Reviewer `111c2b1e`:** `da8c8534dd1d91e3cea16d636794f5157c283112`
- **Production (FROZEN):** `v4.4.2` / `SW39` / `a07777d79de0237aa612c121e30f8ec1362fe118` (UNCHANGED)
- **Safe Migration:** `BLOCKED FOR PRODUCTION` | **Production Readiness:** `NOT READY`

## 1. Wave 5B.4 Findings & Independent Reviewer (`111c2b1e`) Verdicts

| ID | Sev | Commit(s) | Reviewer Verdict (`111c2b1e`) | Notes |
|---|---|---|---|---|
| **V5-004** | P2 | `0d42617`, `fb6f5d9` | **`VERIFIED_FIXED_LOCAL`** | `.nvmrc=22.23.5`, `engines.node >=22.13.0 <23.0.0`, `@types/node@22.15.3` |
| **V5-056** | P2 | `0d42617` | **`VERIFIED_FIXED_LOCAL`** | `engines.node` aligned with unflagged `node:sqlite` & CI `.nvmrc` |
| **V5-053** | P1 | `0d42617` | **`VERIFIED_FIXED_LOCAL`** | Exact `tsx@4.23.15` pinned in both lockfiles; zero `npx tsx` in npm scripts/CI |
| **V5-010** | P2 | `96c8c24` | **`VERIFIED_FIXED_LOCAL`** | `503 ADMIN_DISABLED` oracle eliminated; constant-time `401 UNAUTHORIZED` |
| **V5-057** | P2 | `471e133` | **`VERIFIED_FIXED_LOCAL`** | `public/sw.js` scanned (`148` files) + multi-line SQL template checks + fixtures |
| **V5-061** | P3 | `fb6f5d9` | **`VERIFIED_FIXED_LOCAL`** | `*.workers.dev` removed from `vercel.json` `connect-src`; exact origins pinned |
| **V5-064** | P3 | `fb6f5d9`, `da8c853` | **`PARTIALLY_FIXED`** | Stale meta/preview URLs/`.dev.vars.example` fixed; `tsconfig.test.json` covers 5/60 tests (remaining 55 legacy fixtures scheduled for Wave 5B.5) |
| **V5-014** | P2 | `9bb532d`, `29a4eee` (isolated) | **`PARTIALLY_FIXED`** | Main branch: 0 runtime advisories (2 root dev + 6 api dev-CLI); isolated candidates achieve 0/0 |
| **V5-030** | P2 | `c50fefd` (Wave 5B.2) | **`VERIFIED_FIXED_LOCAL`** | `0013` SQL/TS parity & `LIMIT 2` guard verified by `111c2b1e` |

## 2. Updated Canonical Registry Counts (`64` Total)
- `VERIFIED_FIXED_LOCAL`: **54**
- `FIXED_LOCAL_AWAITING_REVERIFICATION`: **0**
- `PARTIALLY_FIXED`: **9**
- `OPEN`: **1**
- `REOPENED`: **0**
- Non-verified remaining: **10** (`P0: 0 | P1: 1 | P2: 5 | P3: 4`)
