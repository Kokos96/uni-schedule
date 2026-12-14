# UNI SCHEDULE v5.0.0 — FREE TIER CAPACITY & OPERATING BUDGET REPORT (`FREE_TIER_CAPACITY_REPORT.md`)

- **Date:** `2026-12-15`
- **Branch:** `v5/free-tier-capacity-optimization`
- **Target Infrastructure Cost:** `$0/month` (Cloudflare Workers Free + Cloudflare D1 Free + Vercel Hobby)
- **Production Status:** `v4.4.2` / `SW39` / `a07777d` — **100% FROZEN / UNCHANGED**
- **Reproducible Calculator:** [`scripts/free-tier-capacity-calculator.mjs`](../../scripts/free-tier-capacity-calculator.mjs)
- **Machine-Readable Model:** [`docs/v5/FREE_TIER_CAPACITY_MODEL.json`](./FREE_TIER_CAPACITY_MODEL.json)
- **Supporting Reports:** [`INFRASTRUCTURE_LIMITS.md`](./INFRASTRUCTURE_LIMITS.md), [`LOAD_TESTING_REPORT.md`](./LOAD_TESTING_REPORT.md), [`FREE_TIER_OPTIMIZATION_BEFORE_AFTER.md`](./FREE_TIER_OPTIMIZATION_BEFORE_AFTER.md)

> **Honest Capacity Disclaimer:** All capacity projections below are **synthetic models** grounded in measured local SQLite D1 statement/row counts (`free-tier-after.json`), actual `dist/` gzip asset sizes, and official Free Tier quotas verified on `2026-12-15`. They are **NOT** guaranteed production SLAs and do **NOT** replace live Cloudflare/Vercel staging telemetry. Cloudflare Worker CPU time (`10 ms` Free limit) is **NOT MEASURED** locally.

---

## 1. Executive Summary — How Many Users Can We Serve for `$0/month`?

| Dimension | Theoretical Max (0% Reserve) | Recommended Operating (30% Reserve) | Conservative Operating (50% Reserve) | First Resource Exhausted |
|---|---:|---:|---:|---|
| **Core App — Typical Student** | **11,111 DAU** (~24,444 MAU) | **7,777 DAU** (~17,109 MAU) | **5,555 DAU** (~12,221 MAU) | **Vercel Hobby Edge Requests** (`1M/mo`) |
| **Core App — Light / Offline-First** | **16,666 – 22,222 DAU** | **11,666 – 15,555 DAU** | **8,333 – 11,111 DAU** | **Vercel Hobby Edge Requests** (`1M/mo`) |
| **Core App — Heavy Student** | **5,555 DAU** (~12,221 MAU) | **3,888 DAU** (~8,553 MAU) | **2,777 DAU** (~6,109 MAU) | **Vercel Hobby Edge Requests** (`1M/mo`) |
| **Core App — Multi-Device (2 dev)** | **6,666 DAU** | **4,666 DAU** | **3,333 DAU** | **Vercel Hobby Edge Requests** (`1M/mo`) |
| **First-Install Burst Day** | **793 installs/day** (sustained 30d) | **555 installs/day** | **396 installs/day** | **Vercel Hobby Edge Requests** (`42 req/install`) |
| **Push Notifications — Morning (`08:00`)** | **360 simultaneous subs** | **252 simultaneous subs** | **180 simultaneous subs** | **Workers Free 50 external subreq/tick (`40` cap)** |
| **Push Notifications — `before_lesson`** | **120 simultaneous subs** | **84 simultaneous subs** | **60 simultaneous subs** | **Workers Free 50 external subreq/tick (`40` cap)** |

**Key Architectural Insight:**
1. **Before our Cycle 1 optimization**, D1 rows written (`100k/day`) would have been exhausted by read-only `GET` rate-limiting writes alongside Worker requests.
2. **After our Cycle 1 optimization** (`df99213`), **Cloudflare Workers Free (`100k req/day`) supports ~18,129 typical DAU**, **D1 Writes support ~31,612 typical DAU**, and **D1 Reads support ~70,000+ typical DAU**!
3. Consequently, **the #1 governing bottleneck for core app DAU is now Vercel Hobby Edge Requests (`1,000,000/month`)**, followed by **Cloudflare Workers Free requests (`100,000/day`)** — while **Push Notifications** have a completely separate, much lower Free Tier ceiling (**120 `before_lesson` / 360 `morning` simultaneous subscribers**) governed by Workers Free's **50 external subrequests/invocation** limit.
4. **Legal / Non-Commercial Restriction:** Vercel Hobby is **strictly non-commercial**. Any monetization requires Vercel Pro (`$20/mo`) regardless of traffic volume.

---

## 2. Phase B — Per-User Resource Consumption Model (15 Scenarios)

