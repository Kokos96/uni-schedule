import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatIsoDate,
  getWeekDates,
  isWeekendDate,
  parseIsoDate,
  resolveVisibleScheduleDate,
  shiftWeekVisibleScheduleDate,
  stepVisibleScheduleDate,
} from '../../src/utils/date';

interface MinimalEvent {
  confirmationStatus: 'confirmed' | 'unconfirmed';
  eventType: 'exam' | 'credit' | 'consultation' | 'holiday';
}

function makeVisibilityPredicate(
  showWeekends: boolean,
  eventsByIso: Record<string, MinimalEvent[]> = {}
): (date: Date) => boolean {
  return (date: Date) => {
    if (showWeekends || !isWeekendDate(date)) return true;
    const events = eventsByIso[formatIsoDate(date)] ?? [];
    return events.some(
      (ev) =>
        ev.confirmationStatus === 'confirmed' &&
        (ev.eventType === 'exam' || ev.eventType === 'credit')
    );
  };
}

describe('Weekend Visibility Regression (v5.2.0)', () => {
  it('1. showWeekends=false displays only Mon-Fri (5 days) with no forced selectedIso weekend leak', () => {
    const isVisible = makeVisibilityPredicate(false);
    // Start on Saturday 2026-12-19
    const resolved = resolveVisibleScheduleDate(parseIsoDate('2026-12-19')!, 1, isVisible);
    assert.equal(formatIsoDate(resolved), '2026-12-21'); // Monday
    const week = getWeekDates(resolved, true).filter(isVisible).map(formatIsoDate);
    assert.deepEqual(week, [
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
    ]);
  });

  it('2 & 3. Friday -> next goes to Monday; Monday -> prev goes to Friday when showWeekends=false', () => {
    const isVisible = makeVisibilityPredicate(false);
    const friday = parseIsoDate('2026-12-18')!;
    const monday = parseIsoDate('2026-12-21')!;

    assert.equal(formatIsoDate(stepVisibleScheduleDate(friday, 1, isVisible)), '2026-12-21');
    assert.equal(formatIsoDate(stepVisibleScheduleDate(monday, -1, isVisible)), '2026-12-18');
  });

  it('4 & 5. Launching or pressing Today on Saturday/Sunday resolves to next visible day (Monday)', () => {
    const isVisible = makeVisibilityPredicate(false);
    assert.equal(formatIsoDate(resolveVisibleScheduleDate(parseIsoDate('2026-12-19')!, 1, isVisible)), '2026-12-21');
    assert.equal(formatIsoDate(resolveVisibleScheduleDate(parseIsoDate('2026-12-20')!, 1, isVisible)), '2026-12-21');
  });

  it('6. Week shifts keep target week and never land on hidden weekends even from an exam Saturday', () => {
    const events: Record<string, MinimalEvent[]> = {
      '2026-12-19': [{ confirmationStatus: 'confirmed', eventType: 'exam' }],
    };
    const isVisible = makeVisibilityPredicate(false, events);
    const examSat = parseIsoDate('2026-12-19')!;

    // +1 week from Sat Dec 19 -> target week Dec 21..25 (snaps Sat Dec 26 back to Fri Dec 25, does NOT skip Dec 21..25!)
    assert.equal(formatIsoDate(shiftWeekVisibleScheduleDate(examSat, 1, isVisible)), '2026-12-25');
    // -1 week from Sat Dec 19 -> target week Dec 7..11 (snaps Sat Dec 12 back to Fri Dec 11)
    assert.equal(formatIsoDate(shiftWeekVisibleScheduleDate(examSat, -1, isVisible)), '2026-12-11');
  });

  it('7. showWeekends=true displays all 7 days and steps day-by-day', () => {
    const isVisible = makeVisibilityPredicate(true);
    const friday = parseIsoDate('2026-12-18')!;
    const saturday = stepVisibleScheduleDate(friday, 1, isVisible);
    const sunday = stepVisibleScheduleDate(saturday, 1, isVisible);

    assert.equal(formatIsoDate(saturday), '2026-12-19');
    assert.equal(formatIsoDate(sunday), '2026-12-20');
    assert.equal(getWeekDates(saturday, true).filter(isVisible).length, 7);
  });

  it('8. Confirmed exam/credit on weekend remains visible when showWeekends=false; unconfirmed or consultation does not', () => {
    const events: Record<string, MinimalEvent[]> = {
      '2026-12-19': [{ confirmationStatus: 'confirmed', eventType: 'exam' }],
      '2026-12-20': [{ confirmationStatus: 'unconfirmed', eventType: 'exam' }],
      '2026-12-26': [{ confirmationStatus: 'confirmed', eventType: 'consultation' }],
      '2026-12-27': [{ confirmationStatus: 'confirmed', eventType: 'credit' }],
    };
    const isVisible = makeVisibilityPredicate(false, events);

    // Friday Dec 18 -> Saturday Dec 19 (confirmed exam) -> Monday Dec 21 (Sunday Dec 20 unconfirmed is skipped)
    const fri = parseIsoDate('2026-12-18')!;
    const next1 = stepVisibleScheduleDate(fri, 1, isVisible);
    const next2 = stepVisibleScheduleDate(next1, 1, isVisible);
    assert.equal(formatIsoDate(next1), '2026-12-19');
    assert.equal(formatIsoDate(next2), '2026-12-21');

    // Week of Dec 21..27 includes Mon-Fri + Sun Dec 27 (confirmed credit), excludes Sat Dec 26 (consultation)
    const week2 = getWeekDates(parseIsoDate('2026-12-21')!, true).filter(isVisible).map(formatIsoDate);
    assert.deepEqual(week2, [
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-27',
    ]);
  });

  it('9. Toggling showWeekends from true to false immediately resolves a selected weekend to next visible day', () => {
    const requestedSaturday = parseIsoDate('2026-12-19')!;
    const visibleWhenTrue = resolveVisibleScheduleDate(requestedSaturday, 1, makeVisibilityPredicate(true));
    assert.equal(formatIsoDate(visibleWhenTrue), '2026-12-19');

    const visibleWhenFalse = resolveVisibleScheduleDate(requestedSaturday, 1, makeVisibilityPredicate(false));
    assert.equal(formatIsoDate(visibleWhenFalse), '2026-12-21');
  });

  it('10. Handles month, year, and leap-year boundaries cleanly', () => {
    const isVisible = makeVisibilityPredicate(false);

    // Month boundary: Fri 2026-10-30 -> Mon 2026-11-02 and back
    assert.equal(formatIsoDate(stepVisibleScheduleDate(parseIsoDate('2026-10-30')!, 1, isVisible)), '2026-11-02');
    assert.equal(formatIsoDate(stepVisibleScheduleDate(parseIsoDate('2026-11-02')!, -1, isVisible)), '2026-10-30');

    // Year boundary: Fri 2027-12-31 -> Mon 2028-01-03 and back
    assert.equal(formatIsoDate(stepVisibleScheduleDate(parseIsoDate('2027-12-31')!, 1, isVisible)), '2028-01-03');
    assert.equal(formatIsoDate(stepVisibleScheduleDate(parseIsoDate('2028-01-03')!, -1, isVisible)), '2027-12-31');

    // Leap year boundary: Fri 2028-02-25 -> Mon 2028-02-28 -> Tue 2028-02-29
    assert.equal(formatIsoDate(stepVisibleScheduleDate(parseIsoDate('2028-02-25')!, 1, isVisible)), '2028-02-28');
    assert.equal(formatIsoDate(stepVisibleScheduleDate(parseIsoDate('2028-02-28')!, 1, isVisible)), '2028-02-29');
  });
});
