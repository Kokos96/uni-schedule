# UNI SCHEDULE v5.0.0 — OFFICIAL FREE TIER INFRASTRUCTURE LIMITS (`INFRASTRUCTURE_LIMITS.md`)

- **Verification Date:** `2026-12-15`
- **Target Infrastructure Cost:** `$0/month`
- **Status:** Read-only official documentation verification (NO billing, plan, or remote infrastructure changes made).

---

## 1. Cloudflare Workers — Free Plan

- **Official Sources:**
  - Limits: https://developers.cloudflare.com/workers/platform/limits/
  - Subrequest Limit Update (2026-02-11): https://developers.cloudflare.com/changelog/post/2026-02-11-subrequests-limit/
  - Pricing: https://developers.cloudflare.com/workers/platform/pricing/

| Resource | Free Tier Limit | Classification | Exceed Behavior / Notes |
|---|---|---|---|
| **Requests per day** | **100,000 requests/day** | Hard daily quota (resets 00:00 UTC) | Requests fail (`1027` / quota error) until UTC midnight reset. Includes Cron invocations. |
| **CPU time per invocation** | **10 ms** active CPU | Hard runtime limit | Wall-clock I/O wait does NOT count; active JS/crypto/JSON parsing does. **NOT MEASURED locally.** |
| **External subrequests** | **50 / invocation** | Hard runtime limit | Outbound `fetch()` to third-party origins (LNU server, FCM/APNs/Web Push). App enforces `MAX_PUSH_SUBREQUESTS_PER_TICK=40`. |
| **Cloudflare service subrequests** | **1,000 / invocation** | Hard runtime limit | Separate pool from external `fetch()` (updated 2026-02-11). |
| **Memory per isolate** | **128 MB** | Hard runtime limit | Isolate recycled on OOM. App caches are strictly bounded (`128` public entries, `4096` rate-limit keys, `512` `last_seen` keys). |
| **Simultaneous outgoing connections** | **6 / invocation** | Operational limit | Limits parallel outbound fetches per Worker invocation. |
| **Cron Triggers** | **Up to 5 / account** | Operational limit | Uni Schedule uses 1 Cron (`*/5 * * * *` = 288 invocations/day). Staging Cron is disabled (`crons = []`). |
| **Cache API (`caches.default`)** | No-op on `*.workers.dev` | Operational restriction | Requires a custom domain on a Cloudflare zone; mitigated on `*.workers.dev` via bounded in-isolate public GET cache. |

---

## 2. Cloudflare D1 — Free Plan

- **Official Sources:**
  - Limits: https://developers.cloudflare.com/d1/platform/limits/
  - Pricing: https://developers.cloudflare.com/d1/platform/pricing/

| Resource | Free Tier Limit | Classification | Exceed Behavior / Notes |
|---|---|---|---|
| **Rows read per day** | **5,000,000 rows/day** | Hard daily quota (resets 00:00 UTC) | Counts every row **scanned** (including full scans), not only returned rows. Queries fail until UTC reset; data is NOT deleted. |
| **Rows written per day** | **100,000 rows/day** | Hard daily quota (resets 00:00 UTC) | Counts rows inserted/updated/deleted (and index maintenance overhead). **Historically the #1 D1 risk before hybrid rate limiting.** |
| **Queries per Worker invocation** | **50 queries / invocation** | Hard runtime limit | Mitigated via `db.batch()` and in-isolate public cache. |
| **Maximum database size** | **500 MB / database** | Hard storage limit | Current local D1 with 3,657 academic events + 1,752 groups = **2.92 MB** (`0.58%` of 500 MB). |
| **Total account storage** | **5 GB / account** | Hard storage limit | Shared across up to 10 databases per account. |
| **Databases per account** | **10 databases** | Operational limit | Production + Staging = 2 databases. |
| **Time Travel (PITR)** | **7 days** | Operational limit | Point-in-time recovery window on Free plan. |
| **Max SQL statement / row size** | **100 KB SQL / 2 MB row** | Hard runtime limit | Batch chunk sizes kept well under limits. |

---

## 3. Vercel — Hobby Plan (`$0/month`)

- **Official Sources:**
  - Hobby Plan: https://vercel.com/docs/plans/hobby
  - Limits & Fair Use: https://vercel.com/docs/limits/overview
  - Pricing: https://vercel.com/pricing

| Resource | Hobby Limit | Classification | Exceed Behavior / Notes |
|---|---|---|---|
| **Commercial use** | **NOT ALLOWED** | **Legal / Terms restriction** | Strictly personal, non-commercial, hobby, or open-source educational use. Monetization or commercial operation requires Vercel Pro (`$20/mo`). |
| **Fast Data Transfer (Bandwidth)** | **100 GB / month** | Hard monthly quota | No on-demand overages on Hobby; site/features paused until next 30-day cycle or upgrade. |
| **Edge / CDN Requests** | **1,000,000 requests / month** | Hard monthly quota | **Primary governing core-app ceiling** for static SPA + SW checks at high DAU! |
| **Function Invocations** | **1,000,000 / month** | Hard monthly quota | Uni Schedule frontend is a pure static Vite SPA (`0` Vercel Serverless Functions used). |
| **Deployments per day** | **100 / day** | Rate limit | Rolling 24h cap. |
| **Build machine & timeout** | **2 vCPU, 8 GB RAM, 45 min max, 1 concurrent** | Operational limit | Current Vite build takes ~3s locally. |
| **Non-production retention** | **30 days** | Operational limit | Preserves 10 most recent production/aliased deployments. |

---

## 4. External University Data Sources (`dekanat.lnu.edu.ua` & Faculty Sites)

- **Status:** Third-party university infrastructure (NOT controlled by Uni Schedule).
- **Operational Restrictions:**
  - Zero direct load testing allowed against university servers.
  - Protected by 6-hour D1 schedule cache (`SCHEDULE_CACHE_TTL_SECONDS = 21600`), 24-hour groups directory cache (`GROUPS_CACHE_TTL_SECONDS = 86400`), `AbortSignal.timeout`, and bounded Cron freshness probe (`LIMIT 3` per day at `03:05–03:09 Kyiv`).
  - Academic `.doc`/`.pdf` parsing is **100% offline operator-only** — zero per-user upstream fetches.
