# UNI SCHEDULE v5.0.0 — BASELINE REPORT & DISASTER RECOVERY PLAN (PHASE V5.00)

- **Generated:** `2026-12-07`
- **Phase:** `V5.00 — Foundation, Baseline & Safe Migration`
- **Status:** `READY FOR OWNER GATE G0`
- **Frozen Production Baseline:** `v4.4.2 — Final Winter Polish` (`a07777d79de0237aa612c121e30f8ec1362fe118`)
- **Authorization Boundary:** Read-only verification + local isolated candidate branch (`v5/phase0-safe-migration-candidate`). Zero mutations to `main`, GitHub remote, Vercel production, Cloudflare Workers, or production D1.

---

## 1. Frozen Production Baseline Verification (00.1)

| Component | Verified Value | Status |
|---|---|---|
| Local `main` | `a07777d79de0237aa612c121e30f8ec1362fe118` | MATCH |
| Remote `origin/main` | `a07777d79de0237aa612c121e30f8ec1362fe118` | MATCH |
| Git Tag `v4.4.2` | `a07777d79de0237aa612c121e30f8ec1362fe118` | MATCH |
| GitHub Release | `v4.4.2 — Final Winter Polish` (`published`, ID `472789028`) | MATCH |
| Vercel Production URL | `https://uni-schedule-opal.vercel.app` (`dpl_5W74j4uhhYTKmkEZgcDsBe1C8C66`, `Ready`) | MATCH |
| Build Marker | `winter-final-polish-v4.4.2-native-gestures-20261207` | MATCH |
| Service Worker | `v39` (`Cache-Control: no-cache, no-store, must-revalidate`, 16/16 precache HTTP 200) | MATCH |
| Manifest SHA-256 | `51a8d185af93616429d141736091b88acd56cf60b6c500fc2cbcb4e21685d416` | MATCH |
| R1/R2/R3 Experimental Markers | `0` in production | MATCH |
| H01-UPDATE-01 / H01-UPDATE-02 | Intact in production | MATCH |
| W01-B / W02–W04 Winter Polish | Intact in production | MATCH |
| Isolated Safe Migration Source | `local/h01-safe-migration` @ `4239f028b6d71c54ae15b96787fcf0977a34125b` (preserved untouched) | MATCH |

### Toolchain & Infrastructure Inventory (Zero Secrets Exposed)
- **Runtime / Build Toolchain:** Node `v22.23.5` (nvm; note system `/usr/bin/node` in WSL is `v18.19.1`), npm `10.9.9`, TypeScript `5.6.3`, Vite `5.4.21`, React `18.3.1`, Framer Motion `11.18.2`, Wrangler `^4.0.0`.
- **Frontend Deploy Config:** `vercel.json` (security/cache headers + SPA rewrite).
- **Backend Worker Config (`workers/api/wrangler.toml`):**
  - Production worker: `uni-schedule-api`, D1 `uni-schedule-db` (`6f4410a0-5082-452a-9a5b-9e58b9cbfe3e`), Cron `*/5 * * * *`, `ALLOWED_ORIGINS = "https://uni-schedule-opal.vercel.app"`, `REQUIRE_TOKEN_PEPPER = "true"`.
  - Staging worker: `uni-schedule-staging`, D1 `uni-schedule-staging-db` (`be373ae1-65ad-4243-96bf-5a7d9cf07aa2`), Cron `[]`.
- **D1 Migrations:** 11 ordered SQL migrations (`workers/api/migrations/0001_initial.sql` .. `0011_academic_calendar_session.sql`) + 1 manual repair SQL (`docs/migrations/v4.1.1-repair-university-groups.sql`).
- **Env File Key Inventory (keys only, values not read):** `.env.local` (`VERCEL_OIDC_TOKEN`), `.env.example` (`VITE_API_BASE_URL`).

---

## 2. Reproducible Engineering Baseline & Discrepancies (00.2)

