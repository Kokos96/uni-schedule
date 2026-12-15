import { normalizeGroupHomoglyphs } from '../../../../src/integrations/universities/lnu/lnuParser';

export interface CanonicalGroupResolution {
  groupKey: string;
  groupName: string;
  facultyId: string | null;
  matchedInCatalog: boolean;
}

/**
 * Resolves a raw group name/id against `university_groups` using exact lookup first,
 * falling back to safe Latin/Cyrillic homoglyph comparison ONLY against known catalog rows.
 * Never mutates arbitrary unknown names or merges genuinely distinct groups.
 */
export async function resolveCanonicalGroupKey(
  db: D1Database,
  universityId: string,
  rawGroup: string
): Promise<CanonicalGroupResolution> {
  const trimmed = rawGroup.trim();
  const stripped = trimmed.startsWith(`${universityId}:`)
    ? trimmed.slice(universityId.length + 1).trim()
    : trimmed;
  const fallbackKey = `${universityId}:${stripped}`;

  if (!stripped || stripped.startsWith('__')) {
    return {
      groupKey: fallbackKey,
      groupName: stripped,
      facultyId: null,
      matchedInCatalog: false,
    };
  }

  try {
    const exact = await db
      .prepare(
        `SELECT id, group_name, faculty_id
         FROM university_groups
         WHERE id = ?
         LIMIT 1`
      )
      .bind(fallbackKey)
      .first<{ id: string; group_name: string; faculty_id: string | null }>();

    if (exact && typeof exact.id === 'string' && exact.id.length > 0) {
      return {
        groupKey: exact.id,
        groupName: exact.group_name || stripped,
        facultyId: exact.faculty_id ?? null,
        matchedInCatalog: true,
      };
    }

    const requestedNorm = normalizeGroupHomoglyphs(stripped);
    // V5-030: Indexed B-tree lookup via (university_id, group_name_norm) LIMIT 2
    // so we verify unambiguous single-row match without scanning the full directory.
    try {
      const indexed = await db
        .prepare(
          `SELECT id, group_name, faculty_id
           FROM university_groups
           WHERE university_id = ? AND group_name_norm = ?
           LIMIT 2`
        )
        .bind(universityId, requestedNorm)
        .all<{ id: string; group_name: string; faculty_id: string | null }>();
      const indexedMatches = (indexed.results ?? []).filter(
        (r) => r.group_name && normalizeGroupHomoglyphs(r.group_name) === requestedNorm
      );
      if (indexedMatches.length === 1 && indexedMatches[0]) {
        return {
          groupKey: indexedMatches[0].id,
          groupName: indexedMatches[0].group_name,
          facultyId: indexedMatches[0].faculty_id ?? null,
          matchedInCatalog: true,
        };
      }
      if (indexedMatches.length > 1) {
        // Ambiguous normalized label across multiple distinct groups — never merge!
        return {
          groupKey: fallbackKey,
          groupName: stripped,
          facultyId: null,
          matchedInCatalog: false,
        };
      }
    } catch {
      // Fallback for pre-0012 schemas without group_name_norm column
    }

    const dirRows = await db
      .prepare(
        `SELECT id, group_name, faculty_id
         FROM university_groups
         WHERE university_id = ? AND group_name_norm IS NULL`
      )
      .bind(universityId)
      .all<{ id: string; group_name: string; faculty_id: string | null }>()
      .catch(() =>
        db
          .prepare(
            `SELECT id, group_name, faculty_id
             FROM university_groups
             WHERE university_id = ?`
          )
          .bind(universityId)
          .all<{ id: string; group_name: string; faculty_id: string | null }>()
      );

    const matches = (dirRows.results ?? []).filter(
      (r) => r.group_name && normalizeGroupHomoglyphs(r.group_name) === requestedNorm
    );
    // Only canonicalize when there is an unambiguous single catalog match
    if (matches.length === 1 && matches[0]) {
      return {
        groupKey: matches[0].id,
        groupName: matches[0].group_name,
        facultyId: matches[0].faculty_id ?? null,
        matchedInCatalog: true,
      };
    }
  } catch {
    // Graceful fallback to raw key if catalog lookup is unavailable
  }

  return {
    groupKey: fallbackKey,
    groupName: stripped,
    facultyId: null,
    matchedInCatalog: false,
  };
}
