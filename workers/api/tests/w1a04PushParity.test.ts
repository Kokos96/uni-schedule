import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { filterLessonsForPush } from '../src/push/scheduler';
import {
  computeParallelDimensionKey,
  computeParallelOptionKey,
} from '../../../src/utils/parallelGroups';

describe('W1A-04 (V5-019): Frontend/Push Parallel Subgroup & Friday Parity', () => {
  const baseProfile = {
    university_id: 'lnu',
    group_id: 'ІНА-35с',
    department: null,
    subgroup: 1,
    elective_course: 'both',
    selected_electives: null,
    selected_track: null,
    selected_parallel_groups: null as string | null,
  };

  it('does NOT collapse a Lecture and Practice of the same subject in the same slot', () => {
    const lessons = [
      {
        lesson_id: 'l-lec',
        lesson_date: '2026-12-08',
        day_of_week: 2,
        pair_number: 2,
        subgroup: null,
        subject: 'Іноземна мова (англ.)',
        lesson_type: 'lecture',
        teacher: 'Іваненко І.І.',
        group_label: 'Потік',
        status: 'active',
      },
      {
        lesson_id: 'l-prac',
        lesson_date: '2026-12-08',
        day_of_week: 2,
        pair_number: 2,
        subgroup: null,
        subject: 'Іноземна мова (англ.)',
        lesson_type: 'practice',
        teacher: 'Петренко П.П.',
        group_label: 'Збірна група',
        status: 'active',
      },
    ];

    const filtered = filterLessonsForPush(lessons, baseProfile, 'numerator');
    assert.equal(filtered.length, 2, 'Lecture and Practice must remain distinct slots');
  });

  it('preserves shared flow Lecture (group_label=Потік) when user selected a parallel teacher for Practice', () => {
    const dimKey = computeParallelDimensionKey('Програмування');
    const optKey = computeParallelOptionKey('Програмування', 'Петренко П.П.');
    const profileWithParallel = {
      ...baseProfile,
      selected_parallel_groups: JSON.stringify({ [dimKey]: optKey }),
    };

    const lessons = [
      {
        lesson_id: 'l-flow-lec',
        lesson_date: '2026-12-08',
        day_of_week: 2,
        pair_number: 1,
        subgroup: null,
        subject: 'Програмування',
        lesson_type: 'lecture',
        teacher: 'Іваненко І.І.',
        group_label: 'Потік',
        status: 'active',
      },
      {
        lesson_id: 'l-sub-1',
        lesson_date: '2026-12-08',
        day_of_week: 2,
        pair_number: 2,
        subgroup: null,
        subject: 'Програмування',
        lesson_type: 'practice',
        teacher: 'Петренко П.П.',
        group_label: 'Збірна група',
        status: 'active',
      },
      {
        lesson_id: 'l-sub-2',
        lesson_date: '2026-12-08',
        day_of_week: 2,
        pair_number: 2,
        subgroup: null,
        subject: 'Програмування',
        lesson_type: 'practice',
        teacher: 'Сидоренко С.С.',
        group_label: 'Збірна група',
        status: 'active',
      },
    ];

    const filtered = filterLessonsForPush(lessons, profileWithParallel, 'numerator');
    assert.equal(filtered.length, 2);
    assert.ok(filtered.some((l) => l.lesson_id === 'l-flow-lec'), 'Shared flow lecture must be preserved');
    assert.ok(filtered.some((l) => l.lesson_id === 'l-sub-1'), 'Selected parallel practice must be kept');
    assert.ok(!filtered.some((l) => l.lesson_id === 'l-sub-2'), 'Unselected parallel practice must be filtered out');
  });

  it('collapses unselected multi-teacher parallel slots to 1 entry per slot for Friday weekly summaries', () => {
    const weekLessons = [
      { lesson_id: 'p1', lesson_date: '2026-12-07', day_of_week: 1, pair_number: 1, subgroup: null, subject: 'Іноземна мова (англ.)', lesson_type: 'practice', teacher: 'Викладач 1', status: 'active' },
      { lesson_id: 'p2', lesson_date: '2026-12-07', day_of_week: 1, pair_number: 1, subgroup: null, subject: 'Іноземна мова (нім.)', lesson_type: 'practice', teacher: 'Викладач 2', status: 'active' },
      { lesson_id: 'p3', lesson_date: '2026-12-07', day_of_week: 1, pair_number: 1, subgroup: null, subject: 'Іноземна мова (фр.)', lesson_type: 'practice', teacher: 'Викладач 3', status: 'active' },
      { lesson_id: 'm1', lesson_date: '2026-12-08', day_of_week: 2, pair_number: 1, subgroup: null, subject: 'Математика', lesson_type: 'lecture', teacher: 'Доцент А', status: 'active' },
    ];

    const filtered = filterLessonsForPush(weekLessons, baseProfile, 'numerator');
    assert.equal(filtered.length, 2, '3 parallel teachers in 1 slot must collapse to 1 + 1 regular lecture = 2');
  });
});
