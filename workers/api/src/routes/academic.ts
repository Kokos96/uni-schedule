import { errorResponse, jsonResponse, parseJsonBody } from '../security';
import { resolveCanonicalGroupKey } from '../utils/groupCanonicalization';
import type { AuthContext, Env } from '../types';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_COMPLETIONS_PER_BATCH = 100;
const SOURCE_CHECK_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours

interface AcademicEventRow {
  id: string;
  university_id: string;
  scope_type: 'university' | 'faculty' | 'group';
  faculty_id: string | null;
  group_id: string | null;
  applicable_groups_json: string | null;
  academic_year: string;
  semester_id: string;
  event_type: string;
  subject: string;
  event_date: string;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;
  teacher: string | null;
  classroom: string | null;
  building: string | null;
  description: string | null;
  source_url: string | null;
  source_hash: string | null;
  source_published_at: string | null;
  last_verified_at: string;
  confirmation_status: string;
  updated_at: string;
}

interface AcademicSourceRow {
  id: string;
  university_id: string;
  faculty_id: string;
  faculty_name: string;
  source_url: string | null;
  coverage_status: string;
  etag: string | null;
  last_modified: string | null;
  content_hash: string | null;
  discovered_files_count: number;
  covered_groups_count: number;
  events_count: number;
  change_detected: number;
  last_checked_at: string;
  note: string | null;
}

interface AcademicCompletionRow {
  event_id: string;
  completed: number;
  note: string | null;
  updated_at: string;
}

function normalizeGroupId(universityId: string, rawGroup: string | null): string | null {
  if (!rawGroup) return null;
  const trimmed = rawGroup.trim();
  if (!trimmed) return null;
  if (trimmed.includes(':')) return trimmed;
  return `${universityId}:${trimmed}`;
}

function mapEventRow(row: AcademicEventRow) {
  let applicableGroups: string[] | undefined;
  if (row.applicable_groups_json) {
    try {
      const parsed = JSON.parse(row.applicable_groups_json);
      if (Array.isArray(parsed)) {
        applicableGroups = parsed.filter((x): x is string => typeof x === 'string');
      }
    } catch {
      // Ignore malformed JSON
    }
  }
  return {
    id: row.id,
    universityId: row.university_id,
    scopeType: row.scope_type,
    facultyId: row.faculty_id ?? undefined,
    groupId: row.group_id ?? undefined,
    applicableGroups,
    academicYear: row.academic_year,
    semesterId: row.semester_id,
    eventType: row.event_type,
    subject: row.subject,
    date: row.event_date,
    endDate: row.end_date ?? undefined,
    startTime: row.start_time ?? undefined,
    endTime: row.end_time ?? undefined,
    teacher: row.teacher ?? undefined,
    classroom: row.classroom ?? undefined,
    building: row.building ?? undefined,
    description: row.description ?? undefined,
    sourceUrl: row.source_url ?? undefined,
    sourceHash: row.source_hash ?? undefined,
    sourcePublishedAt: row.source_published_at ?? undefined,
    lastVerifiedAt: row.last_verified_at,
    confirmationStatus: row.confirmation_status,
  };
}

function mapSourceRow(row: AcademicSourceRow) {
  return {
    id: row.id,
    universityId: row.university_id,
    facultyId: row.faculty_id,
    facultyName: row.faculty_name,
    sourceUrl: row.source_url ?? undefined,
    coverageStatus: row.coverage_status,
    discoveredFilesCount: row.discovered_files_count,
    coveredGroupsCount: row.covered_groups_count,
    eventsCount: row.events_count,
    changeDetected: row.change_detected === 1,
    lastCheckedAt: row.last_checked_at,
    note: row.note ?? undefined,
  };
}

