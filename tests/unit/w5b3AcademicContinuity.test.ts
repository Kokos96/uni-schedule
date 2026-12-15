import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAllowedHistoryBounds,
  getKyivIsoDate,
  isDateWithinCurrentSemester,
  resolveHistoryChunkForDate,
} from '../../src/utils/academicCalendar';
import {
  isConfirmedEmptySchedule,
  isDateInScheduleCoverage,
  mergeScheduleHistory,
  shouldRefreshSchedule,
} from '../../src/hooks/scheduleCache';
import type { NormalizedSchedule } from '../../src/integrations/universities/types';

function makeSchedule(overrides: Partial<NormalizedSchedule> = {}): NormalizedSchedule {
  return {
    universityId: 'lnu', universityName: 'ЛНУ',
    groupId: 'lnu-fep-33s',
    groupName: 'ФЕП-33с',
    facultyId: 'fekt',
    fetchedAt: '2026-12-20T10:00:00.000Z',
    sourceUrl: 'https://dekanat.lnu.edu.ua/cgi-bin/classman.cgi',
    sourceType: 'dated',
    coveredFrom: '2026-11-01',
    coveredTo: '2026-12-20',
    lessons: [
      {
        id: 'l-autumn-1',
        dayOfWeek: 4,
        date: '2026-12-10',
        number: 1,
        startTime: '08:30',
        endTime: '09:50',
        subject: 'Алгоритми',
        lessonType: 'Л',
        teacher: 'Викладач А',
        room: '101',
        group: 'ФЕП-33с',
        universityId: 'lnu',
        updatedAt: '2026-12-20T10:00:00.000Z',
        status: 'active',
      },
    ],
    warnings: [],
    ...overrides,
  };
}

test('W5B3-A (V5-016): Academic year boundary 2026-12-31 -> 2027-01-01 -> 2027-01-02 & unknown future semester', () => {
  // 2026-12-31 -> valid
  const dec31 = resolveHistoryChunkForDate('2026-12-15', '2026-12-25', '2026-12-31');
  assert.ok(dec31);
  assert.equal(dec31.from, '2026-12-01');
  assert.equal(dec31.to, '2026-12-24');

  // 2027-01-01 & 2027-01-02 -> MUST NOT return null due to old 2026-12-31 cutoff!
  const jan1 = resolveHistoryChunkForDate('2027-01-01', '2027-01-10', '2027-01-15');
  assert.ok(jan1, '2027-01-01 on-demand backfill must resolve cleanly');
  assert.equal(jan1.from, '2027-01-01');
  assert.equal(jan1.to, '2027-01-09');

  const jan2 = resolveHistoryChunkForDate('2027-01-02', undefined, '2027-01-02');
  assert.ok(jan2, '2027-01-02 on-demand backfill must resolve cleanly');
  assert.equal(jan2.from, '2027-01-01');
  assert.equal(jan2.to, '2027-01-02');

  // Unknown future semester (e.g. 2027-09-15) preserves history back to 2026-09-01
  const bounds2027 = getAllowedHistoryBounds('2027-09-15');
  assert.equal(bounds2027.minDate, '2026-09-01');
  assert.ok(bounds2027.maxDate >= '2027-09-15');
  assert.equal(isDateWithinCurrentSemester('2027-01-02', '2027-01-02'), true);
  assert.equal(isDateWithinCurrentSemester('2026-10-15', '2027-09-15'), true);

  // Europe/Kyiv midnight boundary (2026-12-31T22:30:00Z is 2027-01-01 00:30 in Kyiv UTC+2)
  const kyivNewYear = getKyivIsoDate(new Date('2026-12-31T22:30:00.000Z'));
  assert.equal(kyivNewYear, '2027-01-01');
  const kyivBeforeMidnight = getKyivIsoDate(new Date('2026-12-31T21:59:59.000Z'));
  assert.equal(kyivBeforeMidnight, '2026-12-31');
});

test('W5B3-A (V5-017): Valid empty Winter Session window merges with existing cached autumn history & prevents refresh loop', () => {
  const existingAutumn = makeSchedule({
    fetchedAt: '2026-12-20T10:00:00.000Z',
    coveredFrom: '2026-11-01',
    coveredTo: '2026-12-20',
  });

  // Confirmed empty Winter Session / Vacation slice (2026-12-21..2027-01-20)
  const confirmedEmptyWinter = makeSchedule({
    fetchedAt: new Date().toISOString(),
    coveredFrom: '2026-12-21',
    coveredTo: '2027-01-20',
    lessons: [],
    warnings: [],
  });
  assert.equal(isConfirmedEmptySchedule(confirmedEmptyWinter), true);

  // With { allowEmptySlice: true }, autumn lessons are preserved AND coveredTo advances to 2027-01-20!
  const merged = mergeScheduleHistory(existingAutumn, confirmedEmptyWinter, {
    allowEmptySlice: true,
  });
  assert.equal(merged.lessons.length, 1, 'Existing autumn lessons must be preserved');
  assert.equal(merged.coveredFrom, '2026-11-01');
  assert.equal(merged.coveredTo, '2027-01-20');
  assert.equal(isDateInScheduleCoverage(merged, '2027-01-05'), true);
  assert.equal(isDateInScheduleCoverage(merged, '2026-12-10'), true);
  assert.equal(
    shouldRefreshSchedule(merged, '2027-01-05'),
    false,
    'Fresh confirmed empty window must NOT trigger infinite refresh loop'
  );

  // Unconfirmed empty slice (missing coveredFrom/coveredTo) is rejected
  const unconfirmedEmpty = makeSchedule({
    coveredFrom: undefined,
    coveredTo: undefined,
    lessons: [],
  });
  assert.equal(isConfirmedEmptySchedule(unconfirmedEmpty), false);

  // Guard against reviewer-caught full-flow bug: backend empty slice MUST report fresh.coveredFrom,
  // NOT mergedEmptyFrom (which would wipe 2026-09-01..2026-12-20 cached autumn lessons!)
  const wideBrokenEmpty = makeSchedule({
    fetchedAt: new Date().toISOString(),
    coveredFrom: '2026-09-01',
    coveredTo: '2027-01-20',
    lessons: [],
  });
  const wipedIfWide = mergeScheduleHistory(existingAutumn, wideBrokenEmpty, {
    allowEmptySlice: true,
  });
  assert.equal(
    wipedIfWide.lessons.length,
    0,
    'Demonstrates why backend MUST return fresh.coveredFrom (2026-12-21) instead of mergedEmptyFrom (2026-09-01)'
  );
});
