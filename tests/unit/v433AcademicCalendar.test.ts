import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeAcademicSessionSummary,
  doesAcademicEventOccurOnDate,
  getAcademicEventsForDate,
  type AcademicEvent,
  type AcademicEventCompletion,
} from '../../src/utils/academicCalendar';

const SAMPLE_FEP33_EVENTS: AcademicEvent[] = [
  {
    id: 'acad_credit_1',
    universityId: 'lnu',
    scopeType: 'group',
    facultyId: '1005',
    groupId: 'lnu:ФЕП-33с',
    academicYear: '2026-2027',
    semesterId: '2026-autumn',
    eventType: 'credit',
    subject: 'ДВВС',
    date: '2026-12-14',
    lastVerifiedAt: '2026-11-29T15:00:00.000Z',
    confirmationStatus: 'confirmed',
  },
  {
    id: 'acad_credit_2',
    universityId: 'lnu',
    scopeType: 'group',
    facultyId: '1005',
    groupId: 'lnu:ФЕП-33с',
    academicYear: '2026-2027',
    semesterId: '2026-autumn',
    eventType: 'credit',
    subject: 'М’які обчислення',
    date: '2026-12-15',
    teacher: 'проф. Оленич І.Б.',
    lastVerifiedAt: '2026-11-29T15:00:00.000Z',
    confirmationStatus: 'confirmed',
  },
  {
    id: 'acad_exam_1',
    universityId: 'lnu',
    scopeType: 'group',
    facultyId: '1005',
    groupId: 'lnu:ФЕП-33с',
    academicYear: '2026-2027',
    semesterId: '2026-autumn',
    eventType: 'exam',
    subject: 'Цифрова обробка інформації',
    date: '2026-12-19',
    startTime: '09:00',
    teacher: 'проф. Половинко І.І.',
    classroom: 'ауд. 128/Т',
    building: 'Т',
    lastVerifiedAt: '2026-11-29T15:00:00.000Z',
    confirmationStatus: 'confirmed',
  },
  {
    id: 'acad_exam_2',
    universityId: 'lnu',
    scopeType: 'group',
    facultyId: '1005',
    groupId: 'lnu:ФЕП-33с',
    academicYear: '2026-2027',
    semesterId: '2026-autumn',
    eventType: 'exam',
    subject: 'Методи та технології обчислень',
    date: '2026-12-23',
    startTime: '14:00',
    teacher: 'доц. Мисюк Р.В.',
    classroom: 'к.к. №8/Б',
    building: 'Б',
    lastVerifiedAt: '2026-11-29T15:00:00.000Z',
    confirmationStatus: 'confirmed',
  },
  {
    id: 'acad_holiday_winter',
    universityId: 'lnu',
    scopeType: 'university',
    academicYear: '2026-2027',
    semesterId: '2026-autumn',
    eventType: 'holiday',
    subject: 'Зимові канікули',
    date: '2027-01-11',
    endDate: '2027-02-08',
    lastVerifiedAt: '2026-11-29T15:00:00.000Z',
    confirmationStatus: 'confirmed',
  },
  {
    id: 'acad_retake_f2',
    universityId: 'lnu',
    scopeType: 'university',
    academicYear: '2026-2027',
    semesterId: '2026-autumn',
    eventType: 'retake',
    subject: 'Ліквідація академічної заборгованості (форма № 2)',
    date: '2027-01-18',
    endDate: '2027-01-24',
    lastVerifiedAt: '2026-11-29T15:00:00.000Z',
    confirmationStatus: 'confirmed',
  },
];

describe('v4.3.3 Academic Calendar & Winter Session (Frontend)', () => {
  it('matches single-day and multi-day academic events accurately, including simultaneous periods', () => {
    assert.equal(doesAcademicEventOccurOnDate(SAMPLE_FEP33_EVENTS[2]!, '2026-12-19'), true);
    assert.equal(doesAcademicEventOccurOnDate(SAMPLE_FEP33_EVENTS[2]!, '2026-12-20'), false);

    // 2027-01-20 falls inside BOTH Winter Vacation AND Retakes Form №2 simultaneously!
    const overlapping = getAcademicEventsForDate(SAMPLE_FEP33_EVENTS, '2027-01-20');
    assert.equal(overlapping.length, 2);
    assert.ok(overlapping.some((e) => e.eventType === 'holiday'));
    assert.ok(overlapping.some((e) => e.eventType === 'retake'));

    const overlapSummary = computeAcademicSessionSummary(SAMPLE_FEP33_EVENTS, '2027-01-20', {});
    assert.equal(overlapSummary.currentPeriod, 'retakes');
    assert.equal(overlapSummary.activeSimultaneousPeriods.length, 2);
  });

  it('computes accurate session summary, next event countdown, and personal completion progress', () => {
    const completions: Record<string, AcademicEventCompletion> = {
      acad_credit_1: { eventId: 'acad_credit_1', completed: true, updatedAt: '2026-12-14T12:00:00Z' },
      acad_exam_1: { eventId: 'acad_exam_1', completed: true, updatedAt: '2026-12-19T12:00:00Z' },
    };

    const summary = computeAcademicSessionSummary(
      SAMPLE_FEP33_EVENTS,
      '2026-12-16',
      completions
    );

    assert.equal(summary.totalSessionItems, 4);
    assert.equal(summary.completedSessionItems, 2);
    assert.equal(summary.upcomingExamsCount, 2);
    assert.equal(summary.upcomingCreditsCount, 0);
    assert.equal(summary.nextEvent?.id, 'acad_exam_2');
    assert.equal(summary.daysUntilNextEvent, 7);
  });

  it('handles faculties with only university-wide events cleanly without inventing fake exams', () => {
    const summary = computeAcademicSessionSummary(
      [SAMPLE_FEP33_EVENTS[4]!], // only university-wide winter vacation
      '2026-12-10',
      {}
    );

    assert.equal(summary.totalSessionItems, 0);
    assert.equal(summary.upcomingExamsCount, 0);
    assert.equal(summary.nextEvent, null);
  });

  it('preserves SW v20 and does not add a 5th BottomNav tab', () => {
    const swPath = path.resolve(process.cwd(), 'public/sw.js');
    const swSrc = fs.readFileSync(swPath, 'utf-8');
    assert.match(swSrc, /const CACHE_VERSION = 'v26';/);

    const navPath = path.resolve(process.cwd(), 'src/components/layout/BottomNav.tsx');
    const navSrc = fs.readFileSync(navPath, 'utf-8');
    assert.ok(!navSrc.includes("id: 'session'"), 'BottomNav must not add a new Session tab');
  });
});