### Frozen `main` (`a07777d`) Verification Results
| Check | Command | Result | Details |
|---|---|---|---|
| Frontend Typecheck | `npx tsc --noEmit` | **PASS** | 0 errors |
| Frontend Unit Tests | `npm run test:unit` (Node `v22.23.5`) | **PASS (211/211)** | 37 suites, 0 fail, 41.3s |
| Frontend Production Build | `npm run build` | **PASS** | 25.85s; main JS `527.65 kB` (`157.41 kB` gzip), CSS `81.35 kB` (`16.15 kB` gzip) |
| Backend Typecheck | `cd workers/api && npm run typecheck` | **PASS** | 0 errors |
| Backend Unit/Integration Tests | `npx tsx --test workers/api/tests/*.test.ts` | **FAIL (33/34 PASS, 1 FAIL)** | See Discrepancy #1 below |

### Honest Baseline Discrepancies & Findings (Not Auto-Fixed on `main`)
1. **Backend Test Discrepancy (`workers/api/tests/releases.test.ts:384`):**
   - Test `enforces admin endpoint safety...` publishes `'4.4.0'` and asserts `latestAfterPub.release.version === '4.4.0'`.
   - Actual value is `'4.4.2'` because `rel_4_4_1` and `rel_4_4_2` are now `published` in `RELEASES_CATALOG`.
   - **Action:** Logged for remediation after Gate G0 (in V5.01 / V5.06). Not auto-fixed on `main` per Phase V5.00 rules.
2. **No CI/CD Workflows or Lint Script:**
   - `.github/workflows/` does not exist yet.
   - Root `package.json` has no `lint` script (`dev`, `build`, `typecheck`, `test:unit`, `preview` only).
3. **Package Version Drift:**
   - Frontend `package.json`: `4.4.2`; Backend `workers/api/package.json`: `4.4.0.1` (reflects frontend-only Winter releases; should be aligned in v5.0.0 governance).
4. **WSL Default Node Mismatch:**
   - Non-interactive WSL shell resolves `/usr/bin/node` (`v18.19.1`, lacks global `CustomEvent`, causing `h01EdgeToEdgeViewport.test.ts:124` to throw `ReferenceError: CustomEvent is not defined`), while `nvm` installs `v22.23.5`. All v5.0.0 test runs and CI must pin Node `>=20` / `22.x`.
5. **Frontend Main Bundle Size > 500 kB Warning:**
   - `dist/assets/index-*.js` is `527.65 kB` (`157.41 kB` gzip) on `main`, and `570.11 kB` (`168.68 kB` gzip) on the Safe Migration candidate (`+42.46 kB`). Targeted for code-splitting in Phase V5.09.

---

## 3. Safe Migration / Backup v3 Review & Local Candidate Results (00.3)

- **Source Commit:** `4239f028b6d71c54ae15b96787fcf0977a34125b` (`local/h01-safe-migration`, untouched).
- **Isolated Local Integration Branch:** `v5/phase0-safe-migration-candidate` (branched from `main` @ `a07777d`).
- **Merge Surface:** 12 files (`+2676/-154`); 11 files auto-merged cleanly (preserving `H01-UPDATE-01/02`, `W01-B`, `W02–W04`), 1 minimal conflict in `src/utils/backup.ts` lines 30–48 cleanly resolved (`BACKUP_APP_VERSION = '4.4.2'`, `BACKUP_SCHEMA_VERSION = 3`, all security limits preserved).
- **20-Point Security & Compatibility Audit:**
  - Schema v3 full round-trip + backward compatibility for v1 (`AttendanceRecord[]`) & v2; rejects unsupported future schema versions.
  - Strict secret exclusion (`syncToken`, `uni_schedule_sync_token_v1`, `authToken`, `accessToken`, `refreshToken`, `sessionToken`, `pushSubscription`, `p256dh`, `vapidPublicKey`, `vapidPrivateKey`, `endpoint`) + strips `serverVersion`.
  - Prototype pollution guard (`__proto__`, `constructor`, `prototype`), depth limit (`12`), byte limit (`2 MiB`), record caps (`5000` attendance, `2000` notes/deadlines, `1000` academic completions), unsafe URL scheme rejection (`javascript:`, `data:`).
  - Recoverable multi-key `localStorage` import (`src/utils/backupRecovery.ts`) with pre-import snapshot, crash-recovery journal (`uni_schedule_import_recovery_v1`), read-back verification, and automatic rollback on `QuotaExceededError` / `SecurityError` / verification mismatch.
  - Honest architectural note: `localStorage` lacks true ACID transactions; crash-recovery journal mitigates mid-import termination.
  - iOS export via Web Share API (`navigator.share({ files })` with `AbortError` handling) + JSON download + clipboard fallback; offline file/paste import with Replace & idempotent Merge.
  - Capability-based `ViewportMigrationCard` (`FULL_VIEWPORT` / `RESTRICTED_VIEWPORT` / `TRANSIENT_VIEWPORT` / `UNKNOWN`) with stabilization windows (1500ms / 500ms) and zero hardcoded device heights; `FULL_VIEWPORT` is strictly geometric, not OS-coverage proof.
