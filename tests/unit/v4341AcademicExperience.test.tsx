import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AcademicDayEvents,
  AdaptiveSessionRow,
  getAdaptiveSessionLabel,
} from '../../src/components/schedule/AcademicExperience';
import { DirectoryView } from '../../src/components/directory/DirectoryView';
import {
  computeAcademicSessionSummary,
  getAcademicCoverageNotice,
  type AcademicEvent,
  type FacultyAcademicSource,
} from '../../src/utils/academicCalendar';
import type { UseAcademicCalendarResult } from '../../src/hooks/useAcademicCalendar';

const FEP33_EVENTS: AcademicEvent[] = [
  {
    id: 'cr_14', universityId: 'lnu', scopeType: 'group', facultyId: '1005', groupId: 'lnu:ФЕП-33с',
    academicYear: '2026-2027', semesterId: '2026-autumn', eventType: 'credit',
    subject: 'ДВВС', date: '2026-12-14', lastVerifiedAt: '2026-11-29T16:00:00Z',
    sourceUrl: 'https://electronics.lnu.edu.ua/wp-content/uploads/ROZKLAD-ZALIKIV-1-yy-semestr-2026-2027n.r.-.pdf',
    confirmationStatus: 'confirmed',
  },
  {
    id: 'cr_15', universityId: 'lnu', scopeType: 'group', facultyId: '1005', groupId: 'lnu:ФЕП-33с',
    academicYear: '2026-2027', semesterId: '2026-autumn', eventType: 'credit',
    subject: 'М’які обчислення', date: '2026-12-15', teacher: 'проф. Оленич І.Б.',
    lastVerifiedAt: '2026-11-29T16:00:00Z', confirmationStatus: 'confirmed',
  },
  {
    id: 'ex_19', universityId: 'lnu', scopeType: 'group', facultyId: '1005', groupId: 'lnu:ФЕП-33с',
    academicYear: '2026-2027', semesterId: '2026-autumn', eventType: 'exam',
    subject: 'Цифрова обробка інформації', date: '2026-12-19', startTime: '09:00',
    teacher: 'проф. Половинко І.І.', classroom: 'ауд. 128/Т',
    sourceUrl: 'https://electronics.lnu.edu.ua/wp-content/uploads/Ispyty-3-kurs.pdf',
    lastVerifiedAt: '2026-11-29T16:00:00Z', confirmationStatus: 'confirmed',
  },
  {
    id: 'ex_jan8', universityId: 'lnu', scopeType: 'group', facultyId: '1005', groupId: 'lnu:ФЕП-33с',
    academicYear: '2026-2027', semesterId: '2026-autumn', eventType: 'exam',
    subject: 'Методи та технології інженерії даних', date: '2027-01-08', startTime: '09:00',
    teacher: 'доц. Демків Л.С.', classroom: 'ауд. 204/Б',
    sourceUrl: 'https://electronics.lnu.edu.ua/wp-content/uploads/Ispyty-3-kurs.pdf',
    lastVerifiedAt: '2026-11-29T16:00:00Z', confirmationStatus: 'confirmed',
  },
  {
    id: 'hol_break', universityId: 'lnu', scopeType: 'university',
    academicYear: '2026-2027', semesterId: '2026-autumn', eventType: 'holiday',
    subject: 'Святкова перерва (без іспитів)', date: '2026-12-24', endDate: '2027-01-01',
    lastVerifiedAt: '2026-11-29T16:00:00Z', confirmationStatus: 'confirmed',
  },
  {
    id: 'hol_vac', universityId: 'lnu', scopeType: 'university',
    academicYear: '2026-2027', semesterId: '2026-autumn', eventType: 'holiday',
    subject: 'Зимові канікули', date: '2027-01-11', endDate: '2027-02-08',
    lastVerifiedAt: '2026-11-29T16:00:00Z', confirmationStatus: 'confirmed',
  },
  {
    id: 'retake_f2', universityId: 'lnu', scopeType: 'university',
    academicYear: '2026-2027', semesterId: '2026-autumn', eventType: 'retake',
    subject: 'Ліквідація академічної заборгованості (форма № 2)', date: '2027-01-18', endDate: '2027-01-24',
    lastVerifiedAt: '2026-11-29T16:00:00Z', confirmationStatus: 'confirmed',
  },
  {
    id: 'sem_spring', universityId: 'lnu', scopeType: 'university',
    academicYear: '2026-2027', semesterId: '2026-autumn', eventType: 'semester_start',
    subject: 'Початок 2-го (весняного) семестру 2026/2027 н.р.', date: '2027-02-09',
    lastVerifiedAt: '2026-11-29T16:00:00Z', confirmationStatus: 'confirmed',
  },
];

const FEKT_SOURCE: FacultyAcademicSource = {
  id: 'src_lnu_1005', universityId: 'lnu', facultyId: '1005',
  facultyName: 'Факультет електроніки та комп’ютерних технологій',
  sourceUrl: 'https://electronics.lnu.edu.ua/students/rozklad-format-pdf/',
  coverageStatus: 'PARTIAL', discoveredFilesCount: 6, coveredGroupsCount: 59,
  eventsCount: 361, lastCheckedAt: '2026-11-29T16:00:00Z',
};

