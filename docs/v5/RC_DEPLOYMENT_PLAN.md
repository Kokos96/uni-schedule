# UNI SCHEDULE v5.0.0 — RELEASE CANDIDATE & PRODUCTION DEPLOYMENT PLAN (`RC_DEPLOYMENT_PLAN.md`)

- **Date:** `2026-12-15`
- **Target Version:** `v5.0.0` — Final Architecture & Quality Release
- **Target Infrastructure Cost:** **`$0/month`** (Cloudflare Workers Free + D1 Free + Vercel Hobby non-commercial)
- **Status:** **PREPARED — NOT AUTHORIZED FOR EXECUTION** (Production `v4.4.2` / `SW39` / `a07777d` remains FROZEN).

---

## 1. Go / No-Go Criteria (Must ALL Be Satisfied Before RC Tagging)

| # | Gate | Current Status | Owner Action Required |
|---|---|---|---|
| **G-1** | Physical iPhone / WebKit QA (`PHYSICAL_IPHONE_STAGING_CHECKLIST.md`) | **PENDING** (visual check OK; full 10-step functional/offline/backup/rollback QA pending) | Complete 10-step checklist on `https://uni-schedule-q8jgokrhv-kokos96.vercel.app` |
| **G-2** | Safe Migration (Backup v3) physical iPhone acceptance | **BLOCKED FOR PRODUCTION** | Verify Backup v3 export/import/recovery on physical iPhone |
| **G-3** | Owner Decisions (`OWNER_DECISION_CARDS.md`) | **PENDING** (`V5-001`, `V5-005`, `V5-037`, `V5-063`, `U59`) | Approve disposition for all 5 cards |
| **G-4** | `V5-042` Controlled SW Cutover (`v39 → v40`) | **PREPARED** (`SW_RELEASE_SAFETY_PLAN.md`) | Authorize SW bump at RC freeze |
| **G-5** | Remote GitHub Actions CI run | **PENDING** (no push yet) | Verify green CI on PR / RC branch after push authorization |
| **G-6** | Contingency Calendar Gate (`22.12 / 27.12 / 01.01`) | **PROTECTED** (`hotfix/v4.4.3-academic-2027` @ `b25c37c`) | If v5.0.0 is not Go by `2026-12-27`, execute `CONTINGENCY_HOTFIX_PLAN.md` |

---

## 2. Version Consistency Checklist (Execute at RC Freeze Only)

- `package.json` → `"version": "5.0.0"`
- `workers/api/package.json` → `"version": "5.0.0"`
- `src/data/releaseMeta.ts` / `src/data/releases.ts` → `INSTALLED_APP_VERSION = '5.0.0'`, `rel_5_0_0` entry
- `public/sw.js` → `CACHE_VERSION = 'v40'` (unique cache namespace `rozklad-shell-v40` / `rozklad-assets-v40`)
- `CHANGELOG.md` / `docs/RELEASE_NOTES.md` → `v5.0.0` entry finalized
- `workers/api/wrangler.toml` → confirm `[vars] ALLOWED_ORIGINS = "https://uni-schedule-opal.vercel.app"` and `MAX_PUSH_SUBREQUESTS_PER_TICK = "40"`

---

## 3. Final Regression & Remote CI Verification Requirements

Before tagging `v5.0.0-rc.1`:
1. `npm run check:all` (Node `22.23.5`, pinned `tsx`): `typecheck`, `typecheck:tests`, `typecheck:api`, `lint:static`, `test:unit` (`307/307`), `test:api` (`93/93`), `build` (`vite build` + `packageWorker` precache hashes).
2. Python academic importer tests: `4/4 PASS`.
3. `npm audit --omit=dev` (root & `workers/api`): `0` high/critical advisories.
4. `git diff --check`: `0` issues.
5. Push RC branch to GitHub (NO force push, NO merge to `main` yet) and confirm remote GitHub Actions CI passes end-to-end.

---

## 4. Production Deployment Sequence (Only After Explicit Owner Authorization)

1. **Pre-Flight Quota & Duplicate Check:** Confirm account-wide D1 `rowsRead < 3.5M` and `0` duplicate `group_name_norm` rows in `uni-schedule-db`.
2. **Database Backup:** `wrangler d1 export uni-schedule-db --remote` + record Cloudflare D1 Time Travel bookmark.
3. **Database Migrations:** `wrangler d1 migrations apply uni-schedule-db --remote` (`0012` + shallow `0013` — backward-compatible with `v4.4.2`).
4. **Backend Deployment:** `wrangler deploy` (production `uni-schedule-api`). Verify `/api/health` (`version: "5.0.0"`), `/api/schedule`, `/api/academic/calendar`, `X-Uni-Cache: HIT`, `cpuTimeP50 < 5 ms`.
5. **Academic Backfill (If Approved):** Dry-run on fresh prod export → import `423` validated events (`INSERT OR IGNORE`); keep 2 `.doc` & 105 cells quarantined.
6. **Frontend Deployment:** Merge RC into `main`, tag `v5.0.0`, publish GitHub Release, deploy production Vercel (`https://uni-schedule-opal.vercel.app`).
7. **Post-Deployment Smoke Tests (10 min):**
   - `GET /api/health`, `/api/schedule` (`ФЕП-33с`), `/api/academic/calendar` (`ІНА-35с` & `ФЕП-33с`), invalid scope (`no-store`), CORS rejection (`403`).
   - Verify Vercel CSP, HSTS, `/sw.js` (`v40`), `/precache-manifest.json`.
   - Physical iPhone check: update banner, offline launch, preserved `localStorage` data.
   - Monitor Cloudflare Dashboard (CPU P50/P99, D1 `rowsRead`/`rowsWritten`, `5xx = 0`) for 24h.

---

## 5. Emergency Rollback Procedure

1. **Frontend:** Instant Vercel rollback to `dpl_5W74j4uhhYTKmkEZgcDsBe1C8C66` (`v4.4.2` / `a07777d`), OR compatible forward-rollback (`v4.4.2` UI + lease-retaining SW `v41` per `SW_RELEASE_SAFETY_PLAN.md`).
2. **Backend:** `npx wrangler rollback` on `uni-schedule-api` (`0012`/`0013` remain 100% compatible with `v4.4.2`).
3. **Database (Only if data corruption):** `npx wrangler d1 time-travel restore uni-schedule-db --bookmark <pre-cutover-bookmark>`.
