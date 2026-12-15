# AGENT HANDOVER — Uni Schedule v5.0.0-rc.1 (RC Deployed to Staging & Remote CI Verified)

- **Date:** `2026-12-15`
- **Repository:** `/home/kostia/projects/rozklad`
- **Active Branch:** `v5/release-candidate` (pushed to `origin/v5/release-candidate`)
- **Reviewed Runtime SHA:** `8678c1a48ad1feff4aa9b8208baade22249dbaa3` (`406/406` tests PASS, `0` audit advisories)
- **Remote GitHub Actions CI:** **PASS (`success`)** — Run [`49528671851`](https://github.com/Kokos96/uni-schedule/actions/runs/49528671851) on `c9208eea50959e6c799102709669e41b08632b31`
- **Live RC Staging Frontend (`v5.0.0-rc.1` / `SW40`):** `https://uni-schedule-8nonw25a3-kokos96.vercel.app` (Vercel Preview, Deployment Protection ON)
- **Live RC Staging API:** `https://uni-schedule-staging.lev68819.workers.dev` (Version ID `86abc317-dd7e-4d54-9e36-39f785ccd3a8`, D1 `uni-schedule-staging-db`, `crons = []`)
- **Live RC SW40 Build Identity:** `v40-e3c1b0f1af5e18639512d4bea8ba6368960b23a2d7d1e6916b2ccfbe460243ee`
- **Production Baseline (FROZEN & UNCHANGED):** `v4.4.2` / `SW39` / `a07777d79de0237aa612c121e30f8ec1362fe118` (`https://uni-schedule-opal.vercel.app`)
- **Contingency Hotfix (PRESERVED):** `hotfix/v4.4.3-academic-2027` @ `b25c37c96575b677b0d26c6544d71150af0c3436`

## Live RC Staging Verification Results
- `GET /api/health`: `200`, `CORS: https://uni-schedule-8nonw25a3-kokos96.vercel.app`
- `GET /api/releases`: `200`, `16` published releases, latest `4.4.2`, archived `4.4.0` & `4.4.0.1` (`2026-12-03`), `5.0.0-rc.1` hidden draft
- `GET /api/academic/calendar`: `ІНА-35с` (`1007`) → `10` events (`5` group); `ФЕП-33с` (`1005`) → `14` events (`9` group); cross-faculty `1005` + `ІНА-35с` → `0` events (100% isolated)
- Synthetic user E2E (`POST /api/auth/register` → `GET /api/devices` → `POST /api/attendance/sync` → `POST /api/account/clear-synced-data`): `201`/`200`/`200`/`200`, `attendanceTombstoned: 1`
- Live Vercel RC headers: HTTP/2 `200`, CSP with SHA-256 `script-src` (`0` `'unsafe-inline'`), HSTS preload, `X-Frame-Options: DENY`, `Permissions-Policy`
- Production `https://uni-schedule-opal.vercel.app/sw.js`: confirmed STILL `CACHE_VERSION = 'v39'`

## Remaining Blockers Before Production Cutover
1. **Physical iPhone / WebKit QA + `OLD SW39 → RC SW40 → Rollback SW41`:** Owner executes [PHYSICAL_IPHONE_STAGING_CHECKLIST.md](./PHYSICAL_IPHONE_STAGING_CHECKLIST.md) on `https://uni-schedule-8nonw25a3-kokos96.vercel.app`.
2. **Asset Ownership & Legal Sign-Off:** Owner confirms rights for `public/icons/*`, `src/assets/cozy-room.webp`, `src/assets/cozy-santa.webp`, Vercel Hobby non-commercial status, and reviews preliminary trademark search for `K96 Labs` (no exact match found in USPTO/EUIPO/WIPO/UKRNOIVI public indexes; not a legal clearance guarantee).
3. **Owner Go/No-Go for Production Cutover:** Execute [FINAL_PRODUCTION_RELEASE_PLAN.md](./FINAL_PRODUCTION_RELEASE_PLAN.md) only after explicit authorization.
