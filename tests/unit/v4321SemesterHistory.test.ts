import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CURRENT_ACADEMIC_SEMESTER,
  getMonthlyHistoryChunks,
  isDateWithinCurrentSemester,
  resolveHistoryChunkForDate,
} from '../../src/utils/academicCalendar';
import {
  getScheduleCoveredRanges,
  isDateInScheduleCoverage,
  mergeScheduleHistory,
} from '../../src/hooks/scheduleCache';
import type { NormalizedSchedule } from '../../src/integrations/universities/types';
import { filterRecordsBySettings } from '../../src/utils/attendanceMath';
import { lessonsMap } from '../../src/utils/schedule';
import { compareSemver, isValidSemver } from '../../src/data/releases';

function makeSchedule(
  groupId: string,
  facultyId: string,
  coveredFrom: string,
  coveredTo: string,
  lessons: NormalizedSchedule['lessons']
): NormalizedSchedule {
  return {
    universityId: 'lnu',
    universityName: 'ЛНУ',
    facultyId,
    groupId,
    groupName: groupId,
    fetchedAt: '2026-11-29T12:00:00.000Z',
    sourceType: 'dated',
    coveredFrom,
    coveredTo,
    lessons,
    warnings: [],
  };
}

test('academicCalendar splits Sep-Nov into newest-first monthly chunks and enforces semester bounds', () => {
  const chunks = getMonthlyHistoryChunks('2026-09-01', '2026-11-22');
  assert.deepEqual(
    chunks.map((c) => [c.from, c.to]),
    [
      ['2026-11-01', '2026-11-22'],
      ['2026-10-01', '2026-10-31'],
      ['2026-09-01', '2026-09-30'],
    ]
  );

  // Clamps upper bound strictly before active coveredFrom
  const novChunk = resolveHistoryChunkForDate('2026-11-10', '2026-11-23', '2026-11-29');
  assert.deepEqual(novChunk && [novChunk.from, novChunk.to], ['2026-11-01', '2026-11-22']);

  // Rejects dates outside semester bounds (< 2026-09-01 or future > today)
  assert.equal(isDateWithinCurrentSemester('2026-08-31'), false);
  assert.equal(isDateWithinCurrentSemester('2026-09-01'), true);
  assert.equal(isDateWithinCurrentSemester('2026-12-31'), true);
  assert.equal(resolveHistoryChunkForDate('2026-08-15', '2026-11-23', '2026-11-29'), null);
  assert.equal(resolveHistoryChunkForDate('2026-12-05', '2026-11-23', '2026-11-29'), null);
  assert.equal(CURRENT_ACADEMIC_SEMESTER.startDate, '2026-09-01');
});

