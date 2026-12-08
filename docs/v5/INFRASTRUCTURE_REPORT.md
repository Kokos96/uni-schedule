# UNI SCHEDULE v5.0.0 — INFRASTRUCTURE RESOURCE & COST ANALYSIS (`INFRASTRUCTURE_REPORT.md`)

- **Date:** `2026-12-08`
- **Important Distinction:** Clearly separates **Actual Observed**, **Local Simulation**, **Estimated Future Usage**, **Official Provider Quota**, and **Unknown/Unverified**. Zero paid resources were created or modified.

## 1. Official Provider Quotas (Free vs Paid Reference)
- **Cloudflare Workers Free:** `100,000` requests/day, `10 ms` CPU/invocation, **`50` subrequests/invocation** (includes `fetch()` calls).
- **Cloudflare Workers Paid (\$5/mo):** `10,000,000` requests/mo included, up to `30s` CPU/invocation, **`1,000` subrequests/invocation**.
- **Cloudflare D1 Free:** `5,000,000` rows read/day, `100,000` rows written/day, `500 MB` storage/DB.
- **Cloudflare D1 Paid (with Workers Paid):** `25,000,000,000` rows read/mo, `50,000,000` rows written/mo, `5 GB` included storage.
- **Vercel Hobby (Free):** `100 GB` Fast Data Transfer/mo, static CDN asset delivery.

## 2. Actual Observed vs Simulated & Estimated Usage

| Resource | Actual Observed (Live) | Local Simulation (Wave 2) | Estimated @ 500 Active Users/Day | Estimated @ 2,500 Active Users/Day |
|---|---|---|---|---|
| **D1 Storage** | Prod `7.45 MB`, Staging `0.99 MB` | Bounded via daily TTL (`V5-028`) | `< 15 MB` (pruned) | `< 45 MB` (pruned) |
| **Worker Requests/day** | *Unverified (not queried)* | `288` Cron ticks/day (`*/5`) | `~8,000–15,000/day` (well inside Free `100k`) | `~40,000–75,000/day` (approaching Free `100k`) |
| **D1 Writes/day (Auth GETs)** | *Unverified* | `-50%` (`1` write/GET vs `2`) | `~10,000/day` (10% of Free `100k`) | `~50,000/day` (50% of Free `100k`) |
| **Cron Subrequests/burst** | *Unverified* | Capped by `MAX_PUSH_SUBREQUESTS_PER_TICK` | `500` pushes -> needs `13` ticks on Free (`40/tick`) or `1` tick on Paid (`900/tick`) | Needs **Workers Paid** or **Cloudflare Queues** above ~`1,000` simultaneous push subscribers |
| **Vercel Bandwidth** | *Unverified* | `~250 kB` cold load (gz), `~0 kB` SW cache hit | `< 3 GB/mo` | `< 15 GB/mo` |

## 3. Scaling Bottleneck Thresholds
1. **First Free-Tier Bottleneck (`~40–50` simultaneous morning push subscribers):** Cloudflare Workers Free caps subrequests at `50/invocation`. Wave 2's `MAX_PUSH_SUBREQUESTS_PER_TICK=40` prevents silent push loss by spreading delivery across consecutive 5-minute ticks; above ~`150–200` simultaneous push subscribers, upgrading to **Workers Paid (\$5/mo, `1,000` subrequests/tick)** or **Cloudflare Queues** is recommended.
2. **Second Free-Tier Bottleneck (`~2,500+` daily active users):** D1 Free `100,000` rows written/day (dominated by `rate_limit_buckets` + `notification_logs` writes). Wave 2's 15-min `last_seen_at` throttle doubled headroom.
