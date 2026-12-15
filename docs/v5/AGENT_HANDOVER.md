# AGENT HANDOVER — Uni Schedule v5.0.0-rc.1 (Physical iPhone QA A/B/C PASS & SW42 Ready)

- **Date:** `2026-12-15`
- **Repository:** `/home/kostia/projects/rozklad`
- **Active Branch:** `v5/release-candidate`
- **Latest Verified Runtime + Tests (`SW42`):** `npm run check:all` **406/406 PASS**, `155` static-gate files `0` violations, Vite build `1.87s` (`394.36 kB` raw / `108.49 kB` gzip)
- **Single Staging-Origin Alias:** `https://uni-schedule-staging-qa.vercel.app` → now serving **`v5.0.0-rc.1` (`SW42`)** (`https://uni-schedule-q6hddjppm-kokos96.vercel.app`, `v42-34b945f59d111d7cf48602298fec2185a3d5c59ec5cf3c225f6d5287f0cbc2b6`)
- **Preserved Rollback Artifact (`v4.4.2` UI + `SW41`):** `https://uni-schedule-aqhlvp0xg-kokos96.vercel.app` (verified live `CACHE_VERSION = 'v41'`; reproducible from `a07777d` + `CACHE_VERSION = 'v41'`)
- **Staging API:** `https://uni-schedule-staging.lev68819.workers.dev` (Version ID `46eb05d5-5cc7-4bfa-8329-04c61518f344`, D1 `uni-schedule-staging-db`, `crons = []`)
- **Production Baseline (FROZEN & UNCHANGED):** `v4.4.2` / `SW39` / `a07777d79de0237aa612c121e30f8ec1362fe118` (`https://uni-schedule-opal.vercel.app`)
- **Contingency Hotfix (PRESERVED):** `hotfix/v4.4.3-academic-2027` @ `b25c37c96575b677b0d26c6544d71150af0c3436`

## Physical iPhone QA Results (2026-12-15)
- **Phase A (`OLD SW39` on `uni-schedule-staging-qa.vercel.app`):** **PASS** (owner physical iPhone test, standalone PWA, offline survival, test data seeded).
- **Phase B (`NEW SW40` / `v5.0.0-rc.1` on same origin):** **PASS** (update confirmation without reload loops, data preserved from Phase A, academic calendar, Backup v3 / Safe Migration, Clear All, Devices, K96 Labs legal section, bottom sheet gestures, offline launch).
- **Phase C (`ROLLBACK SW41` / `v4.4.2` UI on same origin):** **PASS** (clean rollback to `v4.4.2`, zero reload loops, all user data preserved, offline launch works).
- **Not Yet Explicitly Confirmed on Device (kept NOT_VERIFIED):** post-rollback forward re-upgrade `SW41 → SW42` (now live on `uni-schedule-staging-qa.vercel.app` for optional 1-click check) and multi-device concurrent account-wide delete.

## Canonical Defect Registry
- **`63 VERIFIED_FIXED_LOCAL`**, **`1 ACCEPTED_RISK`** (`V5-005`), **`0 PARTIALLY_FIXED`**, **`0 OPEN`** (all 64 tracked findings + `U59 VERIFIED_FIXED_LOCAL`).

## Remaining Owner Decisions Before Production Cutover
1. Explicit owner sign-off on `README.md`, `COPYRIGHT.md`, `LICENSE`, `PRIVACY.md`, `TERMS.md`.
2. Explicit owner confirmation of rights for binary visual assets (`public/icons/*`, `src/assets/cozy-room.webp`, `src/assets/cozy-santa.webp`) & Vercel Hobby non-commercial status.
3. Optional 1-click check of `SW41 → SW42` re-upgrade on `https://uni-schedule-staging-qa.vercel.app`.
4. Explicit Owner **GO** command to execute [FINAL_PRODUCTION_RELEASE_PLAN.md](./FINAL_PRODUCTION_RELEASE_PLAN.md).
