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
