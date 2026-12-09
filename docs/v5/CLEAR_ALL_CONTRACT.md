# Wave 5B.1 — Clear All Product Contract (`V5-037`)

- **Updated:** 2026-12-09
- **Commit:** `719cd7d`

## Canonical Behavior & Dialog Alignment
- **Deleted Scope:**
  1. **Attendance records (`uni_schedule_attendance_v1`):** cleared locally via `clearRecords()` (`replaceRecords([])`) + delete tombstones enqueued to prevent server resurrection.
  2. **Academic session completions (`uni_schedule_academic_completions_v1`):** cleared immediately in React state & storage via `academicCalendar.replaceCompletions({})` + `completed: false` delete tombstones enqueued in `uni_schedule_academic_pending_sync_v1`.
  3. **Notes (`uni_schedule_notes_v1`) & Deadlines (`uni_schedule_deadlines_v1`):** cleared locally in browser storage and React state.
- **Preserved Scope (NOT deleted):** University profile, group/subgroup/electives/track settings, theme/seasonal preferences, device authentication identity, and push subscription identity.
- **Confirmation Dialog Alignment (`src/components/settings/BackupSection.tsx:711-718`):** Explicitly lists attendance count, academic session completions count (`відмітки сесії`), notes count, deadlines count, clarifies that attendance & session completion clearing syncs to the linked account so deleted data does not return on reload, and confirms profile & settings remain intact.
- **Browser E2E Proof:** `w5b1_browser_e2e.py` verified updated dialog copy, empty `uni_schedule_attendance_v1` & `uni_schedule_academic_completions_v1`, and `completed: false` tombstone in `uni_schedule_academic_pending_sync_v1`.
