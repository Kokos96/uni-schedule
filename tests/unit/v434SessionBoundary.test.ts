import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isDateInConfirmedSessionInterval,
  type AcademicEvent,
} from '../../src/utils/academicCalendar';

function event(id: string, date: string, eventType: AcademicEvent['eventType'], confirmationStatus: AcademicEvent['confirmationStatus'] = 'confirmed'): AcademicEvent {
  return {
    id, date, eventType, confirmationStatus, subject: id,
    universityId: 'lnu', scopeType: 'group', academicYear: '2026-2027',
    semesterId: '2026-autumn', lastVerifiedAt: '2026-11-29T00:00:00Z',
  };
}

test('confirmed session interval derives from profile events and excludes unrelated periods', () => {
  const events = [
    event('holiday', '2026-12-01', 'holiday'),
    event('unverified', '2026-12-05', 'exam', 'tentative'),
    event('first-credit', '2026-12-14', 'credit'),
    event('last-exam', '2027-01-08', 'exam'),
    event('semester-start', '2027-02-09', 'semester_start'),
  ];
  assert.equal(isDateInConfirmedSessionInterval(events, '2026-12-13'), false);
  assert.equal(isDateInConfirmedSessionInterval(events, '2026-12-14'), true);
  assert.equal(isDateInConfirmedSessionInterval(events, '2026-12-23'), true);
  assert.equal(isDateInConfirmedSessionInterval(events, '2027-01-08'), true);
  assert.equal(isDateInConfirmedSessionInterval(events, '2027-01-09'), false);
  assert.equal(isDateInConfirmedSessionInterval([event('holiday', '2026-12-24', 'holiday')], '2026-12-24'), false);
});
