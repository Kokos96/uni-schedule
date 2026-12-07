# UNI SCHEDULE v5.0.0 — INFRASTRUCTURE & LIVE STATE REPORT (`V5.04`)

## 1. Local Config vs Live Infrastructure Verification Matrix

| Component | Local Config | Live State (Read-Only Verified `2026-12-07`) | Verification Status |
|---|---|---|---|
| **Vercel Production** | `vercel.json` (cache headers + SPA rewrite) | `https://uni-schedule-opal.vercel.app` (`Ready`, `v4.4.2`, `SW v39`, `dpl_5W74j4uhhYTKmkEZgcDsBe1C8C66`, latest deploy `19s`) | **VERIFIED** |
| **Vercel Env Vars** | `.env.example` (`VITE_API_BASE_URL`) | `VITE_API_BASE_URL` configured for Production & Preview (values not read) | **VERIFIED** |
| **Vercel Security Headers** | Missing in `vercel.json` | Only `strict-transport-security` emitted; `CSP`, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` absent | **VERIFIED (`V5-008`)** |
| **Cloudflare Worker Prod** | `workers/api/wrangler.toml` (`uni-schedule-api`, Cron `*/5 * * * *`, `REQUIRE_TOKEN_PEPPER="true"`) | Deployed (`c9ac5eea` / `0c62c58a`, `2026-11-26`); 5 secrets present (`RELEASE_ADMIN_TOKEN`, `TOKEN_PEPPER`, `VAPID_*`); `wrangler 4.48.0` | **VERIFIED** |
| **Cloudflare Worker Staging** | `uni-schedule-staging`, Cron `[]` | D1 `uni-schedule-staging-db` (`0.99 MB`, 11/11 migrations applied) | **VERIFIED (D1)** / Worker runtime health `NOT VERIFIED` |
| **Cloudflare D1 Prod** | 11 SQL migrations (`0001`–`0011`) | `uni-schedule-db` (`7.45 MB`, 11/11 migrations applied) | **VERIFIED** |
| **Cloudflare Live Logs/Billing** | — | Not queried | **NOT VERIFIED** (requires dashboard/paid analytics check) |
| **GitHub Repo** | `origin` -> `Kokos96/uni-schedule` | Public repo, default branch `main`, `0` open issues, `pushed_at: 2026-12-07T19:28:01Z`, `v4.4.2` release `published` | **VERIFIED** |
| **GitHub Branch Protection** | No `.github/workflows/` | `gh` CLI absent in WSL; unauthenticated API cannot read protection rules | **NOT VERIFIED** |
| **WSL Local Workspace** | `/home/kostia/projects/rozklad` | System `/usr/bin/node` = `v18.19.1` vs `nvm` = `v22.23.5` (`V5-004`); 21 local branches; 22 untracked local files | **VERIFIED** |

## 2. Key Infrastructure & Cost Risks

1. **Cloudflare Free/Paid Limits vs Cron Fanout (`V5-026`):** `runNotificationCron` fires `288 times/day` and scales linearly in subrequests & D1 queries with active subscriptions. At >50 active due pushes on Free plan (or >500–1,000 on Paid), subrequest limits trigger permanent push loss.
2. **D1 Write & Read Quota Pressure (`V5-028`, `V5-030`, `V5-032`):** 2 D1 writes per authenticated `GET`, full-table scans on invalid `?group=...` lookups (~300k rows/min at 60 req/min), and zero TTL pruning on 4 growing tables (`uni-schedule-db` already `7.45 MB`).
3. **Production Worker Deployment Lag (`V5-003`):** Live Worker was last uploaded `2026-11-26` (`v4.4.0.1`), which is expected for frontend-only Winter releases (`v4.4.1`/`v4.4.2`) but means `/api/releases/latest` on the Worker reflects its deployed catalog/D1 overrides until the next Worker deploy.
4. **Missing CI Gate (`V5-002`):** Vercel Git integration builds frontend on push, but zero automated checks run unit tests, backend typecheck/tests, or lint before merge to `main`.
5. **Backup & Recovery Readiness:** Disaster Recovery procedures are documented in [BASELINE_REPORT.md](./BASELINE_REPORT.md), with D1 Time Travel and Vercel Instant Rollback available — **not yet live-restored/drilled** (staging restore drill planned in Gate G5).