export async function handleGetAcademicCalendar(
  url: URL,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const universityId = (url.searchParams.get('universityId') || 'lnu').trim().toLowerCase();
  const rawGroup = url.searchParams.get('group') || url.searchParams.get('groupId');
  let groupId = normalizeGroupId(universityId, rawGroup);
  let facultyId = url.searchParams.get('facultyId')?.trim() || null;
  const from = url.searchParams.get('from')?.trim() || null;
  const to = url.searchParams.get('to')?.trim() || null;

  if (from && !ISO_DATE_RE.test(from)) {
    return errorResponse('VALIDATION_ERROR', 'Параметр from має бути у форматі YYYY-MM-DD', 400, corsHeaders);
  }
  if (to && !ISO_DATE_RE.test(to)) {
    return errorResponse('VALIDATION_ERROR', 'Параметр to має бути у форматі YYYY-MM-DD', 400, corsHeaders);
  }

  // W1A-05 (V5-020): Resolve canonical group key (handles Latin/Cyrillic homoglyphs) & facultyId from catalog
  if (groupId && rawGroup) {
    const canonical = await resolveCanonicalGroupKey(env.DB, universityId, rawGroup);
    if (canonical.matchedInCatalog) {
      groupId = canonical.groupKey;
      if (!facultyId && canonical.facultyId) {
        facultyId = canonical.facultyId;
      }
    }
  }

  // Strictly profile-scoped query (university + optional faculty + optional group)
  const scopeConditions: string[] = [`scope_type = 'university'`];
  const binds: unknown[] = [universityId];

  if (facultyId) {
    scopeConditions.push(`(scope_type = 'faculty' AND faculty_id = ?)`);
    binds.push(facultyId);
  }
  if (groupId) {
    scopeConditions.push(`(scope_type = 'group' AND group_id = ?)`);
    binds.push(groupId);
  }

  const dateClauses: string[] = [];
  if (from) {
    dateClauses.push(`COALESCE(end_date, event_date) >= ?`);
    binds.push(from);
  }
  if (to) {
    dateClauses.push(`event_date <= ?`);
    binds.push(to);
  }

  const whereSql = [
    `university_id = ?`,
    `confirmation_status != 'cancelled'`,
    `(${scopeConditions.join(' OR ')})`,
    ...dateClauses,
  ].join(' AND ');

  try {
    const eventsRes = await env.DB.prepare(
      `SELECT id, university_id, scope_type, faculty_id, group_id, applicable_groups_json,
              academic_year, semester_id, event_type, subject, event_date, end_date,
              start_time, end_time, teacher, classroom, building, description,
              source_url, source_hash, source_published_at, last_verified_at,
              confirmation_status, updated_at
       FROM academic_events
       WHERE ${whereSql}
       ORDER BY event_date ASC, COALESCE(start_time, '99:99') ASC, subject ASC
       LIMIT 300`
    )
      .bind(...binds)
      .all<AcademicEventRow>();

    let facultySourceRow: AcademicSourceRow | null = null;
    if (facultyId) {
      facultySourceRow = await env.DB.prepare(
        `SELECT id, university_id, faculty_id, faculty_name, source_url, coverage_status,
                etag, last_modified, content_hash, discovered_files_count,
                covered_groups_count, events_count, change_detected, last_checked_at, note
         FROM academic_sources
         WHERE university_id = ? AND faculty_id = ?
         LIMIT 1`
      )
        .bind(universityId, facultyId)
        .first<AcademicSourceRow>();
    }

    const events = (eventsRes.results ?? []).map(mapEventRow);
    const facultySource = facultySourceRow
      ? mapSourceRow(facultySourceRow)
      : facultyId
        ? {
            id: `src_${universityId}_${facultyId}`,
            universityId,
            facultyId,
            facultyName: '',
            coverageStatus: 'NOT_PUBLISHED',
            discoveredFilesCount: 0,
            coveredGroupsCount: 0,
            eventsCount: 0,
            changeDetected: false,
            lastCheckedAt: new Date().toISOString(),
            note: 'Офіційний розклад сесії для цього факультету ще не опублікований',
          }
        : null;

    return jsonResponse(
      {
        universityId,
        facultyId,
        groupId,
        events,
        facultySource,
        generatedAt: new Date().toISOString(),
      },
      200,
      corsHeaders,
      { 'Cache-Control': 'public, max-age=300' }
    );
  } catch {
    // Graceful degradation if migration 0011 hasn't been applied yet
    return jsonResponse(
      {
        universityId,
        facultyId,
        groupId,
        events: [],
        facultySource: null,
        generatedAt: new Date().toISOString(),
      },
      200,
      corsHeaders
    );
  }
}

export async function handleGetAcademicSources(
  url: URL,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const universityId = (url.searchParams.get('universityId') || 'lnu').trim().toLowerCase();
  try {
    const res = await env.DB.prepare(
      `SELECT id, university_id, faculty_id, faculty_name, source_url, coverage_status,
              etag, last_modified, content_hash, discovered_files_count,
              covered_groups_count, events_count, change_detected, last_checked_at, note
       FROM academic_sources
       WHERE university_id = ?
       ORDER BY faculty_name ASC`
    )
      .bind(universityId)
      .all<AcademicSourceRow>();

    return jsonResponse(
      {
        universityId,
        sources: (res.results ?? []).map(mapSourceRow),
      },
      200,
      corsHeaders,
      { 'Cache-Control': 'public, max-age=300' }
    );
  } catch {
    return jsonResponse({ universityId, sources: [] }, 200, corsHeaders);
  }
}

