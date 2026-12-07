# UNI SCHEDULE v5.0.0 — REMAINING AUDIT COVERAGE BACKLOG

- **Baseline Reference:** [COVERAGE_MATRIX.md](./COVERAGE_MATRIX.md) (`312` tracked files on `a07777d`; `134` fully reviewed, `7` partially reviewed, `161` automated scan only, `10` binary excluded).
- **Policy:** Coverage percentages are **NOT** inflated without genuine manual review. Every file directly modified in Wave 1A (`academicCalendar.ts`, `universities.ts`, `useScheduleSource.ts`, `scheduleNormalizer.ts`, `schedule.ts`, `scheduler.ts`, `profile.ts`, `academic.ts`, `useOnlineStatus.ts`, `attendanceSync.ts`, `useAttendance.ts`, `releases.ts`) was already in the `REVIEWED` set and re-verified line-by-line during implementation.

## 1. Remaining Partially Reviewed Production Files (`6` files)
1. `src/data/releases.ts` (lines 231–514 historical entries not manually read in full)
2. `src/components/schedule/WeekGridSection.tsx` (lines 101–170)
3. `src/components/teachers/TeachersList.tsx`
4. `src/components/classrooms/ClassroomsList.tsx`
5. `src/components/stats/AttendanceTrends.tsx`
6. `src/components/seasonal/ChristmasMagicSplash.tsx` (+ `SnowfallCanvas.tsx`, `WinterDecorations.tsx`)

## 2. Automated-Scan-Only First-Party Production Files (`31` files — to review before Gate G4 Re-Audit)
- Presentational/UI sub-components in `src/components/` (`ui/`, `schedule/`, `stats/`, `directory/`, `settings/`, `seasonal/`, `deadlines/`, `notes/`) and static JSON fixtures (`src/data/schedule.json`, `src/data/teachers.json`, `src/data/classrooms.json`), plus `src/constants/`, `src/utils/releaseTracking.ts`.
- All 31 files passed TypeScript strict check and `npm run lint:static` (0 unsafe DOM sinks, 0 `any`, 0 `@ts-ignore`, 0 `console.log`). Full manual pass scheduled during Wave 3 (`V5.08`) & Gate G4 (`V5.11`).

## 3. Safe Migration Candidate Remaining Test Coverage
- `tests/unit/h01SafeMigration.test.ts` (`590` LOC, `PARTIALLY REVIEWED` — executed 18/18 PASS on `8999fbc`; full line-by-line review scheduled in Wave 3 when addressing `V5-045`–`V5-048` and `V5-013`).

## 4. Unverified Live Infrastructure Areas (Read-Only Limitations)
- GitHub branch protection rules on `main` (`NOT VERIFIED` — `gh` CLI absent in WSL).
- Live Cloudflare Workers analytics/billing & `uni-schedule-staging` runtime HTTP health (`NOT VERIFIED`).
- Live production D1 table-level row counts (`NOT VERIFIED` — intentionally not queried during freeze; total size `7.45 MB` verified).
- Physical iOS Safari & Standalone PWA runtime verification (`NOT VERIFIED` — scheduled for Gate G5).
