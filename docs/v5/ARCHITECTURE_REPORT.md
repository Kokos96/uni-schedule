# UNI SCHEDULE v5.0.0 — ARCHITECTURE & TECHNICAL DEBT REPORT (`V5.01`)

- **Baselines:** Production `v4.4.2` (`a07777d`) + Safe Migration candidate (`8999fbc`)

## 1. Repository & System Architecture Map

```
[Browser / iOS Standalone PWA]
  ├── React 18 + Vite 5 + Tailwind + Framer Motion (src/)
  │     ├── src/App.tsx (990 LOC prod / 1,160 LOC candidate — top-level orchestrator)
  │     ├── src/hooks/ (17 hooks: settings, scheduleSource, attendance, notes, deadlines, academicCalendar, onlineStatus)
  │     ├── src/services/ (apiClient, attendanceSync, profileSyncQueue, pushClient)
  │     ├── src/integrations/universities/ (LnuAdapter + CP1251/HTML parser + scheduleNormalizer)
  │     └── public/sw.js (SW v39: shell/asset/api caches, push/notificationclick, H01-UPDATE-01/02)
  │
  ├── Hosted on Vercel (https://uni-schedule-opal.vercel.app)
  │
  └── HTTPS JSON API (VITE_API_BASE_URL)
        └── Cloudflare Worker (workers/api/src/ — 12 files, 6,116 LOC)
              ├── Routes: authDevices, profile, universities, attendance, push, releases, academic
              ├── Cron (*/5 * * * *): push/scheduler.ts + push/webPush.ts (RFC 8291/8292)
              └── Cloudflare D1 (uni-schedule-db, 11 SQL migrations, live 7.45 MB)
                    └── Upstream: https://dekanat.lnu.edu.ua/cgi-bin/timetable.cgi (CP1251 HTML)
```

## 2. Core Architectural Problems (Verified)

1. **`App.tsx` God-Component & Entry-Chunk Coupling (`V5-005`, `V5-006`, `V5-038`):**
   - `App.tsx` (990 LOC on `main`, 1,160 LOC on candidate) wires all 17 hooks, 6 tabs, 6 modals, deep links, backup import, and release tracking in one component.
   - Unmemoized return objects from `useScheduleSource` and `useAcademicCalendar` bust `App.tsx` `useMemo`/`useCallback` dependencies on every render (`V5-038`).
   - Static imports of `FirstLaunchOnboarding`, `WhatsNewModal`, `UpdateHistoryModal`, `releases.ts`, seasonal components, and (in `8999fbc`) `NotificationsSettingsSection` + `backup.ts` bloat the entry chunk (`527 kB` -> `570 kB`).
2. **Duplicated Domain Logic Between Frontend & Worker (`V5-018`, `V5-019`, `V5-020`, `V5-023`, `V5-051`):**
   - Parallel-subgroup filtering, homoglyph normalization, semester start dates, and department/elective matching are re-implemented separately in `src/` and `workers/api/src/push/scheduler.ts`.
   - Direct consequence: cancelled lessons dropped in Push but active in UI (`V5-018`), Friday summary bypassing `filterLessonsForPush` (`V5-019`), missing `group_label` in Worker SQL (`V5-019`), and missing homoglyph canonicalization in `profile.ts`/`academic.ts`/`scheduler.ts` (`V5-020`).
   - **Architectural Target:** Extract shared pure domain helpers (`normalizeGroupHomoglyphs`, `resolveAcademicSemester`, `matchesLessonProfile`, `clampClientTimestamp`) into a shared zero-DOM module imported by both `src/` and `workers/api/src/`.
3. **Hardcoded Single-Semester & Legacy `ФЕП-33с` Assumptions (`V5-016`, `V5-033`, `V5-034`, `V5-038`, `V5-051`):**
   - `ACADEMIC_SEMESTERS` hardcodes only `2026-autumn` (`2026-09-01..2026-12-31`), creating a `2027-01-01` date-bomb (`V5-016`).
   - Legacy `ФЕП-33с` leaks remain in `DeadlinesView.tsx` subject picker (`V5-034`), `SidebarNav.tsx:157` onboarding/manual badge (`V5-038`), `useSettings.ts:328` reset fallback (`V5-033`), and `public/offline.html` (`V5-051`).
4. **Uncoordinated Overlay & Gesture Architecture (`V5-035`, `V5-036`):**
   - `ModalDrawer` and `PremiumSelect` attach independent `document` `keydown` listeners (nested `Escape` closes the outer modal), and `useBottomSheetSwipe`'s `wasDismissedBySwipeRef` ref mutation cannot update `<AnimatePresence>` exit transitions before unmount.
5. **Client Sync & Recovery Lifecycle Ordering (`V5-039`, `V5-040`, `V5-041`, `V5-045`):**
   - `useAttendance` passes stale `recordsRef.current` synchronously to `syncAttendanceWithServer` (`V5-041`); `attendanceSync` lacks batch chunking (`V5-040`); `useOnlineStatus` blocks user-confirmed reloads when `!hadControllerAtMount` (`V5-039`); Safe Migration runs crash recovery inside a late `useEffect` after React hydration (`V5-045`).
6. **Version & Catalog Single-Source-of-Truth Drift (`V5-001`, `V5-003`):**
   - Version strings are duplicated in 5 places (`package.json`, `releases.ts`, `backup.ts`, `workers/api/package.json`, `workers/api/src/index.ts:81`).
   - `workers/api/src/routes/releases.ts` hard-couples to live `RELEASES_CATALOG` with no test DI (`V5-001`).

## 3. Dependency Map Highlights
- **Frontend Runtime (`6` deps):** `react`, `react-dom`, `framer-motion`, `@phosphor-icons/react`, `clsx` *(unused)*, `tailwind-merge` *(unused)*.
- **Frontend Dev (`8` deps):** `vite 5.4.21`, `@vitejs/plugin-react`, `typescript 5.6.3`, `tailwindcss 3.4.14`, `autoprefixer`, `postcss`, `@types/react`, `@types/react-dom` — **missing `tsx`** (`V5-004`).
- **Backend (`workers/api`):** `wrangler ^4.0.0`, `@cloudflare/workers-types`, `typescript ^5.6.3` — **missing `package-lock.json`** (`V5-014`).