export async function handleGetAcademicCompletions(
  auth: AuthContext,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  try {
    const res = await env.DB.prepare(
      `SELECT event_id, completed, note, updated_at
       FROM academic_event_completions
       WHERE user_id = ?
       ORDER BY updated_at DESC`
    )
      .bind(auth.userId)
      .all<AcademicCompletionRow>();

    return jsonResponse(
      {
        completions: (res.results ?? []).map((r) => ({
          eventId: r.event_id,
          completed: r.completed === 1,
          note: r.note ?? undefined,
          updatedAt: r.updated_at,
        })),
      },
      200,
      corsHeaders,
      { 'Cache-Control': 'private, no-store' }
    );
  } catch {
    return jsonResponse({ completions: [] }, 200, corsHeaders, { 'Cache-Control': 'private, no-store' });
  }
}

export async function handleUpsertAcademicCompletions(
  request: Request,
  auth: AuthContext,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const parsed = await parseJsonBody<{
    completions?: unknown;
    eventId?: unknown;
    completed?: unknown;
    note?: unknown;
    updatedAt?: unknown;
  }>(request);

  if (!parsed.ok) {
    return errorResponse('BAD_REQUEST', parsed.message, 400, corsHeaders);
  }

  const rawItems = Array.isArray(parsed.data.completions)
    ? parsed.data.completions
    : typeof parsed.data.eventId === 'string'
      ? [parsed.data]
      : null;

  if (!rawItems) {
    return errorResponse(
      'VALIDATION_ERROR',
      'Очікується масив completions або об’єкт із eventId',
      400,
      corsHeaders
    );
  }

  if (rawItems.length > MAX_COMPLETIONS_PER_BATCH) {
    return errorResponse(
      'VALIDATION_ERROR',
      `Максимум ${MAX_COMPLETIONS_PER_BATCH} записів за один запит`,
      400,
      corsHeaders
    );
  }

  const now = new Date().toISOString();
  const statements: D1PreparedStatement[] = [];
  const accepted: Array<{ eventId: string; completed: boolean; note?: string; updatedAt: string }> = [];

  for (const item of rawItems) {
    if (typeof item !== 'object' || item === null) {
      return errorResponse('VALIDATION_ERROR', 'Некоректний елемент completion', 400, corsHeaders);
    }
    const obj = item as Record<string, unknown>;
    const eventId = typeof obj.eventId === 'string' ? obj.eventId.trim() : '';
    if (!eventId || eventId.length > 96) {
      return errorResponse('VALIDATION_ERROR', 'Некоректний eventId', 400, corsHeaders);
    }
    if (typeof obj.completed !== 'boolean') {
      return errorResponse('VALIDATION_ERROR', 'Поле completed має бути boolean', 400, corsHeaders);
    }
    const note =
      typeof obj.note === 'string' ? obj.note.trim().slice(0, 300) || null : null;
    const parsedMs =
      typeof obj.updatedAt === 'string' ? Date.parse(obj.updatedAt) : Number.NaN;
    const maxAllowedMs = Date.now() + 5 * 60 * 1000; // V5-031: clamp future clock skew (+5 min)
    const updatedAt = Number.isNaN(parsedMs)
      ? now
      : new Date(Math.min(parsedMs, maxAllowedMs)).toISOString();

    statements.push(
      env.DB.prepare(
        `INSERT INTO academic_event_completions (user_id, event_id, completed, note, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(user_id, event_id) DO UPDATE SET
           completed = CASE WHEN excluded.updated_at >= academic_event_completions.updated_at THEN excluded.completed ELSE academic_event_completions.completed END,
           note = CASE WHEN excluded.updated_at >= academic_event_completions.updated_at THEN excluded.note ELSE academic_event_completions.note END,
           updated_at = CASE WHEN excluded.updated_at >= academic_event_completions.updated_at THEN excluded.updated_at ELSE academic_event_completions.updated_at END`
      ).bind(auth.userId, eventId, obj.completed ? 1 : 0, note, updatedAt)
    );
    accepted.push({
      eventId,
      completed: obj.completed,
      note: note ?? undefined,
      updatedAt,
    });
  }

  if (statements.length > 0) {
    await env.DB.batch(statements);
  }

  return jsonResponse(
    { synced: accepted.length, completions: accepted },
    200,
    corsHeaders,
    { 'Cache-Control': 'private, no-store' }
  );
}

/**
 * Lightweight, bounded conditional HTTP check for official faculty academic sources.
 * Uses If-None-Match / If-Modified-Since with a 6-hour cooldown.
 * NEVER auto-publishes unverified PDF changes — only flags `change_detected = 1` for review.
 */
