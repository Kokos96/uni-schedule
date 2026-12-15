# UNI SCHEDULE v5.0.0 — UX & ACCESSIBILITY REPORT (`UX_ACCESSIBILITY_REPORT.md`)

- **Date:** `2026-12-08`
- **Findings Closed (`FIXED_LOCAL`):** `V5-033`, `V5-034`, `V5-035`, `V5-036`, `V5-037`, `V5-038` (commit `2cd3586`)
- **Visual Identity Preserved:** Graphite Glass, Desktop B, Christmas Signature Edition, Final Winter Polish splash, and native-like direct-manipulation gestures are 100% preserved.

## 1. Summary of Verified Fixes
- **`V5-033` (Settings Reset Integrity):** `buildResetSettings()` in `src/hooks/useSettings.ts` preserves `scheduleSourceMode`, `universityProfile`, `selectedElectives`, `selectedTrack`, and `selectedParallelGroups` while resetting display/filter defaults — matching the reset modal promise.
- **`V5-034` (Deadlines Live Subjects):** `App.tsx` passes `schedule={scheduleSource.schedule}` into `DeadlinesView`; `getDeadlineSubjectOptions()` extracts subjects from the active group's live schedule instead of hardcoded `ФЕП-33с`.
- **`V5-035` (Instant Swipe-Dismiss Exit):** Both `ModalDrawer` and `PremiumSelect` use `AnimatePresence custom={swipe.wasDismissedBySwipeRef}` with functional `exit` variants + `pointerEvents: 'none'` on exiting overlays, eliminating the ~400ms phantom spring exit & touch block.
- **`V5-036` (Nested Escape & Mobile Focus Trap):** Added shared LIFO `src/utils/overlayStack.ts`; `Escape` routes strictly to the top-most overlay (`PremiumSelect` closes without closing outer `ModalDrawer`), and mobile `PremiumSelect` traps `Tab`/`Shift+Tab` focus inside its dialog.
- **`V5-037` (Complete Device Data Wipe):** `clearRecords()` enqueues delete tombstones via `replaceRecords([])` (preventing attendance resurrection on online reload), and `handleClearAll()` clears `uni_schedule_academic_completions_v1`.
- **`V5-038` (UX/a11y Hygiene):** `SidebarNav` displays accurate labels for `unconfigured` (`Оберіть групу`) and `manual` (`Власний розклад`) modes; `ScheduleView` blocks `ArrowLeft`/`ArrowRight` whenever `hasOpenOverlay()` or inside `[role="radiogroup"]`; `ModalDrawer` close button expanded to `44x44px` (`h-11 w-11`).
