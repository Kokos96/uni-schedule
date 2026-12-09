# UNI SCHEDULE v5.0.0 — STAGING LOAD TEST PLAN

- **Status:** PREPARED — **NOT EXECUTED** (Staging deployment and live load testing not yet authorized).
- **Target Environment:** Cloudflare Worker `uni-schedule-staging` + D1 `uni-schedule-staging-db` (`be373ae1-65ad-4243-96bf-5a7d9cf07aa2`).
- **Strictly Prohibited:** Running load tests against production `uni-schedule-api` / `uni-schedule-db` (`6f4410a0-5082-452a-9a5b-9e58b9cbfe3e`) or sending real APNs/FCM pushes to real student devices.

## Verified Cloudflare Quotas & Plan Parameters
- **Workers Free Plan:** 50 subrequests/invocation, 10 ms CPU/invocation, 100k req/day. Safe `MAX_PUSH_SUBREQUESTS_PER_TICK = 40`.
- **Workers Paid Plan ($5/mo):** 1,000 subrequests/invocation, 30s HTTP / 300s Cron CPU. Safe `MAX_PUSH_SUBREQUESTS_PER_TICK = 900`.
- **D1:** Single-primary SQLite; measure real Cloudflare `meta.rows_read`, `meta.rows_written`, and `meta.duration` (NOT local SQLite statement counts).

## Staging Acceptance Scenarios (Post-Authorization)
1. Apply migrations `0012` + `0013` to `uni-schedule-staging-db` (`wrangler d1 migrations apply uni-schedule-staging-db --remote --env staging`).
2. Seed synthetic test users (`100`, `500`, `1000` mock push endpoints routed to a staging sink Worker returning HTTP `201` / `429` / `410`).
3. Trigger staging Cron ticks on 5-minute intervals and verify D1 `rows_read`/`rows_written`, Worker CPU time, subrequest count, and queue drain latency.
4. Verify concurrent `GET /api/schedule` refresh storms (10 simultaneous requests) leave exact 1x `schedule_entries` and monotonic `last_synced_at`.
