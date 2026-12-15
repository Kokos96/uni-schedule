import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AttendanceRecord, Lesson } from '../../src/types';
import {
  isSameAcademicSlot,
  normalizeSubjectForAttendance,
  resolveAttendanceRecordForLesson,
  resolveAttendanceStatusForLesson,
  resolveTargetLessonIdForMutation,
} from '../../src/utils/attendanceResolution';
import {
  computeAttendanceSummary,
  computeSubjectStats,
  filterRecordsBySettings,
  UNRESOLVED_HISTORICAL_SUBJECT,
} from '../../src/utils/attendanceMath';

function makeLesson(overrides: Partial<Lesson>): Lesson {
  return {
    id: 'lnu_live_1',
    order: 5,
    startTime: '15:05',
    endTime: '16:25',
    name: 'Вибрані розділи мови програмування С',
    type: 'Лекція',
    teacherId: 't1',
    classroomId: 'c1',
    weekType: 'both',
    ...overrides,
  };
}

describe('v4.3.3 Unified Historical Attendance Resolution', () => {
  const legacyC = makeLesson({
    id: 'thu_5_c_lec',
    name: 'Вибрані розділи мови програмування C', // Latin C vs Cyrillic С
    order: 5,
    startTime: '15:05',
    type: 'Лекція',
  });
  const liveC = makeLesson({
    id: 'lnu_1ud1t9j_d4_p5_1jhaqkk_all_b',
    name: 'Вибрані розділи мови програмування С', // Cyrillic С
    order: 5,
    startTime: '15:05',
    type: 'Лекція',
  });

  const liveLessonsMap = new Map<string, Lesson>([[liveC.id, liveC]]);
  const fallbackMap = new Map<string, Lesson>([[legacyC.id, legacyC]]);

  it('resolves legacy builtin attendance onto historical live lesson across Sep/Oct/Nov without cross-date leakage', () => {
    const records: AttendanceRecord[] = [
      { lessonId: 'thu_5_c_lec', date: '2026-09-03', status: 'present' },
      { lessonId: 'thu_5_c_lec', date: '2026-10-15', status: 'excused' },
      { lessonId: 'thu_5_c_lec', date: '2026-11-19', status: 'absent' },
    ];

    assert.equal(
      resolveAttendanceStatusForLesson(records, liveC, liveC.id, '2026-09-03', liveLessonsMap, fallbackMap),
      'present'
    );
    assert.equal(
      resolveAttendanceStatusForLesson(records, liveC, liveC.id, '2026-10-15', liveLessonsMap, fallbackMap),
      'excused'
    );
    assert.equal(
      resolveAttendanceStatusForLesson(records, liveC, liveC.id, '2026-11-19', liveLessonsMap, fallbackMap),
      'absent'
    );
    // Different date with no record -> null (never leaks across dates!)
    assert.equal(
      resolveAttendanceStatusForLesson(records, liveC, liveC.id, '2026-11-26', liveLessonsMap, fallbackMap),
      null
    );
  });

  it('prefers exact live lesson ID match over academic identity match', () => {
    const records: AttendanceRecord[] = [
      { lessonId: liveC.id, date: '2026-11-26', status: 'present' },
    ];
    const match = resolveAttendanceRecordForLesson(records, liveC, liveC.id, '2026-11-26', liveLessonsMap, fallbackMap);
    assert.equal(match?.matchKind, 'exact_id');
    assert.equal(match?.record.status, 'present');
  });

  it('NEVER cross-matches two classes of the same subject on different pairs of the same day', () => {
    const pair1Legacy = makeLesson({
      id: 'fri_1_coi_lab',
      name: 'Цифрова обробка інформації',
      order: 1,
      startTime: '08:30',
      type: 'Лабораторна',
      subgroup: 1,
    });
    const pair1Live = makeLesson({
      id: 'lnu_d5_p1_coi_s1',
      name: 'Цифрова обробка інформації',
      order: 1,
      startTime: '08:30',
      type: 'Лабораторна',
      subgroup: 1,
    });
    const pair3Live = makeLesson({
      id: 'lnu_d5_p3_coi_lec',
      name: 'Цифрова обробка інформації',
      order: 3,
      startTime: '11:50',
      type: 'Лекція',
    });

    const lMap = new Map<string, Lesson>([
      [pair1Live.id, pair1Live],
      [pair3Live.id, pair3Live],
    ]);
    const fbMap = new Map<string, Lesson>([[pair1Legacy.id, pair1Legacy]]);
    const records: AttendanceRecord[] = [
      { lessonId: pair1Legacy.id, date: '2026-11-20', status: 'present' },
    ];

    assert.equal(resolveAttendanceStatusForLesson(records, pair1Live, pair1Live.id, '2026-11-20', lMap, fbMap), 'present');
    assert.equal(resolveAttendanceStatusForLesson(records, pair3Live, pair3Live.id, '2026-11-20', lMap, fbMap), null);
  });

  it('NEVER mixes subgroup 1 and subgroup 2 records', () => {
    const sub1Legacy = makeLesson({ id: 'sub1_legacy', order: 2, startTime: '10:10', type: 'Лабораторна', subgroup: 1 });
    const sub2Live = makeLesson({ id: 'sub2_live', order: 2, startTime: '10:10', type: 'Лабораторна', subgroup: 2 });
    assert.equal(isSameAcademicSlot(sub1Legacy, sub2Live), false);

    const records: AttendanceRecord[] = [{ lessonId: 'sub1_legacy', date: '2026-10-08', status: 'absent' }];
    assert.equal(
      resolveAttendanceStatusForLesson(
        records,
        sub2Live,
        sub2Live.id,
        '2026-10-08',
        new Map([[sub2Live.id, sub2Live]]),
        new Map([[sub1Legacy.id, sub1Legacy]])
      ),
      null
    );
  });

  it('mutates the existing logical legacy lessonId on edit to prevent duplicate attendance rows', () => {
    const records: AttendanceRecord[] = [
      { lessonId: 'thu_5_c_lec', date: '2026-11-19', status: 'present' },
    ];
    const targetId = resolveTargetLessonIdForMutation(
      records,
      liveC,
      liveC.id,
      '2026-11-19',
      liveLessonsMap,
      fallbackMap
    );
    assert.equal(targetId, 'thu_5_c_lec');
  });

  it('leaves ambiguous or unknown synthetic records unbound in calendar while preserving them in statistics', () => {
    const dupA = makeLesson({ id: 'dup_a', order: 5, startTime: '15:05', type: 'Лекція' });
    const dupB = makeLesson({ id: 'dup_b', order: 5, startTime: '15:05', type: 'Лекція' });
    const fb = new Map<string, Lesson>([
      ['dup_a', dupA],
      ['dup_b', dupB],
    ]);
    const records: AttendanceRecord[] = [
      { lessonId: 'dup_a', date: '2026-11-19', status: 'present' },
      { lessonId: 'dup_b', date: '2026-11-19', status: 'absent' },
      { lessonId: 'lnu_prod_smoke', date: '2026-11-19', status: 'present' },
    ];

    // >1 matching candidate -> ambiguous -> null in calendar
    assert.equal(resolveAttendanceRecordForLesson(records, liveC, liveC.id, '2026-11-19', liveLessonsMap, fb), null);

    // Statistics still preserves unresolved synthetic/historical records cleanly
    const stats = computeSubjectStats(records, liveLessonsMap, 80, fb);
    assert.ok(stats.some((s) => s.subjectName === UNRESOLVED_HISTORICAL_SUBJECT));
    assert.equal(computeAttendanceSummary(records).totalMarked, 3);
  });

  it('keeps Calendar resolution consistent with filterRecordsBySettings in Statistics and handles homoglyphs', () => {
    assert.equal(
      normalizeSubjectForAttendance('Вибрані розділи мови програмування C'),
      normalizeSubjectForAttendance('Вибрані розділи мови програмування С')
    );

    const records: AttendanceRecord[] = [
      { lessonId: 'thu_5_c_lec', date: '2026-09-10', status: 'present' },
    ];
    const filteredForStats = filterRecordsBySettings(
      records,
      { subgroup: 1, department: 'sp', electiveCourse: 'both' },
      liveLessonsMap,
      fallbackMap
    );
    assert.equal(filteredForStats.length, 1);
    assert.equal(
      resolveAttendanceStatusForLesson(records, liveC, liveC.id, '2026-09-10', liveLessonsMap, fallbackMap),
      filteredForStats[0]!.status
    );
  });
});
