import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { computeAcademicSessionSummary, type AcademicEvent } from '../../src/utils/academicCalendar';
import { AcademicDayEvents, getAdaptiveSessionLabel } from '../../src/components/schedule/AcademicExperience';
import { getWeekDates, parseIsoDate } from '../../src/utils/date';
import { buildWeekGrid, scheduleData } from '../../src/utils/schedule';

const base = {
  universityId: 'lnu', scopeType: 'group' as const, facultyId: '1005', groupId: 'lnu:ФЕП-33с',
  academicYear: '2026-2027', semesterId: '2026-autumn', lastVerifiedAt: '2026-11-29T00:00:00Z',
  confirmationStatus: 'confirmed' as const,
};
const events: AcademicEvent[] = [
  { ...base, id: 'credit', eventType: 'credit', subject: 'ДВВС', date: '2026-12-14' },
  { ...base, id: 'exam', eventType: 'exam', subject: 'Іспит', date: '2026-12-19', startTime: '09:00' },
  { ...base, id: 'holiday', scopeType: 'university', eventType: 'holiday', subject: 'Святкова перерва', date: '2026-12-24' },
];

describe('v4.3.4 academic session behavior', () => {
  it('limits the compact summary to the seven-day context and applicable event dates', () => {
    const incomplete = () => false;
    assert.equal(getAdaptiveSessionLabel('2026-09-15', '2026-11-30', events, incomplete), null);
    assert.equal(getAdaptiveSessionLabel('2026-12-06', '2026-11-30', events, incomplete), null);
    assert.match(getAdaptiveSessionLabel('2026-12-07', '2026-12-07', events, incomplete) ?? '', /через 7 днів/);
    assert.match(getAdaptiveSessionLabel('2026-12-07', '2026-11-30', events, incomplete) ?? '', /до початку 7 днів від обраної дати/);
    assert.match(getAdaptiveSessionLabel('2026-12-14', '2026-11-30', events, incomplete) ?? '', /Залікова сесія/);
    assert.equal(getAdaptiveSessionLabel('2026-12-24', '2026-11-30', events, incomplete), null);
    assert.equal(getAdaptiveSessionLabel('2027-02-09', '2026-11-30', events, incomplete), null);
  });

  it('advances next unfinished event and excludes generic periods from progress', () => {
    const completions = { credit: { eventId: 'credit', completed: true, updatedAt: '2026-12-14T10:00:00Z' } };
    const summary = computeAcademicSessionSummary(events, '2026-12-14', completions);
    assert.equal(summary.totalSessionItems, 2);
    assert.equal(summary.completedSessionItems, 1);
    assert.equal(summary.nextEvent?.id, 'exam');
    const later = computeAcademicSessionSummary(events, '2026-12-20', completions);
    assert.equal(later.nextEvent, null);
    assert.equal(later.overdueUnfinishedEvent?.id, 'exam');
  });

  it('omits bundled recurring classes from an academic pause without altering the source timetable', () => {
    const week = getWeekDates(parseIsoDate('2027-01-11')!, false);
    const settings = { subgroup: 1 as const, department: 'sp' as const, electiveCourse: 'space' as const };
    const normal = buildWeekGrid(scheduleData, settings, week, 'numerator');
    assert.ok(normal.days.some((day) => day.lessons.length > 0));
    const paused = buildWeekGrid(scheduleData, settings, week, 'numerator', undefined, () => false);
    assert.ok(paused.days.every((day) => day.lessons.length === 0));
    assert.equal(paused.activeSlotOrders.length, 0);
  });

  it('combines vacation and retakes with a verified next semester and no fake lesson controls', () => {
    const period: AcademicEvent[] = [
      { ...base, id: 'vacation', scopeType: 'university', eventType: 'holiday', subject: 'Зимові канікули', date: '2027-01-11', endDate: '2027-02-08' },
      { ...base, id: 'retake', scopeType: 'university', eventType: 'retake', subject: 'Ліквідація академічної заборгованості', date: '2027-01-18', endDate: '2027-01-24' },
    ];
    const semester: AcademicEvent = { ...base, id: 'semester', scopeType: 'university', eventType: 'semester_start', subject: 'Новий семестр', date: '2027-02-09' };
    const html = renderToStaticMarkup(React.createElement(AcademicDayEvents, {
      events: period, allEvents: [...period, semester], selectedIso: '2027-01-20',
      isCompleted: () => false, onSelectEvent: () => {}, onOpenPlan: () => {},
    }));
    assert.match(html, /Зимові канікули/);
    assert.match(html, /Період перескладань/);
    assert.match(html, /Наступний підтверджений етап/);
    assert.doesNotMatch(html, /Час уточнюється|Складено|Відмітка відвідуваності/);
    assert.equal((html.match(/data-testid="vacation-state"/g) ?? []).length, 1);
  });
});
