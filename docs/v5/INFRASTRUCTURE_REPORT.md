# Uni Schedule v5.0.0 — Infrastructure Report (Updated Post-Wave 4)

- **Updated:** 2026-12-08
- **Production Status:** **100% UNCHANGED** (`v4.4.2`, `a07777d79de0237aa612c121e30f8ec1362fe118`, SW39, `https://uni-schedule-opal.vercel.app`).
- **Local Development & Verification Branch:** `v5/wave4-perf-cleanup-qa` (no push, no Vercel deploy, no Cloudflare Worker/D1 mutation).
- **Security Headers (`vercel.json`):** Hardened CSP with hash-pinned `script-src` (`0` `'unsafe-inline'`), HSTS preload, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`.
- **Cleanup Inventory:** Read-only inventory documented in [`CLEANUP_INVENTORY.md`](./CLEANUP_INVENTORY.md) and [`OWNER_CLEANUP_APPROVAL_LIST.md`](./OWNER_CLEANUP_APPROVAL_LIST.md).

## Wave 5B.4 — Corrected Official Cloudflare Workers Quotas (2026-02-11 Update)

- **Official Sources Verified:** `developers.cloudflare.com/workers/platform/limits/` & `2026-02-11-subrequests-limit` changelog.
- **Official Platform Quotas (Distinguished from Application-Configured Caps):**
  - **Workers Free Plan:** **50 external subrequests** per invocation + separate **1,000 subrequests to Cloudflare services** per invocation; 10 ms CPU limit.
  - **Workers Paid Plan ($5/mo):** **10,000 subrequests per invocation** by default (configurable up to 10,000,000 via `[limits] subrequests = ...` in `wrangler.toml`); 30s HTTP / 300s Cron CPU limit.
- **Application-Configured Budget vs Platform Quota:**
  - `MAX_PUSH_SUBREQUESTS_PER_TICK` (`40` Free / `900` default Paid in `scheduler.ts`) is an **application-level safety cap**, NOT the Paid platform ceiling (`10,000` default).
  - Wave 5B.2 benchmark numbers (`360` max simultaneous morning subs on Free `40/tick` for 45m window; `5,000` in 25m on Paid `900/tick`) apply strictly to those application-configured caps and specific expiration windows (`before_lesson` = 15m -> 3 ticks, `exam_1h` = 20m -> 4 ticks, `morning` = 45m -> 9 ticks).
  - **Honest Caveat:** Local Node 22 + `node:sqlite` + mock HTTP `201` does NOT measure live Cloudflare D1 row-read billing, concurrent outgoing connection pooling, or real APNs/FCM device delivery.