Measured against `free-tier-after.json` and `dist/` (`1,414 kB` raw / `~560 kB` gzip full precache; main JS `392.02 kB` raw / `107.91 kB` gzip):

| # | User Scenario | Worker Reqs | D1 Reads (Warm / Cold) | D1 Writes | API Payload (gz) | Vercel Edge Reqs / Transfer (gz) | Ext Subreqs |
|---|---|---:|---:|---:|---:|---:|---:|
| 1 | **First Launch (Install + Onboarding)** | `5–7` | `8 / 12` | `3–5` (register + profile) | `~10 kB` | `~42 reqs` / `~560–620 kB` | `0–1` (if cold group) |
| 2 | **Returning User (Cold Open, >6h)** | `4–5` | `4 / 11` | `1` (empty attendance pull) | `~8.7 kB` | `2–3 reqs` / `~15–25 kB` | `0` (D1 cache hit) |
| 3 | **Warm Startup (<5 min / SW cached)** | `1–2` | `2 / 2` | `1` (attendance pull) | `~0.5 kB` | `1 req` (`/sw.js`) / `~6 kB` | `0` |
| 4 | **Offline Startup** | `0` | `0` | `0` | `0 B` | `0 reqs` / `0 B` | `0` |
| 5 | **Day View (navigation)** | `0` | `0` | `0` | `0 B` | `0` (client-side) | `0` |
| 6 | **Week View (lazy chunk first time)** | `0` | `0` | `0` | `0 B` | `0–1 req` / `0–5 kB` | `0` |
| 7 | **Session View (cached / warm)** | `0–1` | `0 / 4` | `0` | `0–0.5 kB` | `0–1 req` / `0–1.5 kB` | `0` |
| 8 | **Faculty / Group Selection** | `2` | `0 / 3` | `0` (catalog cached 24h) | `~1.8 kB` | `0` | `0` |
| 9 | **Profile Switching** | `3` | `2 / 8` | `2` (`PUT /api/profile` + RL) | `~1.5 kB` | `0` | `0–1` |
| 10 | **Attendance Sync (3 marks)** | `1` | `2` | `4` (3 upserts + 1 RL) | `~0.26 kB` | `0` | `0` |
| 11 | **Notes & Deadlines** | `0` | `0` | `0` | `0 B` | `0` (100% `localStorage`) | `0` |
| 12 | **Backup / Recovery (local JSON)** | `0` | `0` | `0` (sync follows if online) | `0 B` | `0` (100% client-side) | `0` |
| 13 | **Release Information (`/api/releases`)** | `0–1` | `0 / 1` | `0` | `7.2 kB` | `0` | `0` |
| 14 | **Push Subscription Registration** | `2` | `2` | `3` (sub + prefs + RL) | `~0.4 kB` | `0` | `0` |
| 15 | **Repeat Reopens During Day (×2)** | `2–4` | `4 / 6` | `1–2` | `~1.5 kB` | `2 reqs` / `~12 kB` | `0` |

*Cloudflare Worker CPU time:* **`NOT MEASURED`** locally (must be observed via Cloudflare Workers Analytics on staging).

---

## 3. Scale Projection — Typical Student Profile (`100` to `50,000` DAU, 15% Push Opt-In)

Generated by `node scripts/free-tier-capacity-calculator.mjs` (`5.5` Worker reqs/day, `18` D1 rows read/req, `50%` isolate hit ratio, `2.5` D1 writes/day, `3` Vercel Edge reqs/day, `65 kB/day` Vercel transfer):

| DAU | Worker Req/day (%) | D1 Reads/day (%) | D1 Writes/day (%) | Vercel BW/mo (%) | Vercel Edge/mo (%) | D1 Storage (MB) | Core Free? | Push Subs (15%) | Push Morning Free? |
|---:|---:|---:|---:|---:|---:|---:|---|---:|---|
| **100** | `838` (`0.8%`) | `51.7k` (`1.0%`) | `2,310` (`2.3%`) | `0.19 GB` (`0.2%`) | `9k` (`0.9%`) | `4.2 MB` | **YES** | `15` | **YES** |
| **500** | `3,038` (`3.0%`) | `78.4k` (`1.6%`) | `3,550` (`3.5%`) | `0.93 GB` (`0.9%`) | `45k` (`4.5%`) | `9.4 MB` | **YES** | `75` | **YES** |
| **1,000** | `5,788` (`5.8%`) | `111.8k` (`2.2%`) | `5,100` (`5.1%`) | `1.86 GB` (`1.9%`) | `90k` (`9.0%`) | `15.8 MB` | **YES** | `150` | **YES** |
| **2,500** | `14,038` (`14.0%`) | `212.1k` (`4.2%`) | `9,750` (`9.8%`) | `4.65 GB` (`4.7%`) | `225k` (`22.5%`) | `35.1 MB` | **YES** | `375` | **OVER (>360)** |
| **5,000** | `27,788` (`27.8%`) | `379.1k` (`7.6%`) | `17,500` (`17.5%`) | `9.30 GB` (`9.3%`) | `450k` (`45.0%`) | `67.4 MB` | **YES** | `750` | **OVER** |
| **10,000** | `55,288` (`55.3%`) | `713.3k` (`14.3%`) | `33,000` (`33.0%`) | `18.60 GB` (`18.6%`) | `900k` (`90.0%`) | `131.8 MB` | **YES** | `1,500` | **OVER** |
| **20,000** | `110,288` (`110.3%`) | `1.38M` (`27.6%`) | `64,000` (`64.0%`) | `37.19 GB` (`37.2%`) | `1.80M` (`180.0%`) | `260.7 MB` | **OVER** | `3,000` | **OVER** |
| **50,000** | `275,288` (`275.3%`) | `3.39M` (`67.7%`) | `157,000` (`157.0%`) | `92.98 GB` (`93.0%`) | `4.50M` (`450.0%`) | `647.5 MB` | **OVER** | `7,500` | **OVER** |