test('mergeScheduleHistory supports Sep/Oct/Nov progressive backfill, disjoint gaps, free days, idempotency, and regular sync after backfill', () => {
  const activeNov = makeSchedule('ФЕП-33с', '1005', '2026-11-23', '2026-12-13', [
    {
      id: 'lnu_active_1',
      date: '2026-11-26',
      dayOfWeek: 4,
      number: 1,
      startTime: '08:30',
      endTime: '09:50',
      subject: 'Актуальна пара',
      lessonType: 'Лекція',
      universityId: 'lnu',
    },
  ]);

  // 1. User jumps directly to September (October NOT yet fetched -> honest gap!)
  const sepSlice = makeSchedule('ФЕП-33с', '1005', '2026-09-01', '2026-09-30', [
    {
      id: 'lnu_sep_1',
      date: '2026-09-02',
      dayOfWeek: 3,
      number: 2,
      startTime: '10:10',
      endTime: '11:30',
      subject: 'Вереснева пара',
      lessonType: 'Лекція',
      universityId: 'lnu',
    },
  ]);
  const withSep = mergeScheduleHistory(activeNov, sepSlice, { allowEmptySlice: true });
  assert.equal(isDateInScheduleCoverage(withSep, '2026-09-02'), true);
  assert.equal(isDateInScheduleCoverage(withSep, '2026-09-15'), true, 'Confirmed free day in Sep is covered');
  assert.equal(isDateInScheduleCoverage(withSep, '2026-10-15'), false, 'Unfetched Oct gap MUST stay uncovered');
  assert.equal(isDateInScheduleCoverage(withSep, '2026-11-26'), true, 'Active window stays covered');
  assert.equal(getScheduleCoveredRanges(withSep).length, 2);

  // 2. Load Oct (empty confirmed holiday slice) + Nov 1..22 -> contiguous single range 2026-09-01..2026-12-13!
  const octEmpty = makeSchedule('ФЕП-33с', '1005', '2026-10-01', '2026-10-31', []);
  const novEarly = makeSchedule('ФЕП-33с', '1005', '2026-11-01', '2026-11-22', [
    {
      id: 'lnu_nov_1',
      date: '2026-11-10',
      dayOfWeek: 2,
      number: 1,
      startTime: '08:30',
      endTime: '09:50',
      subject: 'Листопадова пара',
      lessonType: 'Практична',
      universityId: 'lnu',
    },
  ]);
  const withOct = mergeScheduleHistory(withSep, octEmpty, { allowEmptySlice: true });
  const fullSem = mergeScheduleHistory(withOct, novEarly, { allowEmptySlice: true });
  assert.deepEqual(getScheduleCoveredRanges(fullSem), [{ from: '2026-09-01', to: '2026-12-13' }]);
  assert.equal(fullSem.coveredFrom, '2026-09-01');
  assert.equal(fullSem.coveredTo, '2026-12-13');
  assert.equal(fullSem.lessons.length, 3);

  // 3. Repeated backfill is idempotent (0 duplicates)
  const repeated = mergeScheduleHistory(fullSem, sepSlice, { allowEmptySlice: true });
  assert.equal(repeated.lessons.length, 3);

  // 4. Regular active rolling sync AFTER backfill preserves all Sep/Oct/Nov history!
  const regularSync = makeSchedule('ФЕП-33с', '1005', '2026-11-26', '2026-12-16', [
    {
      id: 'lnu_active_1',
      date: '2026-11-26',
      dayOfWeek: 4,
      number: 1,
      startTime: '08:30',
      endTime: '09:50',
      subject: 'Оновлена актуальна пара',
      lessonType: 'Лекція',
      universityId: 'lnu',
    },
  ]);
  const afterRegularSync = mergeScheduleHistory(repeated, regularSync);
  assert.equal(afterRegularSync.coveredFrom, '2026-09-01');
  assert.equal(afterRegularSync.coveredTo, '2026-12-16');
  assert.equal(afterRegularSync.lessons.some((l) => l.id === 'lnu_sep_1'), true);
  assert.equal(afterRegularSync.lessons.some((l) => l.id === 'lnu_nov_1'), true);
  assert.equal(
    afterRegularSync.lessons.find((l) => l.id === 'lnu_active_1')?.subject,
    'Оновлена актуальна пара'
  );
});

test('profile switch isolates schedules across different faculties/groups and attendance remains intact', () => {
  const fep = makeSchedule('ФЕП-33с', '1005', '2026-09-01', '2026-12-13', [
    {
      id: 'lnu_fep_sep',
      date: '2026-09-05',
      dayOfWeek: 6,
      number: 1,
      startTime: '08:30',
      endTime: '09:50',
      subject: 'Пара ФЕП',
      lessonType: 'Лекція',
      universityId: 'lnu',
    },
  ]);
  const pmi = makeSchedule('ПМІ-31с', '1013', '2026-09-01', '2026-12-13', [
    {
      id: 'lnu_pmi_sep',
      date: '2026-09-05',
      dayOfWeek: 6,
      number: 1,
      startTime: '08:30',
      endTime: '09:50',
      subject: 'Пара ПМІ',
      lessonType: 'Лекція',
      universityId: 'lnu',
    },
  ]);
  const switched = mergeScheduleHistory(fep, pmi);
  assert.equal(switched.groupId, 'ПМІ-31с');
  assert.equal(switched.lessons.length, 1);
  assert.equal(switched.lessons[0]?.id, 'lnu_pmi_sep');

  // Legacy builtin + live historical attendance records coexist cleanly
  const firstBuiltinId = Array.from(lessonsMap.keys())[0]!;
  const liveMap = new Map([
    [
      'lnu_fep_sep',
      {
        id: 'lnu_fep_sep',
        name: 'Пара ФЕП',
        type: 'Лекція' as const,
        order: 1,
        day: 1,
        number: 1,
        startTime: '08:30',
        endTime: '09:50',
        weekType: 'both' as const,
        teacherId: 't_1',
        classroomId: 'c_1',
      },
    ],
  ]);
  const filtered = filterRecordsBySettings(
    [
      { lessonId: firstBuiltinId, date: '2026-09-02', status: 'present' },
      { lessonId: 'lnu_fep_sep', date: '2026-09-05', status: 'present' },
    ],
    { department: 'sp', subgroup: 1, electiveCourse: 'both' },
    liveMap,
    lessonsMap
  );
  assert.equal(filtered.length, 2);

  // 4-part SemVer hotfix comparison
  assert.equal(isValidSemver('4.3.2.1'), true);
  assert.ok(compareSemver('4.3.2.1', '4.3.2') > 0);
  assert.ok(compareSemver('4.3.3', '4.3.2.1') > 0);
});
