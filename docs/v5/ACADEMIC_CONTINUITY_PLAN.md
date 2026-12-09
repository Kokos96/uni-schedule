# Uni Schedule v5.0.0 — Academic Continuity Plan (Updated Post-Wave 5B.3)

- **Updated:** 2026-12-09
- **Production Status:** Frozen at `v4.4.2` (`a07777d`, SW39).
- **Local v5 Status:** `V5-016` **`VERIFIED_FIXED_LOCAL`** (`166274c`); `V5-017` **`FIXED_LOCAL_AWAITING_REVERIFICATION`** (`166274c` + `31940e3`).
- **Milestones:**
  - **`2026-12-22`:** Staging readiness review (13 days remaining).
  - **`2026-12-27`:** Contingency hotfix Go/No-Go decision ([CONTINGENCY_HOTFIX_PLAN.md](./CONTINGENCY_HOTFIX_PLAN.md)).
  - **`2027-01-01`:** Potential rollover defect on unpatched `v4.4.2`.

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
