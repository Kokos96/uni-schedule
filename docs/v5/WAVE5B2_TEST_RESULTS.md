# UNI SCHEDULE v5.0.0 — WAVE 5B.2 TEST RESULTS

- **Date:** 2026-12-09
- **Toolchain:** Node `v22.23.5` (`/home/kostia/.nvm/versions/node/v22.23.5/bin/node`), npm `10.9.9`, locally cached `tsx v4.23.15` (`/home/kostia/.npm/_npx/fd45a72a545557e9/node_modules/.bin/tsx` — zero unpinned network `npx` downloads).

## Full Regression Matrix Results

| Check | Command / Runner | Result | Metrics / Notes |
|---|---|---|---|
| Frontend Typecheck | `npm run typecheck` (`tsc --noEmit`) | **PASS** (exit 0) | 0 errors |
| Backend Typecheck | `npm run typecheck:api` (`tsc --noEmit`) | **PASS** (exit 0) | 0 errors |
| Static Quality Gate | `npm run lint:static` | **PASS** (exit 0) | 147 production source files, 0 violations |
| Frontend Unit Suite | `tsx --test tests/unit/*.test.ts tests/unit/*.test.tsx` | **PASS** (exit 0) | **294/294 PASS** (52 suites) |
| Backend Unit & SQLite Suite | `tsx --test workers/api/tests/*.test.ts` | **PASS** (exit 0) | **88/88 PASS** (28 suites; +16 new real SQLite 3 tests) |
| **Combined Automated Total** | Frontend + Backend | **PASS** | **382/382 PASS** (up from 366/366 baseline) |
| Production Build | `npm run build` (`vite build`) | **PASS** (exit 0) | `index-CaqBWEDY.js`: **401.63 kB** raw / **117.30 kB** gzip |
| Git Whitespace/Conflict Check | `git diff --check` | **PASS** (exit 0) | Clean |
| Isolated Hotfix `hotfix/v4.4.3-academic-2027` | `tsc --noEmit` + academic/winter tests | **PASS** (exit 0) | SHA `480868380ad73c6dad6383765b060ac95e6e787a` |

## New Wave 5B.2 Real SQLite 3 Behavioral Suites

1. `workers/api/tests/w5b2V5017RealSqlite.test.ts` (1 test): Full-flow V5-017 cache miss + `mergeScheduleHistory` + cache hit + gap-guard invariant + backfill marker & attendance retention + 502 rejection.
2. `workers/api/tests/w5b2V5025Concurrency.test.ts` (4 tests): Stale `T1 < T2` metadata watermark guard, same-ms convergence, atomic single-batch rollback + `>400` multi-batch idempotency, legacy UUID cleanup on concurrent history backfill.
3. `workers/api/tests/w5b2V5026CronDelivery.test.ts` (3 tests): Real `*/5 * * * *` `08:00 -> 08:05 -> 08:10` Free-40 delivery (0 starvation, 0 duplicates), synchronous retry budget + `429 Retry-After` recovery, 15-min max-lateness expiration + `410 Gone` cleanup.
4. `workers/api/tests/w5b2V5030GroupIndex.test.ts` (2 tests): Populated DB upgrade `0011 -> 0013` with NULL/empty backfill, `EXPLAIN QUERY PLAN` B-tree seek (`idx_university_groups_univ_norm`), `handleGetGroups` writer, ambiguous homoglyph non-merge.
5. `workers/api/tests/w5b2V5031AndV5063Concurrency.test.ts` (3 tests): Push endpoint conflict race (`409 CONFLICT`), concurrent partial `PUT /api/push/preferences` preservation, atomic `MAX_ACTIVE_DEVICES_PER_USER = 10` under concurrent burst + revoked-device subscription filtering.
6. `workers/api/tests/w5b2AcademicMonitorAndErrors.test.ts` (3 tests): `503 DATABASE_UNAVAILABLE` on D1 outages without diagnostic leakage, `https:` + `*.lnu.edu.ua` allowlist + `redirect: 'error'`, Cron `03:05–03:09 Kyiv` wiring.

## Explicitly NOT TESTED (Remaining Gates)
- Live Cloudflare Staging (`uni-schedule-staging-db` / remote Workers)
- Physical iPhone PWA QA (iOS Safari / Standalone / Safe Migration)
- Production Load Test (prohibited)
