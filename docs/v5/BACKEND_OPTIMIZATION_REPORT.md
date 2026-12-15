# UNI SCHEDULE v5.0.0 — BACKEND OPTIMIZATION REPORT (`BACKEND_OPTIMIZATION_REPORT.md`)

- **Date:** `2026-12-08`
- **Branch:** `v5/wave2-backend-d1-cron`

## 1. Bottlenecks Identified via Profiling & Resolved
1. **Unthrottled `user_devices.last_seen_at` writes on every authenticated `GET` (`V5-032`):**
   - *Before:* `2` D1 writes per authenticated `GET` (`rate_limit_buckets` + `user_devices`).
   - *After (`c421bb4`):* In-isolate 15-minute throttle cache (`lastSeenWriteCache`, bounded 512 entries) + SQL guard `WHERE id = ? AND (last_seen_at IS NULL OR last_seen_at < ?)`. Cuts authenticated `GET` D1 writes by **50% (`200 -> 100` per 100 GETs)**.
2. **N+1 profile freshness reads & unbatched success updates in `runNotificationCron` (`V5-026`):**
   - *Before:* `1` `SELECT` per subscriber + `1` `UPDATE` per push (`1,061` reads + `1,000` individual updates at 1,000 subs).
   - *After (`7b99159`, `c1329f3`):* Batched `SELECT user_id, source_mode, revision FROM student_profiles WHERE user_id IN (SELECT value FROM json_each(?))` (`1` read per 25-sub batch) + `db.batch()` flush of `last_success_at` updates -> **`-90.5%` D1 reads (`1,061 -> 101`)**.
3. **Repeated VAPID JWK imports & ES256 JWT signing (`V5-026`):**
   - *Before:* Re-imported VAPID P-256 JWK and signed a fresh ES256 JWT on every single push.
   - *After (`7b99159`):* Cached imported `CryptoKey` + per-origin JWT (reused up to 5 min before 12h expiry).
4. **Unbounded single-tick subrequest fanout & pre-send dedup loss (`V5-026`):**
   - *After (`7b99159`):* Enforces `MAX_PUSH_SUBREQUESTS_PER_TICK` (default `900`, configurable to `40` on Free tier) **before** committing `dedup_key` in `notification_logs`, deferring overflow safely to the next 5-min Cron tick.
5. **Catalog caching & abuse caps (`V5-030`):**
   - Added `Cache-Control: public, max-age=300` on `/api/universities/lnu/groups`, O(1) `group_name_norm` lookup, and `MAX_ACTIVE_DEVICES_PER_USER = 10` on `POST /api/devices/link`.
6. **Sync correctness & observability (`V5-031`, `V5-032`):**
   - Clamped future `updatedAt` (+5 min) in `PUT /api/academic/completions`, added atomic `WHERE push_subscriptions.user_id = excluded.user_id` on push upsert, cleared `eligibility_cutoff_at` on `draft` rollback, and replaced silent `catch {}` blocks with sanitized structured `console.error`.
   - *API Compatibility:* 100% backward-compatible with all existing routes and contracts (`MAX_RELEASE_DISPATCH_BATCH = 50` preserved).

## Wave 5B.2 — Cron Queue, Retry Budget & Concurrency Hardening

- **V5-026 (`7fd4ff1`, `ae8fc27`):** Durable `notification_delivery_queue` prevents tail starvation on `*/5 * * * *`; synchronous `tryReserveSubrequest()` accounts for initial + retry fetches with 0 overshoot; max-lateness expiration (`15m`/`20m`/`45m`) prevents hours-late reminders.
- **V5-031 / V5-063 (`92589fe`):** Push ownership conflict returns `409 CONFLICT` via `meta.changes` guard; partial `PUT /api/push/preferences` updates only supplied columns; `handleLinkDevice` uses atomic conditional `INSERT ... SELECT ... WHERE COUNT(*) < 10`.
- **V5-032 / V5-058 / V5-062 (`866ee62`, `c50fefd`):** Bounded `03:05–03:09 Kyiv` academic source freshness probe (`LIMIT 3`, `https:` + `*.lnu.edu.ua` allowlist, `redirect: 'error'`); Academic GET routes return `503 DATABASE_UNAVAILABLE` on real D1 failures.