- **Verification on `v5/phase0-safe-migration-candidate`:**
  - `npx tsc --noEmit`: **PASS**
  - `npm run test:unit` (Node `v22.23.5`): **229/229 PASS** (41 suites, 0 fail — includes all 211 baseline + 18 Safe Migration tests)
  - `npm run build`: **PASS** (15.86s)
  - Isolated Chromium Playwright E2E (`OLD -> NEW` synthetic data, offline Replace + offline idempotent Merge, secret exclusion, recovery journal cleanup, no `ViewportMigrationCard` false positive): **PASS** (0 page errors). *Note: Chromium E2E does NOT replace physical iOS Safari / standalone PWA acceptance.*

---

## 4. Disaster Recovery & Rollback Plan (00.4)

| Layer | Rollback Anchor / Artifact | Recovery Procedure |
|---|---|---|
| **Git Repository** | Frozen tag `v4.4.2` (`a07777d79de0237aa612c121e30f8ec1362fe118`), `v4.4.1` (`a256c52`) | Never force-push `main`. Revert via `git revert` or new recovery branch from `v4.4.2` tag. |
| **Vercel Frontend** | Deployment `dpl_5W74j4uhhYTKmkEZgcDsBe1C8C66` (`v4.4.2`, SW `v39`) | Instant rollback in Vercel (`vercel promote dpl_5W74j4uhhYTKmkEZgcDsBe1C8C66` / Dashboard Instant Rollback) + verify `/` & `/sw.js` headers. |
| **Service Worker** | `public/sw.js` (`v39`) | Monotonic `CACHE_NAME` increment (`v39 -> v40+`) with `Cache-Control: no-cache, no-store, must-revalidate` to force clean client cache eviction; never reuse an old SW revision number. |
| **Cloudflare D1** | `uni-schedule-db` (`6f4410a0-5082-452a-9a5b-9e58b9cbfe3e`) | D1 Time Travel (`wrangler d1 time-travel info/restore uni-schedule-db --timestamp=...`) + pre-migration logical SQL export (`wrangler d1 export`) before any schema change in v5.0.0. |
| **Cloudflare Worker** | `uni-schedule-api` | `wrangler rollback` (instant previous version promotion) or redeploy from `v4.4.2` tag; always validate on `uni-schedule-staging` first. |
| **User Local Data** | Backup v3 JSON (`schemaVersion: 3`) + `uni_schedule_import_recovery_v1` | Export JSON before any destructive action; automatic rollback on `QuotaExceededError` or interrupted import startup recovery. |
| **Historical Archives** | `winter-native-lab-archive-20261207.zip` (92 files, SHA-256 `d91d2125...`) + `scratch/*_rollback_checkpoint/` | Preserved permanently outside temporary directories in `C:\Users\lev68\Documents\Codex\2026-11-30\project-handover-antigravity-codex-this-is\work\winter_recovery\archives\`. |
