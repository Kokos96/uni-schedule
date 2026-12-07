# UNI SCHEDULE v5.0.0 — ACADEMIC CONTINUITY & `2027-01-01` CONTINGENCY PLAN

## 1. Deadline Risk Summary (`V5-016`)
- **Current Date:** `2026-12-08`
- **Hard Calendar Failure Point on Live Production (`v4.4.2`, `a07777d`):** **`2027-01-01 00:00 Europe/Kyiv`** (**24 days remaining**).
- **What Breaks on Live `v4.4.2` if Unpatched by `2027-01-01`:**
  1. `GET /api/schedule/history` rejects any request with `to > '2026-12-31'` (`HTTP 400 OUT_OF_SEMESTER_BOUNDS`).
  2. `loadFullSemesterHistory()` fails on chunk 0 (`2027-01-01..`) and aborts before loading Autumn 2026 history.
  3. Builtin schedule mode (`isDateWithinCurrentSemester`) renders completely empty starting `2027-01-01`.
  4. Additionally (`V5-017`), empty regular-class windows during Winter Session (`Dec 2026 – Jan 2027`) trigger D1 cache-miss stampedes against `dekanat.lnu.edu.ua`.

## 2. Contingency Decision Triggers (When Waiting for Full `v5.0.0` Becomes Unacceptable)
- **Trigger Date (`T-10 days` = `2026-12-22`):** If full `v5.0.0` (Waves 1B–4 + Re-Audit G4 + Staging/iOS G5) is NOT yet on staging and ready for release by **`2026-12-22`**, **DO NOT hold `V5-016` and `V5-017` for `v5.0.0`!**
- **Hard Red Line (`T-5 days` = `2026-12-27`):** Deploying a minimal academic-continuity hotfix becomes mandatory to protect students during Winter Session & New Year rollover.

## 3. Proposed Minimal Contingency Hotfix (`v4.4.3-academic-continuity` — NOT Auto-Published)
If Trigger Date (`2026-12-22`) is crossed, cherry-pick **ONLY 2 already-verified, zero-UI-change commits** from `v5/wave1-data-sync-ci` onto a clean branch off `v4.4.2` (`a07777d`):
1. `a8a4497` (`W1A-01 / V5-016`): Dynamic `resolveAcademicPeriodForDate` & `getAllowedHistoryBounds` (`Europe/Kyiv`) — zero D1 migration, zero UI change.
2. `c5fee22` (`W1A-02 / V5-017`): Valid empty Winter Session window caching — zero D1 migration, prevents LNU upstream stampede.
- **Deployment Scope:** Both Vercel frontend (`SW v40`) AND Cloudflare Worker (`uni-schedule-api`), tested on `uni-schedule-staging` + Vercel Preview first, with instant rollback to `dpl_5W74j4uhhYTKmkEZgcDsBe1C8C66` (`SW v39`) and `wrangler rollback`.
- **Owner Authorization Required:** Will NEVER be created, merged, or deployed without explicit owner approval.
