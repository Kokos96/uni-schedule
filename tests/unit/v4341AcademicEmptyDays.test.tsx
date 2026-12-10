import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ScheduleView } from '../../src/components/schedule/ScheduleView';
import { DEFAULT_SETTINGS, normalizeSettings } from '../../src/hooks/useSettings';
import type { Lesson } from '../../src/types';
import type { AcademicEvent, FacultyAcademicSource } from '../../src/utils/academicCalendar';
import type { ScheduleDateAvailability } from '../../src/hooks/useScheduleSource';

const exam = (id: string, date: string, subject: string): AcademicEvent => ({
  id, universityId: 'lnu', scopeType: 'group', facultyId: '1005', groupId: 'lnu:ФЕП-33с',
  academicYear: '2026-2027', semesterId: '2026-autumn', eventType: 'exam',
  subject, date, startTime: '09:00', sourceUrl: 'https://example.edu/official.pdf',
  lastVerifiedAt: '2026-11-29T16:00:00Z', confirmationStatus: 'confirmed',
});

const holidayBreak: AcademicEvent = {
  id: 'hol_break', universityId: 'lnu', scopeType: 'university',
  academicYear: '2026-2027', semesterId: '2026-autumn', eventType: 'holiday',
  subject: 'Святкова перерва (без іспитів)', date: '2026-12-24', endDate: '2027-01-01',
  lastVerifiedAt: '2026-11-29T16:00:00Z', confirmationStatus: 'confirmed',
};

const events: AcademicEvent[] = [
  exam('first', '2026-12-19', 'Цифрова обробка інформації'),
  exam('next', '2026-12-23', 'Методи та технології обчислень'),
  exam('jan8', '2027-01-08', 'Методи та технології інженерії даних'),
  holidayBreak,
];

const source = (coverageStatus: FacultyAcademicSource['coverageStatus']): FacultyAcademicSource => ({
  id: 'faculty-source', universityId: 'lnu', facultyId: '1005', facultyName: 'ФЕКТ',
  coverageStatus, discoveredFilesCount: 2, coveredGroupsCount: 1, eventsCount: 3,
  lastCheckedAt: '2026-11-29T16:00:00Z',
});

const ordinaryLesson: Lesson = {
  id: 'lnu_fep33s_dec10_1',
  name: 'Цифрова обробка інформації',
  type: 'Лекція',
  order: 2,
  startTime: '10:10',
  endTime: '11:30',
  teacherId: 't_polovynko',
  classroomId: 'r_128t',
  weekType: 'both',
};

function renderDay(opts: {
  selectedIso: string;
  todayIso?: string;
  isToday?: boolean;
  coverageStatus?: FacultyAcademicSource['coverageStatus'];
  offline?: boolean;
  dateAvailability?: ScheduleDateAvailability;
  todayAvailability?: ScheduleDateAvailability;
  lessons?: Lesson[];
  todayLessons?: Lesson[];
  academicEvents?: AcademicEvent[];
}): string {
  const {
    selectedIso,
    todayIso = selectedIso,
    isToday = selectedIso === todayIso,
    coverageStatus = 'PARTIAL',
    offline = false,
    dateAvailability = 'outside_coverage',
    todayAvailability = dateAvailability,
    lessons = [],
    todayLessons = lessons,
    academicEvents = [],
  } = opts;

  return renderToStaticMarkup(createElement(ScheduleView, {
    selectedDate: new Date(`${selectedIso}T12:00:00Z`),
    selectedIso,
    todayIso,
    isToday,
    onPrevDay: () => {},
    onNextDay: () => {},
    onResetToToday: () => {},
    lessons,
    todayLessons,
    dateAvailability,
    todayAvailability,
    currentPair: {
      currentLesson: lessons[0],
      nextLesson: undefined,
      status: lessons.length > 0 ? 'in_lesson' : 'no_classes',
      elapsedMinutes: 10,
      remainingMinutes: 70,
      remainingSeconds: 4200,
      progressPercent: 12,
      secondsUntilNext: 0,
      currentTimeStr: '10:20',
    },
    settings: normalizeSettings({
      ...DEFAULT_SETTINGS,
      scheduleSourceMode: 'live',
      universityProfile: {
        universityId: 'lnu',
        facultyId: '1005',
        facultyName: 'ФЕКТ',
        groupId: 'ФЕП-33с',
        groupName: 'ФЕП-33с',
        course: 3,
        subgroup: 1,
      },
    }),
    onUpdateSettings: () => {},
    teachersMap: new Map([['t_polovynko', { id: 't_polovynko', fullName: 'Половинко І.І.', department: 'ФЕКТ', subjects: [] }]]),
    classroomsMap: new Map([['r_128t', { id: 'r_128t', code: '128/Т', building: 'корп. Т' }]]),
    getAttendanceStatus: () => null,
    onToggleAttendance: () => {},
    notes: [],
    deadlines: [],
    onOpenNotes: () => {},
    onNavigateToSettings: () => {},
    allAcademicEvents: events,
    academicEvents,
    facultySource: source(coverageStatus),
    academicIsOfflineCached: offline,
    onRetryAcademic: () => {},
    isAcademicEventCompleted: () => false,
    renderWeekStrip: null,
    renderWeekGrid: null,
  }));
}

