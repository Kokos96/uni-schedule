# Wave 5 — Independent Architecture & Refactoring Review

- **Updated:** 2026-12-08
- **Auditor:** Independent Frontend & Architecture Auditor (`d28dc44d`).

## Honest Assessment of Wave 4 Refactoring Scale
Wave 4 achieved genuine **bundle code-splitting and dependency decoupling** (`events.ts`, `backupMerge.ts`, `releaseMeta.ts`, `meta.ts`, `AcademicSessionSheet.tsx`, lazy modals/seasonal layers), cutting the startup entry chunk by `-31.6%` vs Wave 3 (`-25.0%` vs Production `v4.4.2`).

**However, code splitting is NOT a complete structural architecture refactor:**
1. **`src/App.tsx` remains a 1,219-LOC God Component (`V5-060`):** Still combines 12+ hooks, release hydration, SW deep-link listener, 185-LOC `applyBackupImport` (`App.tsx:614-798`), legacy ФЕП-33с migration, attendance resolution, week grid construction, and all 5 views + 3 modals.
2. **Unmemoized Hook Return Objects (`V5-038`):** `useScheduleSource`, `useAcademicCalendar`, `useAttendance`, and `useSettings` return fresh object literals on every render, invalidating downstream `useMemo`/`useCallback` dependencies.
3. **State Updaters With Side Effects (`V5-038`):** `App.tsx:544-548` calls `setTabDirection` inside `setActiveTab`; `useAcademicCalendar.ts` calls `readStorage`/`writeStorage` inside `setCompletions`.
4. **Incomplete `LazyMotion` Migration (`V5-005`):** 12 components still import full `motion` directly from `framer-motion` instead of `m`, preventing `motion-vendor` (`129.18 kB`) from shrinking.
5. **Dual-Layer Gaps Found:** Backup Replace settings leak (`V5-048`), Backup Merge v1 timestamp stomp (`V5-044`), Clear All academic completion resurrection (`V5-037`), failed startup rollback safe-mode gap (`V5-052`), and lazy `releases` deep-link race (`V5-054`).
