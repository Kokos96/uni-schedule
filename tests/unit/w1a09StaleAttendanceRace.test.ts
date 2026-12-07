import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  mergeAttendanceWithRemote,
  type AttendanceMutation,
  type RemoteAttendanceRecord,
} from '../../src/services/attendanceSync';
import type { AttendanceRecord } from '../../src/types';

describe('W1A-09 (V5-041): Stale Attendance State & Concurrent Sync Race Regression', () => {
  it('preserves a newly toggled/imported local record when sync resolves against latest state instead of stale pre-flight snapshot', () => {
    // Pre-flight state had only L1
    const staleSnapshot: AttendanceRecord[] = [
      { lessonId: 'L1', date: '2026-12-01', status: 'present', updatedAt: '2026-12-01T09:00:00.000Z' },
    ];
    // While sync was in flight, user imported/toggled L2 locally (and L2 is in latest React state)
    const latestState: AttendanceRecord[] = [
      ...staleSnapshot,
      { lessonId: 'L2', date: '2026-12-02', status: 'excused', updatedAt: '2026-12-02T10:00:00.000Z' },
    ];
    // Server only knew about L1 (returns L1, does not include L2 yet)
    const remoteRecords: RemoteAttendanceRecord[] = [
      { lessonId: 'L1', lessonDate: '2026-12-01', status: 'attended', updatedAt: '2026-12-01T09:00:00.000Z', serverVersion: 2 },
    ];
    // Even if L2 was already dequeued or still pending, merging against latestState preserves L2!
    const remainingQueue: AttendanceMutation[] = [];

    const wrongStaleMerge = mergeAttendanceWithRemote(staleSnapshot, remoteRecords, remainingQueue);
    assert.equal(wrongStaleMerge.length, 1, 'Demonstrates why merging against staleSnapshot loses L2');

    const safeLatestMerge = mergeAttendanceWithRemote(latestState, remoteRecords, remainingQueue);
    assert.equal(safeLatestMerge.length, 2, 'Merging against latest React state preserves L2');
    assert.ok(safeLatestMerge.some((r) => r.lessonId === 'L2' && r.status === 'excused'));
  });

  it('keeps newer local pending mutation over older remote record during concurrent toggle', () => {
    const latestState: AttendanceRecord[] = [
      { lessonId: 'L1', date: '2026-12-01', status: 'absent', updatedAt: '2026-12-01T12:00:00.000Z' },
    ];
    const remoteRecords: RemoteAttendanceRecord[] = [
      { lessonId: 'L1', lessonDate: '2026-12-01', status: 'attended', updatedAt: '2026-12-01T10:00:00.000Z', serverVersion: 3 },
    ];
    const remainingQueue: AttendanceMutation[] = [
      { lessonId: 'L1', lessonDate: '2026-12-01', status: 'absent', updatedAt: '2026-12-01T12:00:00.000Z' },
    ];

    const merged = mergeAttendanceWithRemote(latestState, remoteRecords, remainingQueue);
    assert.equal(merged.length, 1);
    assert.equal(merged[0]?.status, 'absent', 'Newer local pending toggle must win over older remote response');
  });
});
