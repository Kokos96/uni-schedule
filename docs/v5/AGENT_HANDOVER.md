# AGENT HANDOVER — Uni Schedule v5.0.0-rc.1 (Final Remediation, Legal & Release Candidate)

- **Date:** `2026-12-15`
- **Repository:** `/home/kostia/projects/rozklad`
- **Active Branch:** `v5/release-candidate` (branched from `2f1769d5c861bcb53b114973c0c9bc96c86cadec`)
- **Latest Runtime + Tests SHA:** `8678c1a48ad1feff4aa9b8208baade22249dbaa3` (includes `0af6e67` RC runtime + `d4d4a70` legal/K96 Labs docs + `8678c1a` Independent RC Reviewer fixes)
- **Status:** **`READY_FOR_RC_STAGING_AND_PHYSICAL_QA`** / Production **`BLOCKED`** (awaiting Owner Gate)
- **Production Baseline (FROZEN):** `v4.4.2` / `SW39` / `a07777d79de0237aa612c121e30f8ec1362fe118` (`https://uni-schedule-opal.vercel.app`)
- **Contingency Hotfix (PRESERVED):** `hotfix/v4.4.3-academic-2027` @ `b25c37c96575b677b0d26c6544d71150af0c3436`

## Completed in `v5/release-candidate` (`v5.0.0-rc.1`)
1. **Owner Product Decisions Implemented:**
   - **V5-001 (Option B):** Restored `4.4.0` and `4.4.0.1` as archived `published` entries (`publishedAt: '2026-12-03'` from verified Git tags); added `5.0.0-rc.1` (`draft`); Git tags & GitHub Releases untouched.
   - **V5-005 (Option A):** Formally marked `ACCEPTED_RISK` in `docs/v5/defect-registry.json` (frontend warm-start regression evidence preserved).
   - **V5-037 (Option C):** Split Clear All into (a) Device-Local Clear (`clearRecordsLocalOnly` + `clearCompletionsLocalOnly`, 0 server tombstones) and (b) Account-Wide Synchronized Delete (`POST /api/account/clear-synced-data`, auth + `DELETE_SYNCED_DATA` + UI `ВИДАЛИТИ` guard + backup prompt + monotonic server tombstones blocking stale-sync resurrection).
   - **V5-063:** Confirmed `MAX_ACTIVE_DEVICES_PER_USER = 10`, added atomic `replaceDeviceId` (with SQL `EXISTS (... revoked_at = ?)` guard against ghost-device leaks) and compact `DevicesSection.tsx` UI.
2. **RC Versioning & SW Cutover:** `5.0.0-rc.1` across `package.json`, `package-lock.json`, `workers/api/package.json`, `workers/api/package-lock.json`, `src/data/releaseMeta.ts`, `src/data/releases.ts`, `CHANGELOG.md`; `public/sw.js` & `scripts/packageWorker.ts` bumped to `v40-<sha256>` (isolated from production `v39`).
3. **K96 Labs Branding & Legal Suite:** `Designed & Engineered by K96 Labs` / `© 2026 K96 Labs. All rights reserved.` in UI (`AboutLegalSection.tsx`), `README.md`, `CHANGELOG.md`; `Copyright © 2026 Костянтин Чорний (K96 Labs). All rights reserved.` (personal author brand, not a registered legal entity) in `LICENSE` (Proprietary / All Rights Reserved), `COPYRIGHT.md`, `PRIVACY.md` (pseudonymized data), `TERMS.md`, `SECURITY.md`, `CONTRIBUTING.md`, `THIRD_PARTY_NOTICES.md` (with unverified binary visual assets list for owner confirmation).
4. **Verification:** `npm run check:all` PASS on Node `22.23.5` (`311/311` frontend + `95/95` backend/SQLite = **`406/406` PASS**, `155` static-gate files `0` violations, Vite build `1.89s`, main JS `394.36 kB` raw / `108.49 kB` gzip), `migrationHotfix.test.py` PASS, `npm audit --omit=dev` (root & API) `0` vulnerabilities, `git diff --check` CLEAN.
5. **Independent Read-Only RC Reviewer (`ba1fbd6b`):** Identified 2 small issues (ghost device slot leak on invalid `replaceDeviceId` when `< 10` devices; stale summary counters in `defect-registry.json`) — both fixed and verified in `8678c1a`.

## Remaining Production Blockers (STOP BEFORE PUBLICATION)
1. Deploy `v5.0.0-rc.1` (`SW40`) to isolated staging & execute `OLD → NEW → ROLLBACK` (`SW39 → SW40 → SW41`) + physical iPhone PWA checklist (`docs/v5/PHYSICAL_IPHONE_STAGING_CHECKLIST.md`, including Safe Migration / Backup v3).
2. Push `v5/release-candidate` (when authorized) to confirm green remote GitHub Actions CI (`ci.yml` is read-only).
3. Owner confirmation of rights for binary visual assets (`public/icons/*`, `src/assets/cozy-room.webp`, `src/assets/cozy-santa.webp`), Vercel Hobby non-commercial usage, and pre-publication trademark check for `K96 Labs`.
4. Explicit Owner Go/No-Go for production D1 backup + `0012`/`0013` migrations + `423` confirmed U59 events backfill + `v5.0.0` production cutover.
