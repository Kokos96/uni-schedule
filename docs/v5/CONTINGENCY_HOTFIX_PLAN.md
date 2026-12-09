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