describe('academic examination empty dates & unified availability', () => {
  it('Dec 21 (today, PARTIAL): renders compact card with next event and NO contradictory unavailable banner', () => {
    const html = renderDay({ selectedIso: '2026-12-21', isToday: true, coverageStatus: 'PARTIAL', todayAvailability: 'not_loaded' });
    assert.match(html, /data-testid="academic-empty-day-card"/);
    assert.match(html, /Підтверджених подій сесії на цей день немає/);
    assert.match(html, /Повноту календаря саме для цієї дати ще не встановлено/);
    assert.match(html, /Наступна підтверджена подія/);
    assert.match(html, /Методи та технології обчислень/);
    assert.doesNotMatch(html, /Розклад на сьогодні недоступний|Розклад недоступний|На цей день іспитів не заплановано/);
    assert.doesNotMatch(html, /План сесії<\/span>/);
  });

  it('Dec 22 (today, VERIFIED): states no exam is planned with next event and NO unavailable banner', () => {
    const html = renderDay({ selectedIso: '2026-12-22', isToday: true, coverageStatus: 'VERIFIED', todayAvailability: 'not_loaded' });
    assert.match(html, /На цей день іспитів не заплановано/);
    assert.match(html, /Методи та технології обчислень/);
    assert.doesNotMatch(html, /Розклад на сьогодні недоступний|Розклад недоступний/);
  });

  it('Dec 25 (today, Holiday Break): renders Holiday card and NEVER shows contradictory unavailable banner', () => {
    const html = renderDay({
      selectedIso: '2026-12-25',
      isToday: true,
      todayAvailability: 'not_loaded',
      dateAvailability: 'not_loaded',
      academicEvents: [holidayBreak],
    });
    assert.match(html, /Святкова перерва/);
    assert.match(html, /Методи та технології інженерії даних/);
    assert.doesNotMatch(html, /Розклад на сьогодні недоступний|Розклад недоступний/);
  });

  it('Jan 7 (today, exam gap before Jan 8): shows next Jan 8 exam and NO unavailable banner', () => {
    const html = renderDay({ selectedIso: '2027-01-07', isToday: true, coverageStatus: 'PARTIAL', todayAvailability: 'not_loaded' });
    assert.match(html, /Підтверджених подій сесії на цей день немає/);
    assert.match(html, /08\.01/);
    assert.match(html, /Методи та технології інженерії даних/);
    assert.doesNotMatch(html, /Розклад на сьогодні недоступний|Розклад недоступний/);
  });

  it('preserves retry path when academic refresh fails offline without contradictory timetable banner', () => {
    const html = renderDay({ selectedIso: '2026-12-21', isToday: true, coverageStatus: 'PARTIAL', offline: true, todayAvailability: 'not_loaded' });
    assert.match(html, /Не вдалося оновити академічний календар/);
    assert.match(html, /Повторити оновлення/);
    assert.doesNotMatch(html, /На цей день іспитів не заплановано|Розклад на сьогодні недоступний/);
  });

  it('ordinary teaching day (Dec 10) with loaded schedule renders populated lesson without unavailable messages', () => {
    const html = renderDay({
      selectedIso: '2026-12-10',
      isToday: true,
      dateAvailability: 'loaded',
      todayAvailability: 'loaded',
      lessons: [ordinaryLesson],
    });
    assert.match(html, /Цифрова обробка інформації/);
    assert.doesNotMatch(html, /Розклад на сьогодні недоступний|Розклад недоступний/);
  });

  it('ordinary teaching day (Dec 10) with actual sync failure shows ONE unified unavailable state, never duplicate banners', () => {
    const html = renderDay({
      selectedIso: '2026-12-10',
      isToday: true,
      dateAvailability: 'not_loaded',
      todayAvailability: 'not_loaded',
      lessons: [],
    });
    assert.match(html, /Розклад недоступний/);
    assert.match(html, /Відкрити налаштування розкладу/);
    assert.doesNotMatch(html, /Розклад на сьогодні недоступний/);
  });
});
