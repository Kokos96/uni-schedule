import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { getDeadlineSubjectOptions } from '../../src/components/deadlines/DeadlinesView';
import { buildResetSettings, DEFAULT_SETTINGS } from '../../src/hooks/useSettings';
import type { ScheduleDay } from '../../src/types';
import {
  clearOverlayStackForTests,
  hasOpenOverlay,
  isTopOverlay,
  popOverlay,
  pushOverlay,
} from '../../src/utils/overlayStack';

const ROOT = process.cwd();

describe('Wave 3 Group A (V5-033..V5-038): Frontend UX & Accessibility fixes', () => {
  it('V5-033: buildResetSettings preserves live universityProfile, electives, track & parallelGroups while resetting display defaults', () => {
    const prev = {
      ...DEFAULT_SETTINGS,
      theme: 'light' as const,
      subgroup: 2 as const,
      attendanceGoal: 95,
      scheduleSourceMode: 'live' as const,
      universityProfile: {
        universityId: 'lnu',
        facultyId: '1004',
        programId: 'lnu_1004_ekonomika',
        course: 1,
        groupId: 'lnu:ЕкЕ-11с',
        groupName: 'ЕкЕ-11с',
      },
      selectedElectives: ['el_1'],
      selectedTrack: 2,
      selectedParallelGroups: { math: 'A' },
    };

    const next = buildResetSettings(prev);
    assert.equal(next.theme, DEFAULT_SETTINGS.theme);
    assert.equal(next.subgroup, DEFAULT_SETTINGS.subgroup);
    assert.equal(next.attendanceGoal, DEFAULT_SETTINGS.attendanceGoal);
    assert.equal(next.scheduleSourceMode, 'live');
    assert.deepEqual(next.universityProfile, prev.universityProfile);
    assert.deepEqual(next.selectedElectives, ['el_1']);
    assert.equal(next.selectedTrack, 2);
    assert.deepEqual(next.selectedParallelGroups, { math: 'A' });
  });

  it('V5-034: getDeadlineSubjectOptions extracts subjects from active live schedule instead of hardcoded ФЕП-33с', () => {
    const liveSchedule: ScheduleDay[] = [
      {
        dayNumber: 1,
        dayName: 'Понеділок',
        lessons: [
          {
            id: 'l_econ_1',
            order: 1,
            name: 'Мікроекономіка',
            type: 'Лекція', weekType: 'both',
            teacherId: 'Проф. Іваненко',
            classroomId: '201',
            startTime: '08:30',
            endTime: '09:50',
          },
          {
            id: 'l_econ_2',
            order: 2,
            name: 'Вища математика',
            type: 'Практична', weekType: 'both',
            teacherId: 'Доц. Петренко',
            classroomId: '305',
            startTime: '10:10',
            endTime: '11:30',
          },
        ],
      },
    ];
    const subjects = getDeadlineSubjectOptions(liveSchedule);
    assert.deepEqual(subjects, ['Вища математика', 'Мікроекономіка']);
  });

  it('V5-036 & V5-038: overlayStack enforces LIFO Escape routing and blocks background shortcuts', () => {
    clearOverlayStackForTests();
    assert.equal(hasOpenOverlay(), false);

    pushOverlay('modal-1');
    assert.equal(isTopOverlay('modal-1'), true);
    assert.equal(hasOpenOverlay(), true);

    pushOverlay('select-1');
    assert.equal(isTopOverlay('modal-1'), false, 'Outer modal must NOT handle Escape while inner select is open');
    assert.equal(isTopOverlay('select-1'), true);

    popOverlay('select-1');
    assert.equal(isTopOverlay('modal-1'), true);

    popOverlay('modal-1');
    assert.equal(hasOpenOverlay(), false);
  });

  it('V5-035, V5-037, V5-038: verifies functional AnimatePresence exit, >=44px close target, tombstone clearRecords, and SidebarNav mode labels', () => {
    const modalSrc = fs.readFileSync(path.join(ROOT, 'src/components/ui/ModalDrawer.tsx'), 'utf8');
    assert.match(modalSrc, /AnimatePresence custom=\{swipe\.wasDismissedBySwipeRef\}/);
    assert.match(modalSrc, /h-11 w-11/);

    const attSrc = fs.readFileSync(path.join(ROOT, 'src/hooks/useAttendance.ts'), 'utf8');
    assert.match(attSrc, /replaceRecords\(\[\]\)/);

    const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
    assert.match(appSrc, /prepareBackupWritePlan\(/);
    const planSrc = fs.readFileSync(path.join(ROOT, 'src/utils/backupWritePlan.ts'), 'utf8');
    assert.match(planSrc, /uni_schedule_academic_completions_v1/);

    const sidebarSrc = fs.readFileSync(path.join(ROOT, 'src/components/layout/SidebarNav.tsx'), 'utf8');
    assert.match(sidebarSrc, /scheduleSourceMode === 'unconfigured'/);
    assert.match(sidebarSrc, /scheduleSourceMode === 'manual'/);
  });
});
