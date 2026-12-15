import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { toAppScheduleBundle } from '../../src/integrations/universities/normalizers/scheduleNormalizer';
import type { NormalizedSchedule } from '../../src/integrations/universities/types';
import { filterLessons } from '../../src/utils/schedule';

describe('W1A-03 (V5-018): Cancelled Lessons Domain Contract & Parity', () => {
  it('propagates cancelled status into app bundle and excludes cancelled lessons from active filterLessons while preserving raw record', () => {
    const normalized: NormalizedSchedule = {
      universityId: 'lnu', universityName: 'ЛНУ',
      groupId: 'ФЕП-33с',
      groupName: 'ФЕП-33с',
      fetchedAt: '2026-12-07T10:00:00.000Z',
      sourceType: 'dated',
      coveredFrom: '2026-12-07',
      coveredTo: '2026-12-07',
      warnings: [],
      lessons: [
        {
          id: 'les-active', universityId: 'lnu',
          date: '2026-12-07',
          dayOfWeek: 1,
          number: 1,
          startTime: '08:30',
          endTime: '09:50',
          subject: 'Активна пара',
          lessonType: 'lecture',
          status: 'active',
        },
        {
          id: 'les-cancelled', universityId: 'lnu',
          date: '2026-12-07',
          dayOfWeek: 1,
          number: 2,
          startTime: '10:10',
          endTime: '11:30',
          subject: 'Скасована пара',
          lessonType: 'practice',
          status: 'cancelled',
        },
      ],
    };

    const bundle = toAppScheduleBundle(normalized);
    const rawDayLessons = bundle.datedLessonsByIso['2026-12-07'] ?? [];
    assert.equal(rawDayLessons.length, 2, 'Raw datedLessonsByIso preserves cancelled record');
    const cancelledRaw = rawDayLessons.find((l) => l.name === 'Скасована пара');
    assert.equal(cancelledRaw?.status, 'cancelled');

    const profile = { subgroup: 1 as const, department: 'sp' as const, electiveCourse: 'both' as const };
    const activeOnly = filterLessons(rawDayLessons, profile);
    assert.equal(activeOnly.length, 1);
    assert.equal(activeOnly[0]?.name, 'Активна пара');

    const withCancelled = filterLessons(rawDayLessons, profile, undefined, { includeCancelled: true });
    assert.equal(withCancelled.length, 2);
  });
});
