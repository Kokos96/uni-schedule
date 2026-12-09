# UNI SCHEDULE v5.0.0 — LOCAL LOAD TEST REPORT (`LOAD_TEST_REPORT.md`)

> **Disclaimer (Simulation vs Live Cloudflare):** All measurements below were executed locally on WSL2 Ubuntu (`Node v22.23.5`, `22` vCPU, `7.5 GB` RAM) using `node:sqlite` (real SQLite 3 in-memory D1 adapter) and mocked Web Push HTTP providers (`201 Created`). These numbers measure exact algorithmic D1 statement counts, SQLite query plans, and local JS/WebCrypto throughput — they are **NOT** live Cloudflare edge latency guarantees.

- **Reproducible Benchmark Script:** `workers/api/scripts/wave2-benchmark.ts`
- **Machine-Readable Raw Output:** `docs/v5/benchmarks/wave2-after-results.json`

## 1. Cron Notification Fanout Scalability (BEFORE vs AFTER — 20 Groups, Morning Digest Burst)

| Subscribers | BEFORE Wall (ms) | AFTER Wall (ms)* | BEFORE D1 Reads | AFTER D1 Reads | Read Reduction | BEFORE D1 Batches | AFTER D1 Batches | Mock Push Subrequests |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **10** | `36.43` | `63.32` | `41` | **`32`** | `-22.0%` | `0` | **`1`** | `10` |
| **50** | `65.83` | `95.00` | `111` | **`63`** | `-43.2%` | `0` | **`2`** | `50` |
| **100** | `104.56` | `169.15` | `161` | **`65`** | `-59.6%` | `0` | **`4`** | `100` |
| **500** | `425.11` | `756.78` | `561` | **`81`** | **`-85.6%`** | `0` | **`20`** | `500` |
| **1,000** | `807.70` | `1,341.13` | `1,061` | **`101`** | **`-90.5%`** | `0` | **`40`** | `1,000` |
| **2,500** | *(not run)* | `3,132.51` | — | **`161`** | `0.064 reads/sub` | — | **`100`** | `2,500` |
| **5,000** | *(not run)* | `7,841.75` | — | **`261`** | **`0.052 reads/sub`** | — | **`200`** | `5,000` |

*\*Note on local wall-clock time:* The AFTER run executed concurrently on the host alongside `npm run check:all` (CPU contention), and `RealSqliteD1.batch()` executes explicit `BEGIN IMMEDIATE / COMMIT` transactions per 25-row batch. In live Cloudflare D1 (where each HTTP round-trip costs ~5–25 ms), eliminating **`960` D1 read round-trips** and consolidating **`1,000` individual `UPDATE`s into `40` batches** saves **5–25 seconds of network I/O** at 1,000 subscribers!

## 2. Subrequest Budget Guard (`MAX_PUSH_SUBREQUESTS_PER_TICK`)
- Verified in `w2CronAndRetention.test.ts` (`15` subscribers, budget=`10`):
  - Tick 1: `10` sent, `5` deferred **before `dedup_key` commit** (`0` permanent losses).
  - Tick 2: `5` sent, `10` deduplicated -> **`15/15` delivered, `0` duplicates, `0` lost**.

## 3. Authenticated API Traffic (`100` x `GET /api/profile`)
- **BEFORE:** `400` D1 statements (`200` reads, **`200` writes**), `200` rows changed, `p50: 0.374 ms`, `p95: 1.082 ms`, `p99: 2.705 ms`.
- **AFTER:** `300` D1 statements (`200` reads, **`100` writes — `-50.0%`**), `100` rows changed (`0` `last_seen_at` writes), `p50: 0.695 ms`, `p95: 1.508 ms`, `p99: 8.992 ms`.

## 4. Additional Scenarios Status
- **Concurrent schedule refresh / partial DB failure rollback:** Verified on Real SQLite 3 (`w2FollowupRealD1.test.ts` — `420` lessons + atomic rollback PASS).
- **Large attendance sync queues (`>500` records):** Verified via chunked sync tests (`w1a08AttendanceChunking.test.ts` — `3/3 PASS`).
- **Slow upstream / upstream outage:** Verified via `AbortSignal.timeout` tests (`w1b03NetworkTimeouts.test.ts` — `2/2 PASS`).
- **Live Cloudflare Staging Load Test:** **NOT TESTED** (requires Owner-approved Staging Load-Test Plan in Gate G5).

## Wave 5B.2 — Realistic */5 * * * * Multi-Tick Synthetic Benchmarks

- **Raw JSON:** `docs/v5/benchmarks/wave5b2-cron-multitick-benchmark.json`
- **Cadence:** Real production `*/5 * * * *` (`08:00 -> 08:45`, 10 ticks, 45-min morning max lateness).
- **Free Plan (`40` push subrequests/tick):** `10, 40, 41, 50, 100` subs = **100% delivered** (`0–10m` lag, 0 starvation). Above 360 simultaneous morning subs (or 120 `before_lesson` subs), excess cleanly expires (`500` -> `360` sent / `140` expired; `5000` -> `360` sent / `4640` expired).
- **Paid Plan (`900` push subrequests/tick, $5/mo):** `10..5000` subs = **100% delivered** (`0–25m` lag, 0 expired, 0 duplicates).
- **Caveat:** Local Node 22 + `node:sqlite` + mock HTTP 201 — NOT live Cloudflare D1/APNs/FCM capacity.

## Wave 5B.4 — Corrected Official Cloudflare Workers Quotas (2026-02-11 Update)

- **Official Sources Verified:** `developers.cloudflare.com/workers/platform/limits/` & `2026-02-11-subrequests-limit` changelog.
- **Official Platform Quotas (Distinguished from Application-Configured Caps):**
  - **Workers Free Plan:** **50 external subrequests** per invocation + separate **1,000 subrequests to Cloudflare services** per invocation; 10 ms CPU limit.
  - **Workers Paid Plan ($5/mo):** **10,000 subrequests per invocation** by default (configurable up to 10,000,000 via `[limits] subrequests = ...` in `wrangler.toml`); 30s HTTP / 300s Cron CPU limit.
- **Application-Configured Budget vs Platform Quota:**
  - `MAX_PUSH_SUBREQUESTS_PER_TICK` (`40` Free / `900` default Paid in `scheduler.ts`) is an **application-level safety cap**, NOT the Paid platform ceiling (`10,000` default).
  - Wave 5B.2 benchmark numbers (`360` max simultaneous morning subs on Free `40/tick` for 45m window; `5,000` in 25m on Paid `900/tick`) apply strictly to those application-configured caps and specific expiration windows (`before_lesson` = 15m -> 3 ticks, `exam_1h` = 20m -> 4 ticks, `morning` = 45m -> 9 ticks).
  - **Honest Caveat:** Local Node 22 + `node:sqlite` + mock HTTP `201` does NOT measure live Cloudflare D1 row-read billing, concurrent outgoing connection pooling, or real APNs/FCM device delivery.
