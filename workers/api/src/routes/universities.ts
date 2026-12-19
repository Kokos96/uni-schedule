import {
  getVerifiedLnuPrograms,
  hasVerifiedLnuCatalogForFaculty,
  resolveVerifiedLnuGroupMetadata,
  validateLnuAcademicSelection,
} from '../../../../src/data/lnuAcademicCatalog';
import { LnuAdapter } from '../../../../src/integrations/universities/lnu/lnuAdapter';
import {
  inferCourseFromGroupName,
  normalizeGroupHomoglyphs,
} from '../../../../src/integrations/universities/lnu/lnuParser';
import { listUniversities } from '../../../../src/integrations/universities/registry';
import type {
  NormalizedSchedule,
  ScheduleLesson,
} from '../../../../src/integrations/universities/types';
import {
  MAX_HISTORY_CHUNK_DAYS,
  addDaysIso,
  daysBetweenIso,
  getAllowedHistoryBounds,
  getKyivIsoDate,
  isValidIsoDate,
} from '../../../../src/utils/academicCalendar';
import { errorResponse, jsonResponse } from '../security';
import {
  persistHistorySliceAtomically,
  persistScheduleWindowAtomically,
} from '../utils/schedulePersistence';
import type { Env } from '../types';

const lnuAdapter = new LnuAdapter();
/** Standard /api/schedule returns active window (last 14d + upcoming) to keep responses slim. */
const ACTIVE_SCHEDULE_LOOKBACK_DAYS = 14;

type HistoryBackfillOutcome = {
  schedule: NormalizedSchedule;
  cacheHit: boolean;
  fetchedFromUpstream: boolean;
};

/** Per-isolate in-flight deduplication for concurrent history requests on the same group+range. */
const inFlightHistoryBackfills = new Map<string, Promise<HistoryBackfillOutcome>>();

function rangesTouchOrOverlapIso(
  aFrom: string | null | undefined,
  aTo: string | null | undefined,
  bFrom: string,
  bTo: string
): boolean {
  if (!aFrom || !aTo) return false;
  return addDaysIso(aTo, 1) >= bFrom && addDaysIso(bTo, 1) >= aFrom;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : fallback;
}

function isFreshTimestamp(iso: string | null, ttlSeconds: number): boolean {
  if (!iso) return false;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return false;
  return Date.now() - ms < ttlSeconds * 1000;
}

