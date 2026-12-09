# Wave 5B.1 — Attendance Sync Single-Flight Report (`V5-055`)

- **Updated:** 2026-12-09
- **Commit:** `719cd7d`
- **Implementation:** `src/services/attendanceSync.ts:255-320,401-415`
  - Single `activeAttendanceSyncPromise` + at most ONE coalesced `pendingFollowUpPromise` holding the latest `pendingFollowUpRecords`.
  - Generation guard (`activeSyncGeneration`) + mid-flight auth identity check (`getStoredDeviceAuth()` comparing `userId` & `deviceId`) prevents stale responses from overwriting storage after identity switch.
- **Verification (`tests/unit/w5b1SingleFlightClearAllViewport.test.ts` + independent reviewer microtask probe):**
  - `N = 2`, `10`, `100` concurrent calls → **`maxConcurrent === 1`**, exactly `2` sequential waves (`1` active + `1` coalesced follow-up with latest payload).
  - Failed active sync → follow-up retry still executes cleanly and clears in-flight state.
  - Clear All / Import during active sync → follow-up wave delivers the new empty/imported snapshot.
- **Scope Boundary:** Single-flight guarantees serialization within one JS browsing context; cross-tab / cross-device conflict resolution continues to rely on LWW timestamps + per-batch server ACK.
