# Wave 5B.3 — Academic Calendar & Empty-Window Regression Report (`V5-016`, `V5-017`)

- **Updated:** 2026-12-09
- **Commits:** `166274c` (frontend 2027 backfill & empty-slice persistence), `31940e3` (backend empty-slice `coveredFrom`/`coveredTo` fix caught by independent reviewer `e61900ca`).
- **Root Causes Closed:**
  1. `V5-016`: `resolveHistoryChunkForDate` (`src/utils/academicCalendar.ts:405-438`) defaulted to `CURRENT_ACADEMIC_SEMESTER` (`endDate: '2026-12-31'`), and `useScheduleSource.ts:508,604` used local `formatIsoDate(new Date())` instead of `getKyivIsoDate()`. Now derives bounds dynamically from `getAllowedHistoryBounds(todayIso)` in Europe/Kyiv timezone.
  2. `V5-017`: `useScheduleSource.ts:413` now passes `allowEmptySlice: isConfirmedEmpty` to `writeCachedSchedule()`, AND `workers/api/src/routes/universities.ts:724-725` returns the actual empty slice `[fresh.coveredFrom, fresh.coveredTo]` (keeping `historyAvailableFrom: mergedEmptyFrom`) so cached autumn lessons (`2026-09-01..2026-12-20`) are preserved instead of wiped.
- **Deterministic Tests Verified (`tests/unit/w5b3AcademicContinuity.test.ts`):** `2026-12-31`, `2027-01-01`, `2027-01-02`, Kyiv UTC+2 midnight (`2026-12-31T22:30:00Z -> 2027-01-01`), unknown future semester (`2027-09-15`), confirmed empty Winter Session merge + `shouldRefreshSchedule === false`, unconfirmed empty rejection, and wide-empty wipe guard.
- **Wave 5C / U59 Intersection Note:** `V5-016`/`V5-017` stabilize schedule history & empty windows, NOT faculty exam/credit ingestion — Wave 5C (`U59`) remains strictly deferred and NOT completed.
