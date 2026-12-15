# UNI SCHEDULE v5.0.0 — WAVE 2 VERIFICATION & TEST RESULTS

- **Date:** `2026-12-08`
- **Branch:** `v5/wave2-backend-d1-cron` (`c1329f3`)
- **Toolchain:** Node `v22.23.5` / npm `10.9.9` (WSL Ubuntu) + built-in `node:sqlite` (Real SQLite 3) + Chromium Playwright

## 1. Automated Verification Matrix (`npm run check:all` — Exit Code `0`)

| Gate | Wave 1B Baseline | Wave 2 Result | Delta |
|---|---|---|---|
| Frontend `typecheck` | PASS | **PASS** | `0` errors |
| Backend `typecheck:api` | PASS | **PASS** | `0` errors |
| `lint:static` | PASS (`137` files, `0` violations) | **PASS (`137` files, `0` violations)** | Converted `IN (...)` to `json_each(?)` |
| Frontend `test:unit` | `228/228 PASS` | **228/228 PASS** (`0` fail) | Preserved 100% |
| Backend `test:api` | `60/60 PASS` | **69/69 PASS** (`0` fail) | **`+9` new real-SQLite & Wave 2 tests** |
| Production `vite build` | `532.28 kB` (`159.04 kB` gz) | **`532.28 kB` (`159.04 kB` gz)** (`8.42s`) | `0` frontend bundle bloat |
| `git diff --check` | PASS | **PASS** | Clean |

## 2. New Wave 2 & Follow-Up Test Suites (`+9` Backend Tests)
- `workers/api/tests/w2FollowupRealD1.test.ts` (`1/1 PASS`, Real SQLite 3): identical-ms LWW convergence, stale refresh no-op, stale row resurrection guard, valid empty snapshot, legacy random-UUID sweep, `420`-lesson chunked write, single-batch transaction rollback.
- `workers/api/tests/w2D1IndexesAndCap.test.ts` (`2/2 PASS`, Real SQLite 3): `EXPLAIN QUERY PLAN` index seek verification for migration `0012` + 10-device cap rejecting 11th link (`400 DEVICE_LIMIT_EXCEEDED`).
- `workers/api/tests/w2CronAndRetention.test.ts` (`3/3 PASS`, Real SQLite 3): VAPID key/JWT cache reuse per origin, `MAX_PUSH_SUBREQUESTS_PER_TICK=10` multi-tick deferral with `0` lost pushes, `pruneOperationalTables` preserving `history_backfill:%`.
- `workers/api/tests/w2SyncThrottleLogging.test.ts` (`3/3 PASS`, Real SQLite 3): future `updatedAt` clock-skew clamp, 15-min `last_seen_at` throttle (`0` writes on 10 repeated GETs), sanitized structured `console.error` on 500.

## 3. Isolated PWA Update & Rollback Lifecycle E2E (`V5-039`, Synthetic SW Revisions — `SW39` Untouched)
Executed in headless Chromium (`1366x900`) with exact `vercel.json` CSP headers and synthetic in-memory SW revisions (`v_sim_1 -> v_sim_2 -> v_sim_rollback_1`):
- `firstInstallActive`: **`true`**
- `multiTabLoaded`: **`true`**
- `waitingWorkerDetected`: **`true`**
- `updateBannerExplicitClick` (`[data-testid="update-banner-apply-btn"]`): **`true`**
- `noReloadLoops` (`navigation.length === 1` after 1.5s): **`true`**
- `lazyChunksAfterForwardUpdate`: **`["Статистика", "Довідник", "Опції", "Розклад"]`** (`4/4`)
- `offlineLaunch200`: **`true`**
- `rollbackWaitingDetected`: **`true`**
- `localStoragePreservedAfterRollback`: **`true`**
- `pageErrorsCount`: **`0`**

## 4. Explicitly NOT TESTED Locally (Deferred to Staging / Gate G5)
- Live Cloudflare Workers edge CPU/memory telemetry and real Cloudflare D1 network latency (**NOT TESTED** — local simulation uses `node:sqlite`).
- Real iOS Safari / Standalone PWA physical update acceptance (**NOT TESTED** — requires Gate G5 physical device).