### Monthly Vercel Bandwidth Scenarios (100 GB/month Hobby Cap)
- **Steady returning users (`5,000 DAU`, `65 kB/day`):** `9.30 GB/month` (`9.3%` of cap).
- **Frequent releases (4 SW updates/month × `10,000 MAU` × `~360 kB` changed JS/CSS):** `+14.4 GB/month` (total `~33 GB/month`, `33%` of cap — **safe**, but avoid unnecessary SW bumps!).
- **First-install campaign (`10,000` new installs in 1 month × `~620 kB`):** `6.2 GB` transfer, **but `420,000` Vercel Edge requests (`42%` of monthly Edge Request cap!)**.

---

## 4. Phase K — Free Operational Monitoring & Operating Budget Plan (`$0/month`)

### Available Free Dashboards (No Paid Monitoring Services)
- **Cloudflare Dashboard → Workers & Pages → `uni-schedule-api` → Metrics:** Daily requests, error rate (`4xx`/`5xx`), median/P99 CPU time (`10 ms` limit watch), Cron trigger invocations.
- **Cloudflare Dashboard → D1 → `uni-schedule-db` → Metrics:** Daily rows read (`5M` cap), daily rows written (`100k` cap), database size (`500 MB` cap).
- **Vercel Dashboard → Project → Usage:** Monthly Fast Data Transfer (`100 GB` cap), Edge Requests (`1M` cap), Build & Deployment count (`100/day`).
- *Honest Limitation:* Free tiers do **NOT** provide automated webhook/PagerDuty quota alerts or auto-scaling; monitoring relies on manual dashboard checks and email notifications from Cloudflare/Vercel.

### Quota Control Thresholds & Actions

| Quota Usage | Status | Recommended Action |
|---|---|---|
| **50%** | **GREEN / WATCH** | Record weekly trend; verify no unexpected Cron or client retry loops. |
| **70%** | **YELLOW / PREPARE** | Freeze non-essential SW releases (saves Vercel Edge/BW); audit top D1 queries & active push subscriber count; review staging telemetry. |
| **85%** | **ORANGE / MITIGATE** | Tighten client sync intervals (e.g., skip empty `POST /api/attendance/sync` on warm open); cap new push opt-ins or disable `before_lesson` push on Free tier; prepare Cloudflare Pages static hosting migration (unlimited free static requests) or Workers Paid (`$5/mo`) owner approval. |
| **95%** | **RED / INCIDENT** | Execute Quota Exhaustion Runbook: pause non-critical releases, verify clients gracefully fall back to offline SW + `localStorage` cache, request owner decision on Paid tier (`$5/mo` Workers Paid lifts Workers to 10M req/mo + D1 to 25B reads / 50M writes + 10k subrequests/tick). |

### Checklists & Cost Prevention Rules
- **Daily Check (2 min):** Cloudflare Workers requests (`<70k/day`), D1 rows written (`<70k/day`), Cron `5xx` errors (`0`), Vercel Edge Requests pace (`<23k/day`).
- **Weekly Review (10 min):** D1 DB size growth (`<350 MB`), active `push_subscriptions` count (`<84` for `before_lesson`, `<252` for `morning`), `notification_delivery_queue` expired count.
- **Cost Prevention Rules:** Keep Vercel Hobby strictly non-commercial with no spend-limit overages enabled; keep `MAX_PUSH_SUBREQUESTS_PER_TICK = "40"` until Paid plan is approved; keep staging Cron disabled (`crons = []`); avoid >2 SW releases/month during peak exam weeks.
- **Scaling Trigger (First Paid Upgrade if Needed):**
  1. If **Push subscribers > 120 (`before_lesson`) or > 360 (`morning`)**, OR **Worker reqs > 85k/day** → **Cloudflare Workers Paid (`$5/month`)** immediately unlocks 10M req/mo, 30s/300s CPU, 10,000 subrequests/tick, and 25B D1 reads / 50M D1 writes.
  2. If **Vercel Edge Requests > 850k/month** (at ~9,500 DAU) → migrate static SPA hosting to **Cloudflare Pages Free** (unlimited static requests/bandwidth at `$0/mo`) OR upgrade to Vercel Pro (`$20/mo`) if commercial use begins.