async function computeContentHash(lessons: readonly ScheduleLesson[]): Promise<string> {
  const canonical = JSON.stringify(
    lessons.map((l) => [
      l.id,
      l.date ?? '',
      l.startTime,
      l.endTime,
      l.subject,
      l.lessonType,
      l.teacher ?? '',
      l.room ?? '',
      l.building ?? '',
      l.subgroup ?? 0,
      l.isElective ?? false,
      l.electiveKey ?? '',
      l.trackNumber ?? 0,
      l.weekType ?? '',
      l.groupLabel ?? '',
      l.status ?? 'active',
    ])
  );
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(canonical)
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function handleListUniversities(
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const dbRows = await env.DB.prepare(
    `SELECT id, name, short_name, city, support_status, source_url FROM universities ORDER BY id ASC`
  ).all<{
    id: string;
    name: string;
    short_name: string;
    city: string;
    support_status: 'live' | 'manual_only';
    source_url: string | null;
  }>();

  const registryMeta = new Map(listUniversities().map((u) => [u.id, u]));
  const rows = dbRows.results ?? [];
  const universities =
    rows.length > 0
      ? rows.map((row) => {
          const meta = registryMeta.get(row.id);
          return {
            id: row.id,
            name: row.name,
            shortName: row.short_name,
            city: row.city,
            supportStatus: row.support_status,
            capabilities: meta?.capabilities ?? {
              hasFaculties: false,
              hasPrograms: false,
              hasCourses: false,
              hasGroups: false,
              hasSubgroups: true,
            },
            sourceNote: meta?.sourceNote ?? '',
          };
        })
      : listUniversities();

  return jsonResponse({ universities }, 200, corsHeaders, {
    'Cache-Control': 'public, max-age=3600',
  });
}

export async function handleGetFaculties(
  uniId: string,
  corsHeaders: Record<string, string>
): Promise<Response> {
  if (uniId === 'lnu') {
    const faculties = await lnuAdapter.getFaculties();
    return jsonResponse({ faculties }, 200, corsHeaders, {
      'Cache-Control': 'public, max-age=3600',
    });
  }
  if (uniId === 'other') {
    return jsonResponse({ faculties: [] }, 200, corsHeaders, {
      'Cache-Control': 'public, max-age=3600',
    });
  }
  return errorResponse('NOT_FOUND', 'Університет не знайдено', 404, corsHeaders);
}

export async function handleGetGroups(
  uniId: string,
  url: URL,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  if (uniId !== 'lnu' && uniId !== 'other') {
    return errorResponse('NOT_FOUND', 'Університет не знайдено', 404, corsHeaders);
  }

  const courseParam = url.searchParams.get('course');
  if (courseParam !== null && courseParam !== '' && !/^[1-6]$/.test(courseParam)) {
    return errorResponse('VALIDATION_ERROR', 'Курс має бути від 1 до 6', 400, corsHeaders);
  }

  if (uniId === 'other') {
    return jsonResponse({ groups: [] }, 200, corsHeaders);
  }

  const query = (url.searchParams.get('q') ?? '').trim().toLowerCase();
  const queryHomoglyph = query ? normalizeGroupHomoglyphs(query) : '';
  const facultyFilter = (url.searchParams.get('facultyId') ?? '').trim();
  const programFilter = (url.searchParams.get('programId') ?? '').trim();
  const courseFilter = courseParam ? Number(courseParam) : undefined;

  const groupsTtl = parsePositiveInt(env.GROUPS_CACHE_TTL_SECONDS, 86400);

  // Track directory sync freshness in schedule_sync_logs separately from per-group schedule caching
  const directoryLogKey = 'lnu:__directory__';
  const [firstGroup, dirSyncRow] = await Promise.all([
    env.DB.prepare(
      `SELECT 1 AS present FROM university_groups WHERE university_id = ? LIMIT 1`
    )
      .bind('lnu')
      .first<{ present: number }>(),
    env.DB.prepare(
      `SELECT synced_at, entries_count
       FROM schedule_sync_logs
       WHERE group_id = ? AND status = 'success'
       ORDER BY synced_at DESC
       LIMIT 1`
    )
      .bind(directoryLogKey)
      .first<{ synced_at: string | null; entries_count: number }>(),
  ]);

  const hasFreshDirectory =
    firstGroup !== null &&
    Boolean(dirSyncRow && dirSyncRow.entries_count > 0) &&
    isFreshTimestamp(dirSyncRow?.synced_at ?? null, groupsTtl);

  if (!hasFreshDirectory) {
    const now = new Date().toISOString();
    try {
      const upstreamGroups = await lnuAdapter.getGroups(undefined, {
        ttlMs: groupsTtl * 1000,
        forceRefresh: true,
      });

      if (upstreamGroups.length === 0) {
        await env.DB.prepare(
          `INSERT INTO schedule_sync_logs (id, group_id, status, entries_count, error_message, synced_at)
           VALUES (?, ?, 'skipped', 0, ?, ?)`
        )
          .bind(crypto.randomUUID(), directoryLogKey, 'Порожній список груп від ЛНУ', now)
          .run();

        if (!firstGroup) {
          return errorResponse(
            'UPSTREAM_UNAVAILABLE',
            'Не вдалося завантажити перелік груп із сервера ЛНУ',
            502,
            corsHeaders
          );
        }
      } else {
        const capped = upstreamGroups.slice(0, 5000);
        const statements = capped.map((g) => {
          const verified = resolveVerifiedLnuGroupMetadata(g.name);
          const inferredCourse = g.course ?? inferCourseFromGroupName(g.name) ?? null;
          const groupNameNorm = normalizeGroupHomoglyphs(g.name);
          return env.DB.prepare(
            `INSERT INTO university_groups (
               id, university_id, faculty_id, course, group_code, group_name, group_name_norm, created_at
             ) VALUES (?, 'lnu', ?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET
               faculty_id = COALESCE(excluded.faculty_id, university_groups.faculty_id),
               course = COALESCE(excluded.course, university_groups.course),
               group_name = excluded.group_name,
               group_name_norm = excluded.group_name_norm`
          ).bind(
            `lnu:${g.name}`,
            verified?.facultyId ?? null,
            inferredCourse,
            g.name,
            g.name,
            groupNameNorm,
            now
          );
        });

        // Batch in chunks of 100 statements for D1 limits
        for (let i = 0; i < statements.length; i += 100) {
          await env.DB.batch(statements.slice(i, i + 100));
        }

        await env.DB.prepare(
          `INSERT INTO schedule_sync_logs (id, group_id, status, entries_count, error_message, synced_at)
           VALUES (?, ?, 'success', ?, NULL, ?)`
        )
          .bind(crypto.randomUUID(), directoryLogKey, capped.length, now)
          .run();
      }
    } catch (err) {
      const errMsg =
        err instanceof Error ? err.message.slice(0, 240) : 'Upstream groups sync failed';
      await env.DB.prepare(
        `INSERT INTO schedule_sync_logs (id, group_id, status, entries_count, error_message, synced_at)
         VALUES (?, ?, 'error', 0, ?, ?)`
      )
        .bind(crypto.randomUUID(), directoryLogKey, errMsg, now)
        .run();

      if (!firstGroup) {
        return errorResponse(
          'UPSTREAM_UNAVAILABLE',
          'Не вдалося завантажити перелік груп із сервера ЛНУ',
          502,
          corsHeaders
        );
      }
    }
  }

  // Null courses still need the original name-based inference. Keep raw names
  // for homoglyph search because legacy normalized values may be missing.
  const groupsQuery = courseFilter
    ? env.DB.prepare(
        `SELECT group_code, group_name, course
         FROM university_groups
         WHERE university_id = 'lnu'
           AND (course = ? OR course IS NULL)
         ORDER BY group_name ASC`
      ).bind(courseFilter)
    : env.DB.prepare(
        `SELECT group_code, group_name, course
         FROM university_groups
         WHERE university_id = 'lnu'
         ORDER BY group_name ASC`
      );
  const dbGroups = await groupsQuery
    .all<{ group_code: string; group_name: string; course: number | null }>();

  const includeAll = url.searchParams.get('includeAll') === '1';
  const activeFaculty = !includeAll && facultyFilter && facultyFilter !== '0' ? facultyFilter : null;
  const activeProgram = !includeAll && programFilter ? programFilter : null;

  // Narrow searches before resolving catalog metadata. Keep the unfiltered
  // path free of an extra array pass.
  const rows = dbGroups.results ?? [];
  const matches = query
    ? rows.filter((row) =>
        row.group_name.toLowerCase().includes(query) ||
        normalizeGroupHomoglyphs(row.group_name).includes(queryHomoglyph))
    : rows;
  const filtered = matches
    .map((row) => {
      const verified = resolveVerifiedLnuGroupMetadata(row.group_name);
      const effectiveCourse = row.course ?? inferCourseFromGroupName(row.group_name) ?? null;
      return {
        row,
        verified,
        effectiveCourse,
      };
    })
    .filter(({ verified, effectiveCourse }) => {
      // Strict verified academic hierarchy filtering:
      // Never include unknown/unverified groups in faculty-scoped or program-scoped results.
      if (activeFaculty) {
        if (!verified || verified.facultyId !== activeFaculty) {
          return false;
        }
      }
      if (activeProgram) {
        if (!verified || verified.programId !== activeProgram) {
          return false;
        }
      }
      if (courseFilter) {
        if (effectiveCourse !== courseFilter) {
          return false;
        }
      }
      return true;
    })
    .map(({ row, verified, effectiveCourse }) => ({
      id: row.group_code,
      name: row.group_name,
      ...(verified ? { facultyId: verified.facultyId, facultyVerified: true } : { facultyVerified: false }),
      ...(verified ? { programId: verified.programId, programName: verified.programName } : {}),
      ...(effectiveCourse ? { course: effectiveCourse } : {}),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'uk'));

  const verifiedCount = filtered.filter((g) => g.facultyVerified).length;
  const unverifiedCount = filtered.length - verifiedCount;
  const programs = activeFaculty ? getVerifiedLnuPrograms(activeFaculty) : [];

  return jsonResponse(
    {
      groups: filtered,
      programs,
      meta: {
        facultyId: activeFaculty,
        programId: activeProgram,
        includeAll,
        verifiedCount,
        unverifiedCount,
        hasVerifiedCatalog: activeFaculty ? hasVerifiedLnuCatalogForFaculty(activeFaculty) : true,
        upstreamFacultyDiscoverySupported: false,
      },
    },
    200,
    corsHeaders,
    { 'Cache-Control': 'public, max-age=300' }
  );
}

interface ScheduleEntryRow {
  lesson_id: string;
  lesson_date: string | null;
  day_of_week: number;
  pair_number: number;
  start_time: string;
  end_time: string;
  subject: string;
  lesson_type: string;
  teacher: string | null;
  room: string | null;
  building: string | null;
  subgroup: number | null;
  is_elective: number;
  elective_key?: string | null;
  track_number?: number | null;
  week_type?: string | null;
  group_label?: string | null;
  status: string;
  updated_at: string;
}

async function readCachedGroupSchedule(
  db: D1Database,
  groupKey: string,
  groupName: string,
  fetchedAt: string,
  coverage?: {
    sourceType?: 'dated' | 'recurring' | null;
    coveredFrom?: string | null;
    coveredTo?: string | null;
    facultyId?: string | null;
    historyAvailableFrom?: string | null;
  },
  range?: { minDate?: string; maxDate?: string; allowEmpty?: boolean }
): Promise<NormalizedSchedule | null> {
  const conditions = ['group_id = ?'];
  const params: unknown[] = [groupKey];
  if (range?.minDate && range?.maxDate) {
    conditions.push('lesson_date >= ? AND lesson_date <= ?');
    params.push(range.minDate, range.maxDate);
  } else if (range?.minDate) {
    conditions.push('(lesson_date IS NULL OR lesson_date >= ?)');
    params.push(range.minDate);
  }

  // sql-safe-clause: conditions contains static parameterized SQL fragments only
  const entries = await db
    .prepare(
      `SELECT lesson_id, lesson_date, day_of_week, pair_number, start_time, end_time,
              subject, lesson_type, teacher, room, building, subgroup, is_elective,
              status, updated_at, elective_key, track_number, week_type, group_label
       FROM schedule_entries
       WHERE ${conditions.join(' AND ')}
       ORDER BY lesson_date ASC, pair_number ASC`
    )
    .bind(...params)
    .all<ScheduleEntryRow>();

  const rows = entries.results ?? [];
  if (rows.length === 0 && !range?.allowEmpty) return null;

  const effectiveCoveredFrom =
    range?.minDate && coverage?.coveredFrom && coverage.coveredFrom < range.minDate
      ? range.minDate
      : coverage?.coveredFrom ?? range?.minDate ?? undefined;
  const effectiveCoveredTo = range?.maxDate ?? coverage?.coveredTo ?? undefined;
  const historyAvailableFrom = coverage?.historyAvailableFrom ?? coverage?.coveredFrom ?? undefined;

  return {
    universityId: 'lnu',
    universityName: 'ЛНУ ім. Івана Франка',
    ...(coverage?.facultyId ? { facultyId: coverage.facultyId } : {}),
    groupId: groupName,
    groupName,
    fetchedAt,
    sourceType: coverage?.sourceType ?? (rows.every((r) => r.lesson_date) ? 'dated' : 'recurring'),
    ...(effectiveCoveredFrom ? { coveredFrom: effectiveCoveredFrom } : {}),
    ...(effectiveCoveredTo ? { coveredTo: effectiveCoveredTo } : {}),
    ...(historyAvailableFrom ? { historyAvailableFrom } : {}),
    lessons: rows.map((r) => {
      return {
        id: r.lesson_id,
        ...(r.lesson_date ? { date: r.lesson_date } : {}),
        dayOfWeek: r.day_of_week,
        number: r.pair_number,
        startTime: r.start_time,
        endTime: r.end_time,
        subject: r.subject,
        lessonType: r.lesson_type,
        ...(r.teacher ? { teacher: r.teacher } : {}),
        ...(r.room ? { room: r.room } : {}),
        ...(r.building ? { building: r.building } : {}),
        ...(r.subgroup === 1 || r.subgroup === 2 ? { subgroup: r.subgroup } : {}),
        ...(r.is_elective === 1 ? { isElective: true } : {}),
        ...(r.elective_key ? { electiveKey: r.elective_key } : {}),
        ...(r.track_number != null ? { trackNumber: r.track_number } : {}),
        ...(r.week_type ? { weekType: r.week_type as ScheduleLesson['weekType'] } : {}),
        ...(r.group_label ? { groupLabel: r.group_label } : {}),
        status: (r.status as ScheduleLesson['status']) ?? 'active',
        universityId: 'lnu',
        updatedAt: r.updated_at,
      };
    }),
    warnings: [],
  };
}

export async function handleGetSchedule(
  url: URL,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const universityId = (url.searchParams.get('universityId') ?? 'lnu').trim();
  const groupName = (url.searchParams.get('group') ?? url.searchParams.get('groupId') ?? '').trim();
  const facultyId = (url.searchParams.get('facultyId') ?? '0').trim();
  const programId = (url.searchParams.get('programId') ?? '').trim();
  const courseParam = url.searchParams.get('course');
  const force = url.searchParams.get('force') === '1';

  if (universityId === 'other') {
    return errorResponse(
      'UNSUPPORTED_UNIVERSITY',
      'Автоматичне отримання розкладу для обраного університету ще не підключено.',
      400,
      corsHeaders
    );
  }
  if (universityId !== 'lnu') {
    return errorResponse('NOT_FOUND', 'Університет не знайдено', 404, corsHeaders);
  }
  if (!groupName || groupName.length > 64) {
    return errorResponse('VALIDATION_ERROR', 'Вкажіть коректну назву групи', 400, corsHeaders);
  }

  const course =
    courseParam && /^[1-6]$/.test(courseParam) ? Number(courseParam) : undefined;
  let resolvedGroupName = groupName;
  let groupKey = `${universityId}:${resolvedGroupName}`;
  const cacheTtl = parsePositiveInt(env.SCHEDULE_CACHE_TTL_SECONDS, 21600);

  const groupRow = await env.DB.prepare(
    `SELECT id, faculty_id, last_synced_at, content_hash,
            schedule_source_type, covered_from, covered_to
     FROM university_groups WHERE id = ?`
  )
    .bind(groupKey)
    .first<{
      id: string;
      faculty_id?: string | null;
      last_synced_at: string | null;
      content_hash: string | null;
      schedule_source_type: 'dated' | 'recurring' | null;
      covered_from: string | null;
      covered_to: string | null;
    }>();

  let effectiveGroupRow = groupRow;
  if (!effectiveGroupRow) {
    const requestedNorm = normalizeGroupHomoglyphs(groupName);
    // V5-030: Indexed B-tree lookup via (university_id, group_name_norm) LIMIT 2
    // so ambiguous duplicate normalized labels are never silently merged.
    let indexedMatch: typeof groupRow & { group_name?: string } | null = null;
    try {
      const indexedRes = await env.DB.prepare(
        `SELECT id, faculty_id, group_name, last_synced_at, content_hash,
                schedule_source_type, covered_from, covered_to
         FROM university_groups
         WHERE university_id = ? AND group_name_norm = ?
         LIMIT 2`
      )
        .bind(universityId, requestedNorm)
        .all<{
          id: string;
          faculty_id?: string | null;
          group_name: string;
          last_synced_at: string | null;
          content_hash: string | null;
          schedule_source_type: 'dated' | 'recurring' | null;
          covered_from: string | null;
          covered_to: string | null;
        }>();
      const hits = indexedRes.results ?? [];
      if (hits.length === 1) {
        indexedMatch = hits[0] ?? null;
      }
    } catch {
      indexedMatch = null;
    }

    if (indexedMatch && indexedMatch.group_name) {
      effectiveGroupRow = indexedMatch;
      resolvedGroupName = indexedMatch.group_name;
      groupKey = indexedMatch.id;
    } else {
      const dirRows = await env.DB.prepare(
        `SELECT id, faculty_id, group_name, last_synced_at, content_hash,
                schedule_source_type, covered_from, covered_to
         FROM university_groups WHERE university_id = ? AND group_name_norm IS NULL`
      ).bind(universityId).all<{
        id: string;
        faculty_id?: string | null;
        group_name: string;
        last_synced_at: string | null;
        content_hash: string | null;
        schedule_source_type: 'dated' | 'recurring' | null;
        covered_from: string | null;
        covered_to: string | null;
      }>().catch(() =>
        env.DB.prepare(
          `SELECT id, faculty_id, group_name, last_synced_at, content_hash,
                  schedule_source_type, covered_from, covered_to
           FROM university_groups WHERE university_id = ?`
        ).bind(universityId).all<{
          id: string;
          faculty_id?: string | null;
          group_name: string;
          last_synced_at: string | null;
          content_hash: string | null;
          schedule_source_type: 'dated' | 'recurring' | null;
          covered_from: string | null;
          covered_to: string | null;
        }>()
      );
      const homoglyphMatch = (dirRows.results ?? []).find(
        (r) => normalizeGroupHomoglyphs(r.group_name) === requestedNorm
      );
      if (homoglyphMatch) {
        effectiveGroupRow = homoglyphMatch;
        resolvedGroupName = homoglyphMatch.group_name;
        groupKey = homoglyphMatch.id;
      }
    }
  }

  const requestedFaculty = facultyId && facultyId !== '0' ? facultyId : null;
  const requestedProgram = programId || null;
  const academicCheck = validateLnuAcademicSelection({
    groupName: resolvedGroupName,
    facultyId: requestedFaculty,
    programId: requestedProgram,
  });
  if (!academicCheck.ok) {
    return errorResponse('ACADEMIC_MISMATCH', academicCheck.reason, 400, corsHeaders);
  }

  const verifiedMeta = academicCheck.verified;
  const verifiedFacultyId = verifiedMeta?.facultyId ?? null;
  const inferredCourse = inferCourseFromGroupName(resolvedGroupName) ?? null;

  const facultyMatches =
    !requestedFaculty ||
    !verifiedFacultyId ||
    verifiedFacultyId === requestedFaculty;

  const cacheCoverage = effectiveGroupRow
    ? {
        sourceType: effectiveGroupRow.schedule_source_type,
        coveredFrom: effectiveGroupRow.covered_from,
        coveredTo: effectiveGroupRow.covered_to,
        facultyId: verifiedFacultyId,
      }
    : undefined;

  // Serve shared group cache if fresh, faculty-compatible, and not force-refreshed.
  // Keep standard /api/schedule responses slim (active window: last 14d + upcoming) while
  // advertising full D1 `historyAvailableFrom` for on-demand /api/schedule/history requests.
  // W1A-02 (V5-017): Allow confirmed valid empty active windows (e.g. Winter Session / Vacation)
  // to hit cache when `covered_to >= todayKyivIso`, preventing cache-miss stampedes.
  const todayKyivIso = getKyivIsoDate();
  const activeMinDate = addDaysIso(todayKyivIso, -ACTIVE_SCHEDULE_LOOKBACK_DAYS);
  const canServeEmptyActiveWindow = Boolean(
    effectiveGroupRow?.covered_to && effectiveGroupRow.covered_to >= todayKyivIso
  );
  if (!force && effectiveGroupRow && facultyMatches && isFreshTimestamp(effectiveGroupRow.last_synced_at, cacheTtl)) {
    const cached = await readCachedGroupSchedule(
      env.DB,
      groupKey,
      resolvedGroupName,
      effectiveGroupRow.last_synced_at!,
      cacheCoverage,
      { minDate: activeMinDate, allowEmpty: canServeEmptyActiveWindow }
    );
    if (cached) {
      return jsonResponse(
        { schedule: cached, cacheHit: true, stale: false },
        200,
        corsHeaders,
        { 'Cache-Control': 'public, max-age=300' }
      );
    }
  }

  const now = new Date().toISOString();
  try {
    const rawFresh = await lnuAdapter.fetchSchedule({
      universityId,
      facultyId: verifiedFacultyId ?? undefined,
      course: inferredCourse ?? course,
      groupId: resolvedGroupName,
      groupName: resolvedGroupName,
    });
    // Ensure fresh response carries ONLY verified faculty identity (matching cached responses).
    const fresh: NormalizedSchedule = {
      ...rawFresh,
      ...(verifiedFacultyId ? { facultyId: verifiedFacultyId } : { facultyId: undefined }),
    };
    if (!verifiedFacultyId) {
      delete fresh.facultyId;
    }

    if (fresh.lessons.length === 0) {
      const isConfirmedValidEmptyWindow =
        fresh.sourceType === 'dated' &&
        isValidIsoDate(fresh.coveredFrom) &&
        isValidIsoDate(fresh.coveredTo);

      if (isConfirmedValidEmptyWindow) {
        const emptyCanMergeCoverage = rangesTouchOrOverlapIso(
          effectiveGroupRow?.covered_from,
          effectiveGroupRow?.covered_to,
          fresh.coveredFrom!,
          fresh.coveredTo!
        );
        const persistedEmptyFrom = emptyCanMergeCoverage
          ? effectiveGroupRow!.covered_from! < fresh.coveredFrom!
            ? effectiveGroupRow!.covered_from!
            : fresh.coveredFrom!
          : fresh.coveredFrom!;
        const persistedEmptyTo = emptyCanMergeCoverage
          ? effectiveGroupRow!.covered_to! > fresh.coveredTo!
            ? effectiveGroupRow!.covered_to!
            : fresh.coveredTo!
          : fresh.coveredTo!;
        const historyAvailFrom =
          effectiveGroupRow?.covered_from &&
          isValidIsoDate(effectiveGroupRow.covered_from) &&
          effectiveGroupRow.covered_from < fresh.coveredFrom!
            ? effectiveGroupRow.covered_from
            : fresh.coveredFrom!;

        const resolvedGroupNorm = normalizeGroupHomoglyphs(resolvedGroupName);
        await env.DB.batch([
          env.DB.prepare(
            `INSERT OR IGNORE INTO university_groups (
               id, university_id, faculty_id, course, group_code, group_name, group_name_norm, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).bind(
            groupKey,
            universityId,
            verifiedFacultyId,
            inferredCourse,
            resolvedGroupName,
            resolvedGroupName,
            resolvedGroupNorm,
            now
          ),
          env.DB.prepare(
            `DELETE FROM schedule_entries
             WHERE group_id = ? AND lesson_date IS NOT NULL
               AND lesson_date >= ? AND lesson_date <= ?
               AND NOT EXISTS (
                 SELECT 1 FROM university_groups
                 WHERE id = ? AND last_synced_at IS NOT NULL AND last_synced_at > ?
               )`
          ).bind(groupKey, fresh.coveredFrom!, fresh.coveredTo!, groupKey, now),
          env.DB.prepare(
            `UPDATE university_groups
             SET last_synced_at = ?,
                 schedule_source_type = 'dated',
                 covered_from = ?,
                 covered_to = ?,
                 group_name_norm = COALESCE(NULLIF(group_name_norm, ''), ?)
             WHERE id = ?
               AND (last_synced_at IS NULL OR last_synced_at <= ?)`
          ).bind(now, persistedEmptyFrom, persistedEmptyTo, resolvedGroupNorm, groupKey, now),
          env.DB.prepare(
            `INSERT INTO schedule_sync_logs (id, group_id, status, entries_count, error_message, synced_at)
             VALUES (?, ?, 'success', 0, 'valid_empty_window', ?)`
          ).bind(crypto.randomUUID(), groupKey, now),
        ]);

        return jsonResponse(
          {
            schedule: {
              ...fresh,
              fetchedAt: now,
              // V5-017: Return the actual empty slice window [fresh.coveredFrom, fresh.coveredTo]
              // (NOT persistedEmptyFrom) so frontend mergeScheduleHistory(..., { allowEmptySlice: true })
              // preserves cached autumn lessons while advancing coveredTo!
              coveredFrom: fresh.coveredFrom,
              coveredTo: fresh.coveredTo,
              historyAvailableFrom: historyAvailFrom,
            },
            cacheHit: false,
            stale: false,
          },
          200,
          corsHeaders
        );
      }

      await env.DB.prepare(
        `INSERT INTO schedule_sync_logs (id, group_id, status, entries_count, error_message, synced_at)
         VALUES (?, ?, 'skipped', 0, ?, ?)`
      )
        .bind(
          crypto.randomUUID(),
          groupKey,
          fresh.warnings[0] ?? 'Порожній розклад від джерела',
          now
        )
        .run();

      // Preserve existing cached schedule (bounded to active window) if upstream returned an unverified/warning empty
      if (effectiveGroupRow?.last_synced_at && facultyMatches) {
        const staleCache = await readCachedGroupSchedule(
          env.DB,
          groupKey,
          resolvedGroupName,
          effectiveGroupRow.last_synced_at,
          cacheCoverage,
          { minDate: activeMinDate }
        );
        if (staleCache) {
          staleCache.warnings.push(
            'Сервер університету повернув порожній розклад — показано останню збережену версію.'
          );
          return jsonResponse(
            { schedule: staleCache, cacheHit: true, stale: true },
            200,
            corsHeaders
          );
        }
      }

      return jsonResponse(
        { schedule: fresh, cacheHit: false, stale: false },
        200,
        corsHeaders
      );
    }

    const contentHash = await computeContentHash(fresh.lessons);

    // Ensure parent university_groups row exists BEFORE inserting schedule_entries.
    // Never write untrusted user-supplied facultyId or course into university_groups.
    const resolvedGroupNorm = normalizeGroupHomoglyphs(resolvedGroupName);
    await env.DB.prepare(
      `INSERT OR IGNORE INTO university_groups (
         id, university_id, faculty_id, course, group_code, group_name, group_name_norm, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        groupKey,
        universityId,
        verifiedFacultyId,
        inferredCourse,
        resolvedGroupName,
        resolvedGroupName,
        resolvedGroupNorm,
        now
      )
      .run();

    const isDatedRefresh =
      (fresh.sourceType ?? 'dated') === 'dated' &&
      Boolean(fresh.coveredFrom) &&
      Boolean(fresh.coveredTo);

    const rangesTouchOrOverlap = (
      aFrom: string | null | undefined,
      aTo: string | null | undefined,
      bFrom: string,
      bTo: string
    ): boolean => {
      if (!aFrom || !aTo) return false;
      const addOneDay = (iso: string): string => {
        const d = new Date(`${iso}T00:00:00Z`);
        d.setUTCDate(d.getUTCDate() + 1);
        return d.toISOString().slice(0, 10);
      };
      return addOneDay(aTo) >= bFrom && addOneDay(bTo) >= aFrom;
    };

    const canMergeCoverage =
      isDatedRefresh &&
      rangesTouchOrOverlap(
        effectiveGroupRow?.covered_from,
        effectiveGroupRow?.covered_to,
        fresh.coveredFrom!,
        fresh.coveredTo!
      );

    // Only extend covered_from..covered_to when old and new windows touch or overlap.
    // If there is an unfetched gap, keep fresh's exact confirmed bounds so we never
    // falsely claim coverage across missing dates (while still keeping historical rows).
    const mergedCoveredFrom = canMergeCoverage
      ? effectiveGroupRow!.covered_from! < fresh.coveredFrom!
        ? effectiveGroupRow!.covered_from!
        : fresh.coveredFrom!
      : (fresh.coveredFrom ?? effectiveGroupRow?.covered_from ?? null);
    const mergedCoveredTo = canMergeCoverage
      ? effectiveGroupRow!.covered_to! > fresh.coveredTo!
        ? effectiveGroupRow!.covered_to!
        : fresh.coveredTo!
      : (fresh.coveredTo ?? effectiveGroupRow?.covered_to ?? null);

    const publishMetadataStmt = env.DB.prepare(
      `UPDATE university_groups
       SET faculty_id = COALESCE(?, faculty_id),
           course = COALESCE(?, course),
           content_hash = ?,
           last_synced_at = ?,
           schedule_source_type = ?,
           covered_from = ?,
           covered_to = ?,
           group_name_norm = COALESCE(NULLIF(group_name_norm, ''), ?)
       WHERE id = ?
         AND (last_synced_at IS NULL OR last_synced_at <= ?)`
    ).bind(
      verifiedFacultyId,
      inferredCourse,
      contentHash,
      now,
      fresh.sourceType ?? 'dated',
      mergedCoveredFrom,
      mergedCoveredTo,
      resolvedGroupNorm,
      groupKey,
      now
    );

    // W1A-06 (V5-025): Persist schedule window atomically with deterministic row IDs,
    // monotonic `updated_at` conflict guard, and single-batch D1 transaction so concurrent
    // multi-instance refreshes never wipe or 2x duplicate `schedule_entries`.
    if (effectiveGroupRow?.content_hash !== contentHash) {
      await persistScheduleWindowAtomically({
        db: env.DB,
        groupKey,
        lessons: fresh.lessons,
        nowIso: now,
        isDatedRefresh,
        coveredFrom: fresh.coveredFrom,
        coveredTo: fresh.coveredTo,
        publishMetadataStmt,
      });
    } else {
      await publishMetadataStmt.run();
    }

    await env.DB.prepare(
      `INSERT INTO schedule_sync_logs (id, group_id, status, entries_count, error_message, synced_at)
       VALUES (?, ?, 'success', ?, NULL, ?)`
    )
      .bind(crypto.randomUUID(), groupKey, fresh.lessons.length, now)
      .run();

    // Return slim active window (last 14d + upcoming) with historyAvailableFrom metadata
    const mergedSchedule = await readCachedGroupSchedule(
      env.DB,
      groupKey,
      resolvedGroupName,
      now,
      {
        sourceType: fresh.sourceType ?? 'dated',
        coveredFrom: mergedCoveredFrom,
        coveredTo: mergedCoveredTo,
        facultyId: verifiedFacultyId,
        historyAvailableFrom: mergedCoveredFrom,
      },
      { minDate: activeMinDate }
    );

    return jsonResponse(
      { schedule: mergedSchedule ?? fresh, cacheHit: false, stale: false },
      200,
      corsHeaders,
      force ? undefined : { 'Cache-Control': 'public, max-age=300' }
    );
  } catch (err) {
    const errMsg =
      err instanceof Error ? err.message.slice(0, 240) : 'Upstream sync failed';
    await env.DB.prepare(
      `INSERT INTO schedule_sync_logs (id, group_id, status, entries_count, error_message, synced_at)
       VALUES (?, ?, 'error', 0, ?, ?)`
    )
      .bind(crypto.randomUUID(), groupKey, errMsg, now)
      .run();

    if (effectiveGroupRow?.last_synced_at && facultyMatches) {
      const staleCache = await readCachedGroupSchedule(
        env.DB,
        groupKey,
        resolvedGroupName,
        effectiveGroupRow.last_synced_at,
        cacheCoverage,
        { minDate: activeMinDate }
      );
      if (staleCache) {
        staleCache.warnings.push(
          'Сервер університету тимчасово недоступний — показано кешований розклад.'
        );
        return jsonResponse(
          { schedule: staleCache, cacheHit: true, stale: true },
          200,
          corsHeaders
        );
      }
    }

    return errorResponse(
      'UPSTREAM_UNAVAILABLE',
      'Не вдалося отримати розклад із сервера університету',
      502,
      corsHeaders
    );
  }
}

/**
 * On-demand historical schedule backfill for any supported LNU group.
 * - Serves from D1 immediately (`cacheHit: true`, 0 upstream calls) when D1 already covers `[from, to]`.
 * - Otherwise deduplicates concurrent requests per isolate, fetches ONLY the missing historical slice
 *   (never overlapping or overwriting the active rolling window), persists idempotently into D1,
 *   and updates `covered_from` only when contiguous with existing coverage.
 */
export async function handleGetScheduleHistory(
  url: URL,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const universityId = (url.searchParams.get('universityId') ?? 'lnu').trim();
  const groupName = (url.searchParams.get('group') ?? url.searchParams.get('groupId') ?? '').trim();
  const facultyId = (url.searchParams.get('facultyId') ?? '0').trim();
  const programId = (url.searchParams.get('programId') ?? '').trim();
  const from = (url.searchParams.get('from') ?? '').trim();
  const to = (url.searchParams.get('to') ?? '').trim();

  if (universityId !== 'lnu') {
    return errorResponse('UNSUPPORTED_UNIVERSITY', 'Підтримується лише університет lnu', 400, corsHeaders);
  }
  if (!groupName || groupName.length > 64) {
    return errorResponse('VALIDATION_ERROR', 'Необхідно вказати коректну назву групи', 400, corsHeaders);
  }
  if (!isValidIsoDate(from) || !isValidIsoDate(to) || from > to) {
    return errorResponse('VALIDATION_ERROR', 'Некоректний діапазон історичних дат (from/to)', 400, corsHeaders);
  }
  const historyBounds = getAllowedHistoryBounds(getKyivIsoDate());
  if (from < historyBounds.minDate || to > historyBounds.maxDate) {
    return errorResponse(
      'OUT_OF_SEMESTER_BOUNDS',
      `Історія доступна в межах дозволеного академічного періоду (${historyBounds.minDate} — ${historyBounds.maxDate})`,
      400,
      corsHeaders
    );
  }
  if (daysBetweenIso(from, to) > MAX_HISTORY_CHUNK_DAYS) {
    return errorResponse(
      'RANGE_TOO_LARGE',
      `За один запит можна завантажити не більше ${MAX_HISTORY_CHUNK_DAYS} днів історії`,
      400,
      corsHeaders
    );
  }

  let resolvedGroupName = groupName;
  let groupKey = `${universityId}:${groupName}`;

  let groupRow = await env.DB.prepare(
    `SELECT id, faculty_id, group_name, last_synced_at, schedule_source_type, covered_from, covered_to
     FROM university_groups
     WHERE id = ?
     LIMIT 1`
  )
    .bind(groupKey)
    .first<{
      id: string;
      faculty_id: string | null;
      group_name: string;
      last_synced_at: string | null;
      schedule_source_type: 'dated' | 'recurring' | null;
      covered_from: string | null;
      covered_to: string | null;
    }>();

  if (!groupRow) {
    const requestedNorm = normalizeGroupHomoglyphs(groupName);
    let indexedHistoryMatch: {
      id: string;
      faculty_id: string | null;
      group_name: string;
      last_synced_at: string | null;
      schedule_source_type: 'dated' | 'recurring' | null;
      covered_from: string | null;
      covered_to: string | null;
    } | null = null;
    try {
      const indexedHistoryRes = await env.DB.prepare(
        `SELECT id, faculty_id, group_name, last_synced_at, schedule_source_type, covered_from, covered_to
         FROM university_groups
         WHERE university_id = ? AND group_name_norm = ?
         LIMIT 2`
      )
        .bind(universityId, requestedNorm)
        .all<{
          id: string;
          faculty_id: string | null;
          group_name: string;
          last_synced_at: string | null;
          schedule_source_type: 'dated' | 'recurring' | null;
          covered_from: string | null;
          covered_to: string | null;
        }>();
      const hits = indexedHistoryRes.results ?? [];
      if (hits.length === 1) {
        indexedHistoryMatch = hits[0] ?? null;
      }
    } catch {
      indexedHistoryMatch = null;
    }

    if (indexedHistoryMatch) {
      groupRow = indexedHistoryMatch;
      resolvedGroupName = indexedHistoryMatch.group_name;
      groupKey = indexedHistoryMatch.id;
    } else {
      const dirRows = await env.DB.prepare(
        `SELECT id, faculty_id, group_name, last_synced_at, schedule_source_type, covered_from, covered_to
         FROM university_groups WHERE university_id = ? AND group_name_norm IS NULL`
      )
        .bind(universityId)
        .all<{
          id: string;
          faculty_id: string | null;
          group_name: string;
          last_synced_at: string | null;
          schedule_source_type: 'dated' | 'recurring' | null;
          covered_from: string | null;
          covered_to: string | null;
        }>()
        .catch(() =>
          env.DB.prepare(
            `SELECT id, faculty_id, group_name, last_synced_at, schedule_source_type, covered_from, covered_to
             FROM university_groups WHERE university_id = ?`
          )
            .bind(universityId)
            .all<{
              id: string;
              faculty_id: string | null;
              group_name: string;
              last_synced_at: string | null;
              schedule_source_type: 'dated' | 'recurring' | null;
              covered_from: string | null;
              covered_to: string | null;
            }>()
        );
      const homoglyphMatch = (dirRows.results ?? []).find(
        (r) => normalizeGroupHomoglyphs(r.group_name) === requestedNorm
      );
      if (homoglyphMatch) {
        groupRow = homoglyphMatch;
        resolvedGroupName = homoglyphMatch.group_name;
        groupKey = homoglyphMatch.id;
      }
    }
  }

  const validation = validateLnuAcademicSelection({
    facultyId: facultyId && facultyId !== '0' ? facultyId : null,
    programId: programId || null,
    groupName: resolvedGroupName,
  });
  if (!validation.ok) {
    return errorResponse('VALIDATION_ERROR', validation.reason ?? 'Несумісні параметри профілю', 400, corsHeaders);
  }

  // Only persist verified catalog metadata — never trust an unverified client facultyId query param (V5-021).
  const verifiedFacultyId = validation.verified?.facultyId ?? null;
  const inferredCourse = inferCourseFromGroupName(resolvedGroupName) ?? null;

  const rangeMarker = `history_backfill:${from}..${to}`;

  // 1. Fast path (cross-isolate via D1): either contiguous coverage OR exact non-contiguous
  //    historical slice already persisted in D1 -> serve directly with 0 upstream requests!
  const coveredContiguously = Boolean(
    groupRow?.covered_from &&
      groupRow.covered_to &&
      groupRow.covered_from <= from &&
      groupRow.covered_to >= to
  );
  const sliceAlreadyBackfilled = coveredContiguously
    ? true
    : Boolean(
        await env.DB.prepare(
          `SELECT 1 AS hit FROM schedule_sync_logs
           WHERE group_id = ? AND status = 'success' AND error_message = ?
           LIMIT 1`
        )
          .bind(groupKey, rangeMarker)
          .first<{ hit: number }>()
      );

  if (sliceAlreadyBackfilled) {
    const cachedSlice = await readCachedGroupSchedule(
      env.DB,
      groupKey,
      resolvedGroupName,
      groupRow?.last_synced_at ?? new Date().toISOString(),
      {
        sourceType: groupRow?.schedule_source_type ?? 'dated',
        coveredFrom: from,
        coveredTo: to,
        facultyId: verifiedFacultyId ?? groupRow?.faculty_id,
        historyAvailableFrom: groupRow?.covered_from ?? from,
      },
      { minDate: from, maxDate: to, allowEmpty: true }
    );
    return jsonResponse(
      {
        schedule: cachedSlice,
        cacheHit: true,
        fetchedFromUpstream: false,
      },
      200,
      corsHeaders
    );
  }

  // 2. Deduplicated upstream backfill for the missing slice (never overlapping active window!)
  const dedupKey = `${groupKey}::${from}::${to}`;
  let pending = inFlightHistoryBackfills.get(dedupKey);
  if (!pending) {
    pending = (async (): Promise<HistoryBackfillOutcome> => {
      const now = new Date().toISOString();
      // Clamp upper bound ONLY if [from, to] starts before existing covered_from and overlaps it,
      // so historical backfill NEVER overwrites already-covered active rolling window.
      const fetchTo =
        groupRow?.covered_from && from < groupRow.covered_from && to >= groupRow.covered_from
          ? addDaysIso(groupRow.covered_from, -1)
          : to;

      if (fetchTo >= from) {
        const rawHistory = await lnuAdapter.fetchSchedule(
          {
            universityId,
            facultyId: verifiedFacultyId ?? undefined,
            course: inferredCourse ?? undefined,
            groupId: resolvedGroupName,
            groupName: resolvedGroupName,
          },
          { from, to: fetchTo }
        );

        // Ensure parent group row exists with populated group_name_norm (V5-030)
        const historyGroupNorm = normalizeGroupHomoglyphs(resolvedGroupName);
        await env.DB.prepare(
          `INSERT OR IGNORE INTO university_groups (
             id, university_id, faculty_id, course, group_code, group_name, group_name_norm, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            groupKey,
            universityId,
            verifiedFacultyId,
            inferredCourse,
            resolvedGroupName,
            resolvedGroupName,
            historyGroupNorm,
            now
          )
          .run();

        // Filter strictly to requested [from, fetchTo] so stray dates never pollute active window
        const boundedLessons = rawHistory.lessons.filter(
          (l) => typeof l.date === 'string' && l.date >= from && l.date <= fetchTo
        );

        // Extend university_groups.covered_from ONLY if contiguous/overlapping with existing coverage
        const contiguousWithExisting =
          !groupRow?.covered_from ||
          rangesTouchOrOverlapIso(groupRow.covered_from, groupRow.covered_to ?? groupRow.covered_from, from, fetchTo);
        const nextCoveredFrom =
          contiguousWithExisting && (!groupRow?.covered_from || from < groupRow.covered_from)
            ? from
            : (groupRow?.covered_from ?? null);
        const nextCoveredTo =
          contiguousWithExisting && (!groupRow?.covered_to || fetchTo > groupRow.covered_to)
            ? fetchTo
            : (groupRow?.covered_to ?? fetchTo);

        const updateCovStmt = env.DB.prepare(
          `UPDATE university_groups
           SET faculty_id = COALESCE(?, faculty_id),
               course = COALESCE(?, course),
               schedule_source_type = COALESCE(schedule_source_type, 'dated'),
               covered_from = COALESCE(?, covered_from),
               covered_to = COALESCE(?, covered_to)
           WHERE id = ?`
        ).bind(verifiedFacultyId, inferredCourse, nextCoveredFrom, nextCoveredTo, groupKey);

        // Record exact confirmed range marker in schedule_sync_logs (status='success' satisfies CHECK constraint)
        const logSliceStmt = env.DB.prepare(
          `INSERT INTO schedule_sync_logs (id, group_id, status, entries_count, error_message, synced_at)
           VALUES (?, ?, 'success', ?, ?, ?)`
        ).bind(crypto.randomUUID(), groupKey, boundedLessons.length, rangeMarker, now);

        // V5-025: Persist historical slice atomically with deterministic PKs (no random-UUID 2x duplication).
        await persistHistorySliceAtomically({
          db: env.DB,
          groupKey,
          lessons: boundedLessons,
          nowIso: now,
          from,
          to: fetchTo,
          postStmts: [updateCovStmt, logSliceStmt],
        });
      }

      const refreshedMeta = await env.DB.prepare(
        `SELECT covered_from, covered_to, last_synced_at FROM university_groups WHERE id = ? LIMIT 1`
      )
        .bind(groupKey)
        .first<{ covered_from: string | null; covered_to: string | null; last_synced_at: string | null }>();

      const resultSchedule = await readCachedGroupSchedule(
        env.DB,
        groupKey,
        resolvedGroupName,
        refreshedMeta?.last_synced_at ?? now,
        {
          sourceType: 'dated',
          coveredFrom: from,
          coveredTo: to,
          facultyId: verifiedFacultyId ?? groupRow?.faculty_id,
          historyAvailableFrom: refreshedMeta?.covered_from ?? from,
        },
        { minDate: from, maxDate: to, allowEmpty: true }
      );

      return {
        schedule: resultSchedule!,
        cacheHit: false,
        fetchedFromUpstream: fetchTo >= from,
      };
    })().finally(() => {
      inFlightHistoryBackfills.delete(dedupKey);
    });
    inFlightHistoryBackfills.set(dedupKey, pending);
  }

  try {
    const outcome = await pending;
    return jsonResponse(outcome, 200, corsHeaders);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message.slice(0, 240) : 'History backfill failed';
    await env.DB.prepare(
      `INSERT INTO schedule_sync_logs (id, group_id, status, entries_count, error_message, synced_at)
       VALUES (?, ?, 'error', 0, ?, ?)`
    )
      .bind(crypto.randomUUID(), groupKey, errMsg, new Date().toISOString())
      .run()
      .catch(() => {});

    return errorResponse(
      'UPSTREAM_UNAVAILABLE',
      'Не вдалося завантажити історію розкладу з сервера університету',
      502,
      corsHeaders
    );
  }
}
