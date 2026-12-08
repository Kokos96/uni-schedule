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
