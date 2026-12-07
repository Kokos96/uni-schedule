import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ACADEMIC_SEMESTERS,
  getAllowedHistoryBounds,
  getKyivIsoDate,
  getMonthlyHistoryChunks,
  isDateWithinCurrentSemester,
  resolveAcademicPeriodForDate,
} from '../../src/utils/academicCalendar';

describe('W1A-01 (V5-016): Academic Date Bomb & Calendar-Year Continuity', () => {
  it('resolves verified 2026-autumn on 2026-12-31 and unverified winter break on 2027-01-01 / 2027-01-02 without inventing official dates', () => {
    const dec31 = resolveAcademicPeriodForDate('2026-12-31');
    assert.ok(dec31);
    assert.equal(dec31.id, '2026-autumn');
    assert.equal(dec31.publicationStatus, 'verified');
    assert.equal(dec31.kind, 'semester');

    const jan1 = resolveAcademicPeriodForDate('2027-01-01');
    assert.ok(jan1);
    assert.equal(jan1.id, '2027-winter-break');
    assert.equal(jan1.publicationStatus, 'unverified_period');
    assert.equal(jan1.kind, 'winter_session_or_break');
    assert.equal(jan1.academicYearStart, '2026-09-01');

    const jan2 = resolveAcademicPeriodForDate('2027-01-02');
    assert.ok(jan2);
    assert.equal(jan2.id, '2027-winter-break');
    assert.equal(jan2.publicationStatus, 'unverified_period');

    // Never fabricates unpublished official entries in ACADEMIC_SEMESTERS
    assert.equal(ACADEMIC_SEMESTERS.length, 1);
  });

  it('resolves arbitrary future academic periods explicitly as unverified_period', () => {
    const spring2027 = resolveAcademicPeriodForDate('2027-03-15');
    assert.ok(spring2027);
    assert.equal(spring2027.id, '2027-spring');
    assert.equal(spring2027.kind, 'semester');
    assert.equal(spring2027.publicationStatus, 'unverified_period');

    const summer2027 = resolveAcademicPeriodForDate('2027-07-20');
    assert.ok(summer2027);
    assert.equal(summer2027.kind, 'vacation');
    assert.equal(summer2027.publicationStatus, 'unverified_period');

    const autumn2028 = resolveAcademicPeriodForDate('2028-10-05');
    assert.ok(autumn2028);
    assert.equal(autumn2028.id, '2028-autumn');
    assert.equal(autumn2028.publicationStatus, 'unverified_period');
  });

  it('preserves Autumn 2026 history and allows history backfill across 2026->2027 boundary', () => {
    const boundsJan1 = getAllowedHistoryBounds('2027-01-01');
    assert.equal(boundsJan1.minDate, '2026-09-01');
    assert.equal(boundsJan1.maxDate, '2027-01-15');

    assert.equal(isDateWithinCurrentSemester('2026-10-15', '2027-01-01'), true);
    assert.equal(isDateWithinCurrentSemester('2026-12-31', '2027-01-01'), true);
    assert.equal(isDateWithinCurrentSemester('2027-01-01', '2027-01-01'), true);
    assert.equal(isDateWithinCurrentSemester('2027-01-02', '2027-01-01'), true);
    assert.equal(isDateWithinCurrentSemester('2027-06-01', '2027-01-01'), false);

    // Monthly chunks span 2027-01 back to 2026-09 without failing
    const chunks = getMonthlyHistoryChunks(boundsJan1.minDate, '2027-01-02');
    assert.equal(chunks[0]?.from, '2027-01-01');
    assert.equal(chunks[0]?.to, '2027-01-02');
    assert.equal(chunks[chunks.length - 1]?.from, '2026-09-01');
    assert.ok(chunks.every((c) => c.from >= boundsJan1.minDate && c.to <= boundsJan1.maxDate));
  });

  it('computes Europe/Kyiv date accurately across UTC midnight rollover on New Year Eve', () => {
    // 2026-12-31T22:30:00Z is 2027-01-01 00:30 in Europe/Kyiv (UTC+2)
    const kyivNewYear = new Date('2026-12-31T22:30:00.000Z');
    assert.equal(getKyivIsoDate(kyivNewYear), '2027-01-01');

    // 2026-12-31T21:30:00Z is still 2026-12-31 23:30 in Europe/Kyiv (UTC+2)
    const kyivBeforeMidnight = new Date('2026-12-31T21:30:00.000Z');
    assert.equal(getKyivIsoDate(kyivBeforeMidnight), '2026-12-31');
  });
});
