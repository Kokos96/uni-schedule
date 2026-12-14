import type { AcademicEvent, FacultyAcademicSource } from './academicCalendar';
import { normalizeGroupHomoglyphs } from '../integrations/universities/lnu/lnuParser';

export interface AcademicPayload {
  scopeStatus: 'ok' | 'university_only';
  universityId: string;
  facultyId: string | null;
  groupId: string | null;
  events: AcademicEvent[];
  facultySource: FacultyAcademicSource | null;
}

/** Use the same boundary on the wire and offline. Missing data is not a valid empty result. */
export function matchesAcademicScope(input: unknown, profileKey: string): input is AcademicPayload {
  const [university, faculty, group, ...extra] = profileKey.split('|');
  if (!input || typeof input !== 'object' || extra.length || !university) return false;
  const data = input as Partial<AcademicPayload>;
  const general = data.scopeStatus === 'university_only';
  if (general && (data.facultyId !== null || !group || data.facultySource !== null)) return false;
  if ((!general && data.scopeStatus !== 'ok') || data.universityId !== university ||
      (!general && faculty && data.facultyId !== faculty) || !Array.isArray(data.events)) return false;
  if (group) {
    if ((!general && !data.facultyId) || typeof data.groupId !== 'string' ||
        !data.groupId.startsWith(university + ':') ||
        normalizeGroupHomoglyphs(data.groupId) !== normalizeGroupHomoglyphs(
          group.startsWith(university + ':') ? group : university + ':' + group)) return false;
  } else if (data.groupId != null || (data.facultyId ?? '') !== faculty) return false;

  const source = data.facultySource;
  if (source !== null && (!source || source.universityId !== university ||
      source.facultyId !== data.facultyId || typeof source.facultyName !== 'string')) return false;

  return data.events.every(event => {
    if (!event || event.universityId !== university || typeof event.id !== 'string' ||
        typeof event.subject !== 'string' || !event.subject.trim() ||
        typeof event.date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(event.date) ||
        !['confirmed','tentative','needs_review'].includes(event.confirmationStatus) ||
        !['exam','credit','consultation','lesson','retake','holiday','practice','semester_start','semester_end'].includes(event.eventType)) return false;
    if (event.scopeType === 'university') return !event.groupId && !event.facultyId;
    if (!data.facultyId || event.facultyId !== data.facultyId) return false;
    if (event.scopeType === 'faculty') return !event.groupId;
    return event.scopeType === 'group' && !!group && event.groupId === data.groupId;
  });
}
