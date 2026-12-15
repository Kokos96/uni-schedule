# UNI SCHEDULE v5.0.0 — CRON DELIVERY INTEGRITY REPORT (`V5-026`)

- **Production Cron Schedule:** `*/5 * * * *` (`workers/api/wrangler.toml:13`)
- **Implementation:** `workers/api/migrations/0013_wave5b2_group_norm_and_cron_queue.sql`, `workers/api/src/push/scheduler.ts`, `workers/api/src/push/webPush.ts`
- **Raw Benchmark JSON:** `docs/v5/benchmarks/wave5b2-cron-multitick-benchmark.json`

## 1. Architecture Decision

Selected **D1-backed durable time-bounded pending delivery queue (`notification_delivery_queue`)** over pure stateless `isTimeInCronWindow` scanning:
- **Phase 0 (Expiration):** Marks pending rows with `expires_at <= now` as `'expired'` so overdue reminders are never delivered hours late.
- **Phase 1 (Durable Enqueue):** Evaluates all eligible subscribers in the current `*/5` window and inserts into `notification_delivery_queue` (`UNIQUE(dedup_key)`, skipping already-`'sent'` keys in `notification_logs`). Deferred subscribers NEVER lose eligibility on subsequent ticks (`08:05`, `08:10`, ...).
- **Phase 2 (Fair Budgeted Drain):** Drains `status = 'pending' AND next_retry_at <= now AND expires_at > now` ordered by `scheduled_at ASC, attempt_count ASC, created_at ASC`.
- **Synchronous Retry-Aware Subrequest Budget:** Every external `fetch()` (initial AND retry attempts) calls `tryReserveSubrequest()` synchronously before awaiting I/O. Zero budget overshoot under `Promise.allSettled` concurrency.
- **Retry-Safe Deduplication:** `429` (respecting `Retry-After`), `5xx`, and transient network errors increment `attempt_count` (max 3) and reschedule `next_retry_at` within `expires_at` — they do NOT permanently lock out `UNIQUE(dedup_key)`. `404`/`410` deletes the dead `push_subscriptions` row (cascading pending queue entries).

## 2. Delivery Contract & Guarantees

- **Max Acceptable Lateness:** `before_lesson` / `before_end` = **15 min**; `exam_1h` / `consultation` = **20 min**; `morning` / `evening` / `friday` / `exam_24h` / `credit_eve` / `academic_change` = **45 min**.
- **Guarantee:** **At-least-once best-effort within the max-lateness window** (NOT exactly-once: a Worker crash between provider HTTP `201` and the D1 `UPDATE` can cause a duplicate on the next tick).

## 3. Realistic `*/5 * * * *` Multi-Tick Benchmark Results (`08:00 -> 08:45`, 10 ticks)

> **Caveat:** Executed locally on Node `v22.23.5` + in-memory `node:sqlite` (SQLite 3) with mocked HTTP `201` push responses. Mock provider acceptance does NOT prove real APNs/FCM delivery, and SQL statement counts do NOT equal Cloudflare D1 billable row reads/writes.

### Cloudflare Workers Free Plan (`MAX_PUSH_SUBREQUESTS_PER_TICK = 40`, 50 total subrequests/invocation)
| Subscribers | Sent | Expired | Completion | Max Lag | Ticks | External Fetches | Local Processing |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10 | 10 | 0 | **100%** | 0 min | 2 | 10 | 78 ms |
| 40 | 40 | 0 | **100%** | 0 min | 2 | 40 | 65 ms |
| 41 | 41 | 0 | **100%** | 5 min | 3 | 41 | 67 ms |
| 50 | 50 | 0 | **100%** | 5 min | 3 | 50 | 77 ms |
| 100 | 100 | 0 | **100%** | 10 min | 4 | 100 | 153 ms |
| 500 | 360 | 140 | **72.0%** | 40 min | 10 | 360 | 1078 ms |
| 1000 | 360 | 640 | **36.0%** | 40 min | 10 | 360 | 1680 ms |
| 2500 | 360 | 2140 | **14.4%** | 40 min | 10 | 360 | 4165 ms |
| 5000 | 360 | 4640 | **7.2%** | 40 min | 10 | 360 | 7660 ms |

### Cloudflare Workers Paid Plan (`$5/mo`, `MAX_PUSH_SUBREQUESTS_PER_TICK = 900`, 1,000 subrequests/invocation)
| Subscribers | Sent | Expired | Completion | Max Lag | Ticks | External Fetches | Local Processing |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10..500 | 100% | 0 | **100%** | 0 min | 2 | 10..500 | 28..570 ms |
| 1000 | 1000 | 0 | **100%** | 5 min | 3 | 1000 | 1072 ms |
| 2500 | 2500 | 0 | **100%** | 10 min | 4 | 2500 | 3121 ms |
| 5000 | 5000 | 0 | **100%** | 25 min | 7 | 5000 | 8603 ms |

## 4. Honest Supported Workload Assessment (Capacity Blocker Disclosure)

- **Free Plan (`40/tick`):** Hard mathematical ceiling is **120 simultaneous subscribers** for `before_lesson` (15m = 3 ticks) and **360 simultaneous subscribers** for `morning` (45m = 9 ticks). Beyond this, excess notifications cleanly expire rather than starving indefinitely or arriving hours late.
- **Paid Plan (`900/tick`, `$5/mo`):** Supports up to **2,700 simultaneous subscribers** for `before_lesson` and **8,100 simultaneous subscribers** for `morning` within SLA.
- **Future Scaling (`>8,100` simultaneous peak):** Requires **Cloudflare Queues** fan-out workers.

## Wave 5B.4 — Corrected Official Cloudflare Workers Quotas (2026-02-11 Update)

- **Official Sources Verified:** `developers.cloudflare.com/workers/platform/limits/` & `2026-02-11-subrequests-limit` changelog.
- **Official Platform Quotas (Distinguished from Application-Configured Caps):**
  - **Workers Free Plan:** **50 external subrequests** per invocation + separate **1,000 subrequests to Cloudflare services** per invocation; 10 ms CPU limit.
  - **Workers Paid Plan ($5/mo):** **10,000 subrequests per invocation** by default (configurable up to 10,000,000 via `[limits] subrequests = ...` in `wrangler.toml`); 30s HTTP / 300s Cron CPU limit.
- **Application-Configured Budget vs Platform Quota:**
  - `MAX_PUSH_SUBREQUESTS_PER_TICK` (`40` Free / `900` default Paid in `scheduler.ts`) is an **application-level safety cap**, NOT the Paid platform ceiling (`10,000` default).
  - Wave 5B.2 benchmark numbers (`360` max simultaneous morning subs on Free `40/tick` for 45m window; `5,000` in 25m on Paid `900/tick`) apply strictly to those application-configured caps and specific expiration windows (`before_lesson` = 15m -> 3 ticks, `exam_1h` = 20m -> 4 ticks, `morning` = 45m -> 9 ticks).
  - **Honest Caveat:** Local Node 22 + `node:sqlite` + mock HTTP `201` does NOT measure live Cloudflare D1 row-read billing, concurrent outgoing connection pooling, or real APNs/FCM device delivery.
