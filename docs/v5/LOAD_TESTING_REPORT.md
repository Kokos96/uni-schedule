# UNI SCHEDULE v5.0.0 — LOCAL LOAD TESTING & PUSH CAPACITY REPORT (`LOAD_TESTING_REPORT.md`)

- **Date:** `2026-12-15`
- **Branch:** `v5/free-tier-capacity-optimization`
- **Runtime Implementation SHA:** `0e078fc` (post-review fix on top of `df99213f420bec87c0cfd4b34d78d10a4ff3bcd3`)
- **Reproducible Harness:** [`workers/api/scripts/free-tier-benchmark.ts`](../../workers/api/scripts/free-tier-benchmark.ts)
- **Raw Machine-Readable Artifacts:**
  - BEFORE (`3cc5bee`): [`docs/v5/benchmarks/free-tier-before.json`](./benchmarks/free-tier-before.json)
  - AFTER (`df99213`): [`docs/v5/benchmarks/free-tier-after.json`](./benchmarks/free-tier-after.json)

> **Hardware & Methodology Disclaimer:** Executed locally in WSL2 Ubuntu (`Node v22.23.5`, `node:sqlite` in-memory SQLite 3 D1 adapter, mocked Web Push HTTP `201`). **Cloudflare Worker V8 CPU time (10 ms Free limit) is NOT MEASURED locally** and must NOT be equated with local wall-clock latency. Local throughput (`req/s`) is NOT live Cloudflare edge capacity. In the post-review AFTER run (`0e078fc`), `globalThis.fetch` is hard-blocked (`BLOCKED_OUTBOUND_FETCH_IN_BENCHMARK`) so zero requests can reach production, staging, or university servers (note: the initial pre-review BEFORE/AFTER runs did hit LNU `/groups` once because `lnu:__directory__` was unseeded — caught by independent reviewer `eacc3640` and fixed in `0e078fc`).

---

## 1. Stepped Local Concurrent Load Tests (BEFORE vs AFTER)

### A. Morning Schedule Stampede (`GET /api/schedule`, shared group `ФЕП-33с`, distinct IPs)

| Concurrency | BEFORE RPS | AFTER RPS | BEFORE P95 (ms) | AFTER P95 (ms) | BEFORE D1 Reads | AFTER D1 Reads | BEFORE D1 Writes | AFTER D1 Writes | Errors / 429 |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **500** | `1,824.7` | **`4,934.8` (+2.7×)** | `272.38` | **`98.23` (−64%)** | `1,000` | **`0` (−100% warm)** | `500` | **`0` (−100%)** | `0 / 0` |

### B. Mass Session View Switch (`GET /api/academic/calendar`, alternating `ФЕП-33с` / `ІНА-35с`, distinct IPs)

| Concurrency | BEFORE RPS | AFTER RPS | BEFORE P95 (ms) | AFTER P95 (ms) | BEFORE D1 Reads | AFTER D1 Reads | BEFORE D1 Writes | AFTER D1 Writes | Errors / 429 |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **500** | `2,682.8` | **`9,370.8` (+3.5×)** | `184.87` | **`49.58` (−73%)** | `2,000` | **`0` (−100% warm)** | `500` | **`0` (−100%)** | `0 / 0` |

### C. Post-Offline Attendance Sync Storm (`POST /api/attendance/sync`, authenticated writes)

| Concurrency | BEFORE RPS | AFTER RPS | BEFORE P95 (ms) | AFTER P95 (ms) | BEFORE D1 Reads | AFTER D1 Reads | BEFORE D1 Writes | AFTER D1 Writes | Errors / 429 |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **100** | `2,871.5` | `2,243.1` | `28.43` | `37.71` | `200` | `200` | `200` | `200` | `0 / 0` |

*Note:* Write routes intentionally retain **100% global D1 rate limiting** (`rate_limit_buckets`) — security is never relaxed for throughput.

---

## 2. D1 `EXPLAIN QUERY PLAN` Verification (All Hot Queries)

Verified on Real SQLite 3 with all 13 migrations (`0001`–`0013`) applied:
- `scheduleEntriesByGroup`: `SEARCH schedule_entries USING INDEX idx_schedule_entries_group_date (group_id=? AND lesson_date>?)` — **INDEXED**
- `academicCalendarByGroup`: `SEARCH academic_events USING INDEX idx_academic_events_faculty_date (university_id=?)` — **INDEXED**
- `groupLookupByNorm`: `SEARCH university_groups USING INDEX idx_university_groups_univ_norm (university_id=? AND group_name_norm=?)` — **INDEXED**
- `attendanceIncremental`: `SEARCH attendance_records USING INDEX idx_attendance_user_server_updated (user_id=? AND server_updated_at>?)` — **INDEXED**
- `cronActivePushSubs`: `SEARCH push_subscriptions USING INDEX idx_push_subs_active_created (fail_count<?)` — **INDEXED** (`USE TEMP B-TREE FOR ORDER BY`)
- `cronPendingQueue`: `SEARCH notification_delivery_queue USING INDEX idx_ndq_expires (status=? AND expires_at>?)` — **INDEXED** (`USE TEMP B-TREE FOR ORDER BY`)
- `rateLimitUpsert`: `SEARCH rate_limit_buckets USING INDEX sqlite_autoindex_rate_limit_buckets_1 (bucket_key=?)` — **PRIMARY KEY**

