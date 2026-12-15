# Uni Schedule — Isolated Academic Continuity Contingency Hotfix Plan (`v4.4.2` -> `v4.4.3-hotfix` Candidate)

- **Updated:** 2026-12-09
- **Purpose:** Emergency fallback ONLY if full `v5.0.0` is not ready for production before **`2026-12-27`** (ahead of the **`2027-01-01`** calendar rollover risk on frozen `v4.4.2` `a07777d`). **NOT published automatically.**
- **Isolation Assessment:** **FEASIBLE & CLEANLY ISOLATABLE** on top of `v4.4.2` (`a07777d`) without pulling Safe Migration, Backup v3, or unrelated v5 refactors.
- **Exact Cherry-Pick / Minimal Patch Scope:**
  1. `src/utils/academicCalendar.ts` (`getAllowedHistoryBounds`, `isDateWithinCurrentSemester`, `resolveHistoryChunkForDate` from Wave 1A + `166274c`).
  2. `src/hooks/useScheduleSource.ts` (`getKyivIsoDate()` + `{ allowEmptySlice: isConfirmedEmpty }` from `166274c`).
  3. `workers/api/src/routes/universities.ts` (valid empty-window caching + `coveredFrom: fresh.coveredFrom` / `coveredTo: fresh.coveredTo` from Wave 1A + `31940e3`).
  4. `tests/unit/w5b3AcademicContinuity.test.ts` + `workers/api/tests/w1a02WinterEmptyCache.test.ts`.
- **Compatibility:** Zero D1 schema migrations required; zero PWA identity change; backward compatible with `v4.4.2` clients and `SW39` (bump to `SW40` on release).
- **Go / No-Go Criteria (Decision Date `2026-12-27`):**
  - **GO for Hotfix:** Full `v5.0.0` has not cleared staging/physical QA by `2026-12-27` AND Owner explicitly authorizes isolated hotfix branch `hotfix/v4.4.3-academic-2027`.
  - **NO-GO for Hotfix:** Full `v5.0.0` passes staging + physical QA on schedule (`2026-12-22..26`).
- **Rollback Plan:** Revert frontend to `v4.4.2` (`a07777d`, SW39) and Worker to prior production deployment (`wrangler rollback`); zero D1 DDL changes to undo.

## Wave 5B.2 — Verified Standalone Contingency Hotfix Candidate

- **Local Branch:** `hotfix/v4.4.3-academic-2027` (created directly from frozen production `v4.4.2` / `a07777d79de0237aa612c121e30f8ec1362fe118`)
- **Exact Verified HEAD SHA:** `480868380ad73c6dad6383765b060ac95e6e787a`
- **Status:** **LOCAL CANDIDATE TESTED & READY — NOT PUSHED / NOT PUBLISHED**
- **Included Commits (ONLY `V5-016` + `V5-017`):**
  1. `c237991` — dynamic academic period bounds (eliminates `2027-01-01` date bomb)
  2. `4039a64` — confirmed valid empty winter window caching (prevents stampede)
  3. `0965a69` — 2027 history backfill & empty window continuity
  4. `75df5f5` — return actual empty slice `coveredFrom`/`coveredTo` to preserve autumn history
  5. `4808683` — `w1a02WinterCache.test.ts` assertions
- **Scope Isolation:** Touches ONLY 3 production files (`src/utils/academicCalendar.ts`, `src/hooks/useScheduleSource.ts`, `workers/api/src/routes/universities.ts`) + 3 test files. **ZERO** Backup v3, **ZERO** D1 schema migrations, **ZERO** SW39 changes.
- **Verification:** `tsc --noEmit` (frontend + backend) PASS; academic & winter cache tests PASS.
- **Key Dates:** `2026-12-22` (Staging Readiness Review) -> `2026-12-27` (Contingency Go/No-Go) -> `2027-01-01` (Calendar boundary).
- **Rollback Plan:** Instant Vercel deployment rollback + `wrangler rollback` back to `v4.4.2` (`a07777d` / `dpl_5W74j4uhhYTKmkEZgcDsBe1C8C66`, zero D1 schema changes).

## Wave 5B.4 — Contingency Hotfix Gap-Guard Update (`b25c37c`)

- **Branch:** `hotfix/v4.4.3-academic-2027`
- **Previous Checkpoint (Preserved as Parent):** `480868380ad73c6dad6383765b060ac95e6e787a`
- **Updated Verified HEAD SHA:** `b25c37c96575b677b0d26c6544d71150af0c3436`
- **Delta:** Added ONLY the minimal 17-line `V5-017` disjoint empty-window coverage gap guard to `workers/api/src/routes/universities.ts` (zero unrelated v5 changes, zero D1 migrations, zero Backup v3, zero SW39 changes).
- **Verification:** `tsc --noEmit` (FE + BE) PASS; academic & winter cache tests 7/7 PASS. **NOT PUBLISHED.**
