import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  __setAttendanceSyncRunnerForTest,
  syncAttendanceWithServer,
  type AttendanceSyncResult,
} from '../../src/services/attendanceSync';
import { isEligibleIphonePwaDevice } from '../../src/utils/viewportCapability';
import type { AttendanceRecord } from '../../src/types';

test('W5B1-D (V5-055): Attendance sync single-flight coalesces 2, 10, and 100 concurrent calls with 0 parallel runs', async (t) => {
  const makeRec = (id: string): AttendanceRecord => ({
    lessonId: id,
    date: '2026-12-09',
    status: 'present',
    updatedAt: '2026-12-09T10:00:00.000Z',
  });

  await t.test('2, 10, and 100 concurrent calls execute at most 1 active + 1 coalesced follow-up wave, never in parallel', async () => {
    for (const N of [2, 10, 100]) {
      let inFlight = 0;
      let maxConcurrent = 0;
      let totalRuns = 0;
      const seenLastPayloadIds: string[] = [];

      __setAttendanceSyncRunnerForTest(async (recs): Promise<AttendanceSyncResult> => {
        totalRuns += 1;
        inFlight += 1;
        maxConcurrent = Math.max(maxConcurrent, inFlight);
        seenLastPayloadIds.push(recs[recs.length - 1]?.lessonId ?? 'empty');
        await new Promise((r) => setTimeout(r, 15));
        inFlight -= 1;
        return {
          synced: true,
          records: [...recs],
          remoteRecords: [],
          remainingQueue: [],
        };
      });

      try {
        const calls = Array.from({ length: N }, (_, idx) =>
          syncAttendanceWithServer([makeRec(`lesson-${idx}`)])
        );
        const results = await Promise.all(calls);
        assert.equal(results.length, N);
        assert.equal(maxConcurrent, 1, `N=${N}: parallel runAttendanceSync detected!`);
        assert.equal(totalRuns, 2, `N=${N}: expected 1 active + 1 coalesced follow-up`);
        assert.equal(seenLastPayloadIds[0], 'lesson-0');
        assert.equal(seenLastPayloadIds[1], `lesson-${N - 1}`);
      } finally {
        __setAttendanceSyncRunnerForTest(null);
      }
    }
  });

  await t.test('failed active sync still runs coalesced follow-up retry cleanly and clears in-flight state', async () => {
    let runCount = 0;
    __setAttendanceSyncRunnerForTest(async (recs): Promise<AttendanceSyncResult> => {
      runCount += 1;
      await new Promise((r) => setTimeout(r, 10));
      if (runCount === 1) {
        throw new Error('Simulated transient network drop');
      }
      return {
        synced: true,
        records: [...recs],
        remoteRecords: [],
        remainingQueue: [],
      };
    });

    try {
      const p1 = syncAttendanceWithServer([makeRec('first')]).catch(() => ({
        synced: false,
        records: [],
        remoteRecords: [],
        remainingQueue: [],
      }));
      const p2 = syncAttendanceWithServer([makeRec('retry-latest')]);
      const [r1, r2] = await Promise.all([p1, p2]);
      assert.equal(r1.synced, false);
      assert.equal(r2.synced, true);
      assert.equal(r2.records[0]?.lessonId, 'retry-latest');
      assert.equal(runCount, 2);

      // Next call after settlement starts fresh wave
      const r3 = await syncAttendanceWithServer([makeRec('after-settle')]);
      assert.equal(r3.synced, true);
      assert.equal(runCount, 3);
    } finally {
      __setAttendanceSyncRunnerForTest(null);
    }
  });

  await t.test('Clear All / Import during active sync delivers empty/imported snapshot in follow-up wave', async () => {
    const snapshots: number[] = [];
    __setAttendanceSyncRunnerForTest(async (recs): Promise<AttendanceSyncResult> => {
      snapshots.push(recs.length);
      await new Promise((r) => setTimeout(r, 12));
      return { synced: true, records: [...recs], remoteRecords: [], remainingQueue: [] };
    });
    try {
      const pSync = syncAttendanceWithServer([makeRec('a'), makeRec('b')]);
      const pClear = syncAttendanceWithServer([]); // Clear All during sync
      await Promise.all([pSync, pClear]);
      assert.deepEqual(snapshots, [2, 0]);
    } finally {
      __setAttendanceSyncRunnerForTest(null);
    }
  });
});

test('W5B1-E (V5-037): Clear All clears academicCompletions via hook and aligns confirmation dialog copy', () => {
  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.match(appSrc, /academicCalendar\.replaceCompletions\(\{\}\)/);
  assert.equal(
    appSrc.includes("window.localStorage.removeItem('uni_schedule_academic_completions_v1')"),
    false,
    'handleClearAll must use academicCalendar.replaceCompletions({}) instead of raw localStorage.removeItem'
  );

  const backupSectionSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/settings/BackupSection.tsx'),
    'utf8'
  );
  assert.match(backupSectionSrc, /відмітки\s+сесії/);
  assert.match(backupSectionSrc, /clear-local-data-btn/);
  assert.match(backupSectionSrc, /clear-account-synced-btn/);
  assert.match(backupSectionSrc, /ВИДАЛИТИ/);
  assert.match(backupSectionSrc, /Профіль\s+групи та налаштування залишаються без змін/);
});

test('W5B1-F (V5-046): isEligibleIphonePwaDevice excludes iPad, iPadOS MacIntel, and >=700px tablets while keeping iPhone', () => {
  // iPhone 15 Pro (393x852) -> eligible
  assert.equal(
    isEligibleIphonePwaDevice({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
      platform: 'iPhone',
      maxTouchPoints: 5,
      screenWidth: 393,
      screenHeight: 852,
    }),
    true
  );

  // Explicit iPad UA -> excluded
  assert.equal(
    isEligibleIphonePwaDevice({
      userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
      platform: 'iPad',
      maxTouchPoints: 5,
      screenWidth: 820,
      screenHeight: 1180,
    }),
    false
  );

  // iPadOS Desktop-mode (MacIntel + maxTouchPoints > 1) -> excluded
  assert.equal(
    isEligibleIphonePwaDevice({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 5,
      screenWidth: 1024,
      screenHeight: 1366,
    }),
    false
  );

  // Hypothetical spoofed iPhone UA on tablet geometry (shortEdge >= 700) -> excluded
  assert.equal(
    isEligibleIphonePwaDevice({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
      platform: 'iPhone',
      maxTouchPoints: 5,
      screenWidth: 744,
      screenHeight: 1133,
    }),
    false
  );

  // Verify bounded timer polling and hidden-document stop in viewportCapability.ts
  const vcSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/utils/viewportCapability.ts'),
    'utf8'
  );
  assert.match(vcSrc, /MAX_TRANSIENT_RECHECKS/);
  assert.match(vcSrc, /sample\.documentVisible &&/);
  assert.match(vcSrc, /!sample\.hasFocusedTextInput &&/);
});