export async function checkAcademicSourcesFreshness(
  env: Env,
  nowUtc: Date = new Date(),
  fetchImpl: typeof fetch = fetch
): Promise<{ checked: number; changesDetected: number }> {
  const cutoffIso = new Date(nowUtc.getTime() - SOURCE_CHECK_COOLDOWN_MS).toISOString();
  let rows: AcademicSourceRow[] = [];
  try {
    const res = await env.DB.prepare(
      `SELECT id, university_id, faculty_id, faculty_name, source_url, coverage_status,
              etag, last_modified, content_hash, discovered_files_count,
              covered_groups_count, events_count, change_detected, last_checked_at, note
       FROM academic_sources
       WHERE source_url IS NOT NULL AND source_url != ''
         AND last_checked_at < ?
       ORDER BY last_checked_at ASC
       LIMIT 3`
    )
      .bind(cutoffIso)
      .all<AcademicSourceRow>();
    rows = res.results ?? [];
  } catch {
    return { checked: 0, changesDetected: 0 };
  }

  let checked = 0;
  let changesDetected = 0;
  const nowIso = nowUtc.toISOString();

  for (const row of rows) {
    if (!row.source_url) continue;
    checked += 1;
    try {
      const headers: Record<string, string> = {
        'User-Agent': 'UniSchedule-AcademicMonitor/4.3.4',
      };
      if (row.etag) headers['If-None-Match'] = row.etag;
      if (row.last_modified) headers['If-Modified-Since'] = row.last_modified;

      const resp = await fetchImpl(row.source_url, {
        method: 'HEAD',
        headers,
        signal: AbortSignal.timeout(5_000),
      });
      await resp.body?.cancel?.().catch(() => {});
      if (resp.status === 304) {
        await env.DB.prepare(
          `UPDATE academic_sources SET last_checked_at = ? WHERE id = ?`
        )
          .bind(nowIso, row.id)
          .run();
        continue;
      }

      const nextEtag = resp.headers.get('etag');
      const nextLastMod = resp.headers.get('last-modified');
      const changed =
        (row.etag && nextEtag && row.etag !== nextEtag) ||
        (row.last_modified && nextLastMod && row.last_modified !== nextLastMod);

      if (changed) changesDetected += 1;

      await env.DB.prepare(
        `UPDATE academic_sources
         SET etag = COALESCE(?, etag),
             last_modified = COALESCE(?, last_modified),
             change_detected = CASE WHEN ? = 1 THEN 1 ELSE change_detected END,
             last_checked_at = ?
         WHERE id = ?`
      )
        .bind(nextEtag, nextLastMod, changed ? 1 : 0, nowIso, row.id)
        .run();
    } catch {
      await env.DB.prepare(
        `UPDATE academic_sources SET last_checked_at = ? WHERE id = ?`
      )
        .bind(nowIso, row.id)
        .run();
    }
  }

  return { checked, changesDetected };
}

export interface AcademicEventComparable {
  id: string;
  eventType: string;
  subject: string;
  date: string;
  startTime?: string | null;
  classroom?: string | null;
  confirmationStatus: string;
}

export type AcademicEventChangeDiff =
  | { changed: false }
  | {
      changed: true;
      changeKind: 'cancelled' | 'rescheduled' | 'updated';
      eventId: string;
      eventType: string;
      subject: string;
      eventDate: string;
      previousDate: string;
      startTime: string | null;
      classroom: string | null;
    };

/**
 * Computes a deterministic change classification between a previously verified
 * academic event and a newly verified version (rescheduled / cancelled / updated).
 */
export function buildAcademicEventChangeDiff(
  prev: AcademicEventComparable,
  next: AcademicEventComparable
): AcademicEventChangeDiff {
  if (next.confirmationStatus === 'cancelled' && prev.confirmationStatus !== 'cancelled') {
    return {
      changed: true,
      changeKind: 'cancelled',
      eventId: next.id,
      eventType: next.eventType,
      subject: next.subject,
      eventDate: next.date,
      previousDate: prev.date,
      startTime: next.startTime ?? null,
      classroom: next.classroom ?? null,
    };
  }
  if (prev.date !== next.date) {
    return {
      changed: true,
      changeKind: 'rescheduled',
      eventId: next.id,
      eventType: next.eventType,
      subject: next.subject,
      eventDate: next.date,
      previousDate: prev.date,
      startTime: next.startTime ?? null,
      classroom: next.classroom ?? null,
    };
  }
  if (
    (prev.startTime ?? null) !== (next.startTime ?? null) ||
    (prev.classroom ?? null) !== (next.classroom ?? null)
  ) {
    return {
      changed: true,
      changeKind: 'updated',
      eventId: next.id,
      eventType: next.eventType,
      subject: next.subject,
      eventDate: next.date,
      previousDate: prev.date,
      startTime: next.startTime ?? null,
      classroom: next.classroom ?? null,
    };
  }
  return { changed: false };
}
