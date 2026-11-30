import {
  isDateInConfirmedSessionInterval,
  type AcademicEvent,
  type FacultyAcademicSource,
} from './academicCalendar';

export type AcademicEmptyDayCoverage = 'outside_session' | 'verified_empty' | 'incomplete';

/** A faculty-wide PARTIAL source is not proof that a group's session is complete. */
export function getAcademicEmptyDayCoverage(
  events: ReadonlyArray<AcademicEvent>,
  source: FacultyAcademicSource | null,
  dateIso: string
): AcademicEmptyDayCoverage {
  if (!isDateInConfirmedSessionInterval(events, dateIso)) return 'outside_session';
  const groupSessionEvents = events.filter((event) =>
    event.confirmationStatus === 'confirmed' &&
    event.scopeType === 'group' &&
    (event.eventType === 'credit' || event.eventType === 'exam')
  );
  return source?.coverageStatus === 'VERIFIED' &&
    groupSessionEvents.length > 0 &&
    groupSessionEvents.every((event) => Boolean(event.sourceUrl && event.lastVerifiedAt))
    ? 'verified_empty'
    : 'incomplete';
}