describe('v4.3.4.1 Academic UX Hotfix (Countdowns, Directory, Holiday, Sheet)', () => {
  it('keeps period countdown anchored to official start while next unfinished advances on completion', () => {
    const completedIds = new Set(['cr_14']);
    const isCompleted = (id: string) => completedIds.has(id);

    // 4 days before 14 Dec on todayIso === selectedIso
    const labelToday = getAdaptiveSessionLabel('2026-12-10', '2026-12-10', FEP33_EVENTS, isCompleted);
    assert.equal(labelToday, 'Заліки через 4 дні');

    // Selecting a future date 10 Dec while today is 30 Nov clarifies "від обраної дати"
    const labelFuture = getAdaptiveSessionLabel('2026-12-10', '2026-11-30', FEP33_EVENTS, isCompleted);
    assert.match(labelFuture ?? '', /від обраної дати/);

    // AdaptiveSessionRow shows next unfinished (15 Dec) after 14 Dec is completed
    const html = renderToStaticMarkup(createElement(AdaptiveSessionRow, {
      selectedIso: '2026-12-10',
      todayIso: '2026-12-10',
      events: FEP33_EVENTS,
      isCompleted,
      onOpen: () => {},
    }));
    assert.match(html, /Заліки через 4 дні/);
    assert.match(html, /М’які обчислення/);
    assert.doesNotMatch(html, /ДВВС/);
  });

  it('renders polished Holiday Break card without redundant Plan button and shows next milestone', () => {
    const html = renderToStaticMarkup(createElement(AcademicDayEvents, {
      events: [FEP33_EVENTS[4]!],
      allEvents: FEP33_EVENTS,
      selectedIso: '2026-12-25',
      isCompleted: () => false,
      onSelectEvent: () => {},
    }));
    assert.match(html, /Святкова перерва/);
    assert.match(html, /Методи та технології інженерії даних/);
    assert.doesNotMatch(html, /План сесії/);
  });

  it('uses refined coverage notice inside AcademicSessionSheet instead of generic partial alarm', () => {
    const notice = getAcademicCoverageNotice(FEKT_SOURCE, FEP33_EVENTS, 'ФЕП-33с');
    assert.ok(notice, 'expected a faculty-level coverage notice for PARTIAL source');
    assert.match(notice.short, /джерела факультету ще перевіряються|Частина записів/);
    assert.match(notice.detail, /ФЕП-33с/);
    assert.doesNotMatch(notice.short, /Дані сесії часткові/);

    const source = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/schedule/AcademicSessionSheet.tsx'),
      'utf8',
    );
    assert.match(source, /getAcademicCoverageNotice\(/);
    assert.doesNotMatch(source, /Дані сесії часткові/);
  });

  it('renders Academic Calendar overview inside DirectoryView using shared completion state', () => {
    const completions = {
      cr_14: { eventId: 'cr_14', completed: true, updatedAt: '2026-12-14T10:00:00Z' },
    };
    const summary = computeAcademicSessionSummary(FEP33_EVENTS, '2026-12-16', completions);
    const mockCal: UseAcademicCalendarResult = {
      events: FEP33_EVENTS,
      facultySource: FEKT_SOURCE,
      completions,
      sessionSummary: summary,
      isLoading: false,
      isOfflineCached: false,
      getEventsForDate: () => [],
      isEventCompleted: (id) => Boolean(completions[id as keyof typeof completions]?.completed),
      toggleEventCompleted: () => {},
      refresh: async () => {},
      replaceCompletions: () => {},
      mergeCompletions: () => {},
      clearCompletionsLocalOnly: () => {},
    };

    const html = renderToStaticMarkup(createElement(DirectoryView, {
      initialSection: 'academic',
      academicCalendar: mockCal,
      academicProfile: {
        universityId: 'lnu',
        facultyId: '1005',
        facultyName: 'ФЕКТ',
        course: 3,
        groupId: 'ФЕП-33с',
        groupName: 'ФЕП-33с',
        subgroup: 1,
      },
      todayIso: '2026-12-16',
    }));
    assert.match(html, /Академічний календар/);
    assert.match(html, /ФЕП-33с · 3 курс/);
    assert.match(html, /1 з 2 складено/);
    assert.match(html, /Академічна шкала/);
    assert.match(html, /Джерела та покриття/);
    assert.match(html, /Не означає особисту академічну заборгованість/);
    // Irrelevant teacher/classroom counters are hidden in Academic Calendar segment
    assert.match(html, /Сесія:/);
    assert.doesNotMatch(html, /Викладачів:|Аудиторій:/);

    // Teacher/classroom counters are preserved in Teachers & Classrooms segments
    const teachersHtml = renderToStaticMarkup(createElement(DirectoryView, {
      initialSection: 'teachers',
      academicCalendar: mockCal,
      todayIso: '2026-12-16',
    }));
    assert.match(teachersHtml, /Викладачів:/);
    assert.match(teachersHtml, /Аудиторій:/);
    assert.doesNotMatch(teachersHtml, /Сесія:/);
  });
});
