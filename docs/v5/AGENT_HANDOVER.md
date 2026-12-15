# AGENT HANDOVER — Uni Schedule v5.0.0 (PRODUCTION RELEASED — LIVE)

- **Date:** `2026-12-15`
- **Brand:** `Designed & Engineered by K96 Labs` · `© 2026 K96 Labs. All rights reserved.`
- **Status:** **`PRODUCTION_RELEASED_AND_VERIFIED`**
- **Release Tag & Stable SHA:** `v5.0.0` @ `7f3434b8ee7fe4d5bf28b0942a3317bb7fdad220` (`main` merged from `v5/release-candidate` `6bd7a0e89c9614735365f4b93fcbfdcaa16315c9`)
- **GitHub Release:** https://github.com/Kokos96/uni-schedule/releases/tag/v5.0.0 (ID `483200561`)
- **Production Frontend URL:** https://uni-schedule-opal.vercel.app (Vercel Deployment: `https://uni-schedule-7hvfdfj7e-kokos96.vercel.app`, Inspect ID `2zwH4wDzaoXioCLHa28NQHzMuMt2`)
- **Production API Worker:** https://uni-schedule-api.lev68819.workers.dev (Version ID `89ae4c76-3aad-4579-917c-9b928643e489`, Cron `*/5 * * * *`)
- **Production D1 (`uni-schedule-db`, `6f4410a0-5082-452a-9a5b-9e58b9cbfe3e`):** Migrations `0001`–`0013` applied (`59.86 ms`), `+423` U59 events backfilled (`3,234 → 3,657`, `8.50 MB`), `118` users / `372` attendance / `9` push subs preserved.
- **Pre-Cutover D1 Backup:** `/home/kostia/projects/rozklad/backups/prod-pre-v500-20261215.sql` (`11 MB`, SHA-256 `3b3a2e7a74b05d9331f8152472577b2fc19a1141307dd9aeefbd814d9f26672f`, `PRAGMA integrity_check = ok`).
- **Pre-Cutover Time Travel Bookmark:** `00001d7f-00000000-00005142-d99d0bc2b30c693ca97d61f18da156cc`.
- **Production Service Worker:** `v43-09a61575496a564b93398d193b29a231ea75eb0bda00ecdc3e8248c4d2fba9e5` (`40` precached hashed assets).
- **Preserved Rollback Baseline:** `v4.4.2` (`a07777d79de0237aa612c121e30f8ec1362fe118`), compatible rollback preview `https://uni-schedule-aqhlvp0xg-kokos96.vercel.app` (if emergency rollback is ever needed from `SW43`, build `a07777d` with `CACHE_VERSION = 'v44'`; never serve raw `SW39`).
- **Contingency Hotfix (Preserved):** `hotfix/v4.4.3-academic-2027` @ `b25c37c96575b677b0d26c6544d71150af0c3436`.
- **Cost:** `$0/month` (Cloudflare Workers Free + D1 Free + Vercel Hobby).
