import { normalizeGroupHomoglyphs } from '../../../../src/integrations/universities/lnu/lnuParser';

export function knownFaculty(id: string): boolean {
  return /^(?:100[1-9]|101\d|102[0145])$/.test(id);
}

/** Both calendar and reminder delivery must agree on the group and its owner.
 * Never let a supplied faculty override a contradictory catalog or event owner.
 */
export async function academicScope(db: D1Database, university: string, raw: string, faculty: string | null) {
  const label = raw.trim().replace(/^lnu:/, '').trim();
  if (university !== 'lnu' || (faculty && !knownFaculty(faculty)) ||
      !label || label.startsWith('__') || /[|:]/.test(label)) return null;
  const norm = normalizeGroupHomoglyphs(label);
  const id = university + ':' + label;
  const directory = await db.prepare(
    `SELECT id, group_name, faculty_id FROM university_groups
     WHERE (university_id = ? AND group_name_norm = ?) OR (university_id = ? AND id = ?)
     LIMIT 2`
  ).bind(university, norm, university, id).all<{ id: string; group_name: string; faculty_id: string | null }>();
  const rows = directory.results;
  const group = rows[0];
  if (rows.length > 1 || (group && normalizeGroupHomoglyphs(group.group_name) !== norm)) return null;
  const owners = await db.prepare(
    `SELECT DISTINCT faculty_id FROM academic_events INDEXED BY idx_academic_events_group_date
     WHERE university_id = ? AND scope_type = 'group' AND group_id = ?
       AND confirmation_status != 'cancelled' LIMIT 2`
  ).bind(university, group?.id ?? id).all<{faculty_id: string | null}>();
  if (!group || owners.results.length > 1) return null;
  const source = owners.results[0];
  const owner = group.faculty_id || source?.faculty_id;
  if (!owner && !source) return { groupId: group.id, facultyId: null };
  if (!owner || !knownFaculty(owner) || (source && source.faculty_id !== owner) ||
      (faculty && owner !== faculty)) return null;
  return { groupId: group.id, facultyId: owner };
}
