# Uni Schedule v5.0.0 — Master Progress Ledger (Post-Wave 5B.3)

- **Updated:** 2026-12-09
- **Current Phase:** **Wave 5B.3 COMPLETED (Local) — Awaiting Owner Gate — Wave 5B.3**
- **Production:** **UNTOUCHED** (`v4.4.2`, `a07777d79de0237aa612c121e30f8ec1362fe118`, SW39, `https://uni-schedule-opal.vercel.app`)

## Checkpoints Ledger
| Checkpoint | Branch / Tag | SHA | Status |
| :--- | :--- | :--- | :--- |
| Production Baseline | `main` / `origin/main` / `v4.4.2` | `a07777d79de0237aa612c121e30f8ec1362fe118` | FROZEN / LIVE |
| Wave 5 Independent Re-Audit | `v5/wave5-independent-reaudit` | `82145a00fb90a11b0516b85cdf201042d6c7f01a` | FROZEN |
| Wave 5B.1 Data Integrity | `v5/wave5b1-data-integrity` | `5d639e150cc3eb5406b079efb0a4cbfffedd94fb` | FROZEN (Cond. Accepted) |
| **Wave 5B.3 Academic/Parser/PWA** | **`v5/wave5b3-academic-parser-pwa`** | *(HEAD after docs commit)* | **OWNER GATE — WAVE 5B.3** |
| Isolated Toolchain Candidate | `v5/toolchain-upgrade-candidate` | `cff096ac6915c18e6c29803548697cd9d254e390` | ISOLATED |

## Global Tally (`64` findings)
- **`VERIFIED_FIXED_LOCAL`:** **`40/64`** (`+5` in Wave 5B.3)
- **`FIXED_LOCAL_AWAITING_REVERIFICATION`:** **`1/64`** (`V5-017` — `31940e3`)
- **`PARTIALLY_FIXED` / `OPEN`:** **`23/64`** (`P0: 0 | P1: 5 | P2: 11 | P3: 7` excluding `V5-017`)
- **Automated Tests:** **`366/366 PASS`** (`294` frontend + `72` backend)
- **Deferred Owner Issue:** **Wave 5C / Notion `U59`** (cross-faculty exams/credits diagnostics)

## Wave 5B.2 — Backend, D1, Cron & Device Integrity (2026-12-09)

- **Status:** COMPLETED LOCALLY — STOPPED AT OWNER GATE
- **Branch:** `v5/wave5b2-backend-d1-cron`
- **Tests:** **382/382 PASS** (`294` frontend + `88` backend); `vite build` `401.63 kB` raw / `117.30 kB` gzip.
- **Canonical Findings (`64` Total):** `VERIFIED_FIXED_LOCAL: 47` | `FIXED_LOCAL_AWAITING_REVERIFICATION: 1 (V5-030)` | `PARTIALLY_FIXED: 10` | `OPEN: 6` | `REOPENED: 0` (`P0: 0 | P1: 2 | P2: 10 | P3: 5`).
- **Contingency Hotfix:** `hotfix/v4.4.3-academic-2027` @ `480868380ad73c6dad6383765b060ac95e6e787a` (verified locally, NOT published).
- **Production:** FROZEN at `v4.4.2` / `SW39` / `a07777d79de0237aa612c121e30f8ec1362fe118`.