**Result:** **0 full table scans** across all hot queries; no additional migrations or speculative indexes required.

---

## 3. Free Tier Push Notification Capacity (`MAX_PUSH_SUBREQUESTS_PER_TICK = 40`)

Simulated on realistic `*/5 * * * *` cadence (`08:00 → 08:45` Kyiv = 10 ticks, 45-min morning max lateness window, mocked HTTP `201` push provider):

| Simultaneous Subscribers | Budget / Tick | Provider Accepted (`201`) | Expired by Lateness | Completion | External Fetches | Local Wall (ms) | D1 Reads (10 ticks) | D1 Writes (10 ticks) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **100** | `40` | **100** | `0` | **100.0%** | `100` | `277.4` | `140` | `410` |
| **500** | `40` | **360** | `140` | `72.0%**` | `360` | `1,163.2` | `300` | `1,590` |
| **1,000** | `40` | **360** | `640` | `36.0%` | `360` | `2,296.6` | `500` | `2,090` |
| **2,500** | `40` | **360** | `2,140` | `14.4%` | `360` | `4,765.1` | `1,100` | `3,590` |
| **5,000** | `40` | **360** | `4,640` | `7.2%` | `360` | `8,461.3` | `2,100` | `6,090` |
| **10,000** | `40` | **360** | `9,640` | `3.6%` | `360` | `16,083.3` | `4,100` | `11,090` |

### Push Capacity Conclusions (Separated from Core App DAU)
- **Hard Free Tier Mathematical Ceiling:**
  - **Morning / Evening / Exam-24h (45-min window = 9 ticks × 40):** **360 simultaneous subscribers** (recommended operating cap with 30% reserve: **252 subscribers**).
  - **`before_lesson` / `before_end` (15-min window = 3 ticks × 40):** **120 simultaneous subscribers** (recommended operating cap with 30% reserve: **84 subscribers**).
  - **`exam_1h` (20-min window = 4 ticks × 40):** **160 simultaneous subscribers** (recommended with 30% reserve: **112 subscribers**).
  - **Additional D1 Free `50 queries/invocation` ceiling:** At ~1,000 active subscriptions (`avgReadsPerTick = 50` in 25-row pagination pages), a single Cron tick also hits Cloudflare D1 Free's 50-queries/invocation cap — reinforcing that Free Tier push must remain well below 1,000 active subscribers.
- **Delivery Semantics:** At-least-once best-effort within max-lateness window. Provider HTTP `201` acceptance is NOT guaranteed physical device delivery (APNs/FCM may still drop or delay).
- **Critical Config Fix Applied:** `workers/api/wrangler.toml` previously omitted `MAX_PUSH_SUBREQUESTS_PER_TICK`, defaulting to `900` — which would crash Free Tier Workers at 51+ eligible subscribers (`50` external subrequests/invocation hard cap). Now explicitly pinned to `MAX_PUSH_SUBREQUESTS_PER_TICK = "40"` in `[vars]` and `[env.staging.vars]`.

---

## 4. Quota Exhaustion & Graceful Degradation Verification

| Fault Scenario | BEFORE | AFTER | Verification |
|---|---|---|---|
| **HTTP `429` Write Rate Limit** | `429` + `Retry-After: 60` | `429` + `Retry-After: 60` | PASS (`freeTierOptimization.test.ts` + benchmark) |
| **HTTP `429` Read Rate Limit** | `429` (burned 60 D1 writes) | `429` + `Retry-After` (**0 D1 writes**) | PASS (`freeTierOptimization.test.ts`) |
| **D1 Outage on `/api/health`** | `503 DB_UNAVAILABLE` | `503 DB_UNAVAILABLE` | PASS |
| **D1 Outage on `/api/academic/calendar`** | **`500 INTERNAL_ERROR`** (crashed in D1 rate limit!) | **`503 DATABASE_UNAVAILABLE`** | **FIXED & VERIFIED** |
| **D1 Outage on Write Route (`/api/auth/register`)** | `500 INTERNAL_ERROR` | **`503 DATABASE_UNAVAILABLE`** (fail-closed) | **FIXED & VERIFIED** |
| **D1 Outage on `/api/releases`** | `500 INTERNAL_ERROR` | **`200` graceful built-in catalog fallback** | **IMPROVED & VERIFIED** |
| **Offline Launch & Cache Preservation** | SW + `localStorage` (`v2` scoped academic cache) | Unchanged (verified 13/13 Wave 5C browser tests) | PASS |