---

## 5. Recommended Staging Verification Plan (Requires Separate Owner Approval)
1. Deploy branch to `uni-schedule-staging` (Cron kept disabled except manual `/__scheduled` tests).
2. Measure **real Cloudflare V8 isolate CPU time** (`p50`/`p99` ms vs `10 ms` Free limit) on `/api/schedule`, `/api/academic/calendar`, `/api/attendance/sync`, `/api/profile`, and 40-subrequest Cron tick.
3. Verify **real Cloudflare D1 billable `rows_read` & `rows_written`** in Cloudflare D1 Analytics (confirming index-write accounting vs local SQLite `changes`).
4. Verify **`X-Uni-Cache: HIT`**, cache invalidation on admin mutations / `force=1`, preservation across user writes, and real mixed-traffic cache hit ratio.
5. Verify live **`429 RATE_LIMITED`** (`Retry-After`) and **`503 DATABASE_UNAVAILABLE`** graceful degradation without retry storms.
6. Complete **Physical iPhone / WebKit acceptance** (`U59` cross-faculty session/exams, `V5-042` waiting worker/offline rollback, `Safe Migration` Backup v3).

---

## 6. Final Gate Reconciliation (`2026-12-15`, Runtime SHA `0e078fcecb09c83857c5aee62287c5b3e2f138b0`)

- **Independent Reviewer Final Verdict (`eacc3640`):** **`ACCEPT_LOCAL`** on exact runtime SHA `0e078fcecb09c83857c5aee62287c5b3e2f138b0` (both prior defects confirmed fixed and regression-tested: user writes no longer flush public isolate cache; benchmark blocks all outbound `fetch` calls).
- **Actual Startup Sync Triggers Reconciled (`src/hooks/useSettings.ts:257`, `useAcademicCalendar.ts:211`, `useAttendance.ts:97`):**
  - Every online startup for an authenticated returning student triggers `GET /api/profile` (`readProfileFromBackend()`), `GET /api/academic/completions`, and `POST /api/attendance/sync` alongside public `GET /api/releases`, `GET /api/academic/calendar`, and (when >6h stale) `GET /api/schedule`.
  - Updated `typical` student model to **`8.0` Worker reqs/day** (`3.0` D1 writes/day) → Cloudflare Workers Free (`100k/day`) supports **12,464 DAU max** (`8,714` at 30% reserve, `6,214` at 50% reserve); `heavy` student (`18.0` reqs/day) becomes Worker-governed at **5,539 DAU max** (`3,872` at 30% reserve).
- **Vercel Hobby Edge Requests Sensitivity (`28–31` Days + Installs + SW Updates + Reloads):**
  - Steady-state (`0` installs, `0` SW releases): **11,904 DAU** (28d) / **11,111 DAU** (30d) / **10,752 DAU** (31d).
  - **Realistic mixed 31-day month** (`5%` MAU new installs × `42` Edge reqs + `2` SW releases/mo × `20` changed assets/MAU + `3` daily Edge reqs × `31` days = `185.6` Edge reqs/DAU/mo): **`5,387` DAU max** / **`3,771` DAU (30% reserve)** / **`2,693` DAU (50% reserve)**. Bandwidth remains comfortable (`28,593` DAU max / `20,015` at 30% reserve).
- **Per-Isolate GET Rate Limiting & Cache Safety Disclosure:**
  - Read-only `GET` rate limiting (`checkInIsolateRateLimit`, `security.ts:237-275`) is per-Worker-isolate (not globally coordinated across PoPs) and clears all active IP counters if `4,096` distinct unexpired IPs accumulate within 60s. All state-mutating (`POST`/`PUT`/`DELETE`), admin, and `force=1` routes remain **100% globally D1 rate-limited**.
  - Public in-isolate cache (`index.ts:426-494`) is keyed by `WeakMap<D1Database, Map>` + `${path}${url.search}`, strictly excludes `Authorization`, `private`, `no-store`, `invalid_scope`, and fresh `cacheHit: false` schedule writes, and invalidates on admin mutations / `force=1` within the handling isolate (other isolates expire naturally within ≤300s). Unauthenticated random query params can churn the 128-slot FIFO cache (degrades to D1 reads only — zero poisoning or cross-faculty/user leakage).
