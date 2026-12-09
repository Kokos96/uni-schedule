# UNI SCHEDULE v5.0.0 — WAVE 5B.2 FINAL-CHECKPOINT EVIDENCE VERIFICATION

- **Verified Exact SHA:** `320382c825470c44af976360f5780829e8311d20` (`v5/wave5b2-backend-d1-cron`)
- **Date:** 2026-12-10
- **Toolchain:** Node `v22.23.5`, npm `10.9.9`, local `tsx v4.23.15`

## Exact Command & Exit Code Evidence

| Check | Exit Code | Actual Result |
|---|---:|---|
| `npm run typecheck` | `0` | PASS (0 errors) |
| `npm run typecheck:api` | `0` | PASS (0 errors) |
| `npm run lint:static` | `0` | PASS (`147` files, `0` violations) |
| Frontend Unit Suite (`tests/unit/*.test.ts{,x}`) | `0` | **294/294 PASS** (52 suites) |
| Backend Unit/SQLite Suite (`workers/api/tests/*.test.ts`) | `0` | **88/88 PASS** (28 suites) |
| `npm run build` | `0` | PASS (`index-CaqBWEDY.js`: `401.63 kB` raw / `117.30 kB` gzip) |
| `git diff --check` | `0` | PASS (clean) |

## Post-Review Commits (`c50fefd`, `8d4d72a`) Verification
- Independent reviewer `111c2b1e` directly audited `c50fefd` (`0013` SQL/TS byte-for-byte parity + `LIMIT 2` ambiguity guard in `universities.ts`) and elevated **`V5-030`** to **`VERIFIED_FIXED_LOCAL`**.
- **`V5-017`** confirmed **`VERIFIED_FIXED_LOCAL`** (disjoint gap-guard verified on real SQLite 3).
