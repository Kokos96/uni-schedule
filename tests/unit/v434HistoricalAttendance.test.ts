import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AttendanceRecord, Lesson } from '../../src/types';
import {
  getHistoricalAttendanceEntriesForDate,
  resolveAttendanceStatusForLesson,
  resolveTargetLessonIdForMutation,
} from '../../src/utils/attendanceResolution';
import { computeAttendanceSummary, computeSubjectStats, filterRecordsBySettings, UNRESOLVED_HISTORICAL_SUBJECT } from '../../src/utils/attendanceMath';

const legacy: Lesson = {
  id: 'thu_5_c_lec', order: 5, startTime: '15:05', endTime: '16:25',
  name: 'Вибрані розділи мови програмування C', type: 'Лекція',
  teacherId: 'old_teacher', classroomId: 'old_room', weekType: 'both',
};
const official: Lesson = { ...legacy, id: 'lnu_live', name: 'Вибрані розділи мови програмування С' };
const fallback = new Map([[legacy.id, legacy]]);
const live = new Map([[official.id, official]]);

describe('v4.3.4 saved historical attendance visibility', () => {
  it('does not duplicate exact or compatible marks in archived view', () => {
    const records: AttendanceRecord[] = [{ lessonId: legacy.id, date: '2026-09-03', status: 'present' }];
    assert.equal(resolveAttendanceStatusForLesson(records, official, official.id, '2026-09-03', live, fallback), 'present');
    assert.deepEqual(getHistoricalAttendanceEntriesForDate(records, '2026-09-03', [official], live, fallback, { builtinGroupVerified: true }), []);
  });

  it('shows an old saved record with verified descriptor when no official lesson matches', () => {
    const records: AttendanceRecord[] = [{ lessonId: legacy.id, date: '2026-09-10', status: 'absent' }];
    const entries = getHistoricalAttendanceEntriesForDate(records, '2026-09-10', [], live, fallback, { builtinGroupVerified: true });
    assert.equal(entries.length, 1);
    assert.equal(entries[0]?.archivedLesson?.name, legacy.name);
    assert.equal(entries[0]?.record.lessonId, legacy.id);
    assert.equal(resolveTargetLessonIdForMutation(records, entries[0]?.archivedLesson, legacy.id, '2026-09-10', live, fallback), legacy.id);
    assert.equal(computeAttendanceSummary(records).totalMarked, 1);
  });

  it('keeps unknown and foreign-group records visible without an attributed lesson', () => {
    const records: AttendanceRecord[] = [
      { lessonId: legacy.id, date: '2026-09-10', status: 'excused' },
      { lessonId: 'unknown_original_id', date: '2026-09-10', status: 'absent' },
    ];
    const entries = getHistoricalAttendanceEntriesForDate(records, '2026-09-10', [], live, fallback, { builtinGroupVerified: false });
    assert.equal(entries.length, 2);
    assert.ok(entries.every((entry) => entry.archivedLesson === undefined));
    assert.equal(entries[0]?.record.date, '2026-09-10');
  });

  it('keeps a conflicting subgroup record saved without attaching it to this subgroup', () => {
    const sub1 = { ...legacy, id: 'subgroup_1_old', subgroup: 1 as const };
    const record: AttendanceRecord = { lessonId: sub1.id, date: '2026-09-10', status: 'present' };
    const entries = getHistoricalAttendanceEntriesForDate(
      [record], record.date, [], live, new Map([[sub1.id, sub1]]),
      { builtinGroupVerified: true, selectedSubgroup: 2 }
    );
    assert.equal(entries.length, 1);
    assert.equal(entries[0]?.archivedLesson, undefined);
  });

  it('does not silently attribute bundled records to a different group in statistics', () => {
    const record: AttendanceRecord = { lessonId: legacy.id, date: '2026-09-10', status: 'present' };
    const empty = new Map<string, Lesson>();
    const settings = { subgroup: 1 as const, department: 'sp' as const, electiveCourse: 'both' as const };
    assert.deepEqual(filterRecordsBySettings([record], settings, empty, empty), []);
    const stats = computeSubjectStats([record], empty, 80, empty);
    assert.equal(stats[0]?.subjectName, UNRESOLVED_HISTORICAL_SUBJECT);
    assert.equal(stats[0]?.totalMarked, 1);
  });

  it('does not bind conflicting same-slot records to one official lesson', () => {
    const other = { ...legacy, id: 'other_historical_id' };
    const records: AttendanceRecord[] = [
      { lessonId: legacy.id, date: '2026-09-03', status: 'present' },
      { lessonId: other.id, date: '2026-09-03', status: 'absent' },
    ];
    const entries = getHistoricalAttendanceEntriesForDate(records, '2026-09-03', [official], live, new Map([...fallback, [other.id, other]]), { builtinGroupVerified: true });
    assert.equal(entries.length, 2);
    assert.equal(computeAttendanceSummary(records).totalMarked, 2);
  });
});
