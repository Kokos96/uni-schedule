import { errorResponse, jsonResponse, parseJsonBody } from '../security';
import type { AuthContext, Env } from '../types';

export type ServerAttendanceStatus = 'attended' | 'absent' | 'excused' | 'unmarked';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_MUTATIONS_PER_SYNC = 500;
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000; // 5 minutes max future clock tolerance

function normalizeStatus(raw: unknown): ServerAttendanceStatus | null {
  if (typeof raw !== 'string') return null;
  if (raw === 'present' || raw === 'attended') return 'attended';
  if (raw === 'absent') return 'absent';
  if (raw === 'excused') return 'excused';
  if (raw === 'unmarked') return 'unmarked';
  return null;
}

function isValidIsoTimestamp(raw: unknown): raw is string {
  if (typeof raw !== 'string' || raw.length < 10 || raw.length > 40) return false;
  const ms = Date.parse(raw);
  return Number.isFinite(ms);
}

/**
 * Clamps client timestamps so a device with a broken future clock (e.g. year 2099)
 * cannot permanently win LWW conflicts and lock out valid devices.
 */
export function clampClientTimestamp(clientIso: string, serverNowMs: number): string {
  const clientMs = Date.parse(clientIso);
  const maxAllowedMs = serverNowMs + MAX_CLOCK_SKEW_MS;
  const effectiveMs = Math.min(clientMs, maxAllowedMs);
  return new Date(effectiveMs).toISOString();
}

interface AttendanceDbRow {
  lesson_id: string;
  lesson_date: string;
  status: string;
  updated_at: string;
  server_version: number;
  server_updated_at: string;
  sync_seq?: number;
  device_id: string | null;
}

interface SyncCursorRow {
  sync_seq: number | null;
  server_time: string | null;
}

function parseOptionalSyncSeq(raw: unknown): number | null | 'invalid' {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw === 'number') {
    return Number.isInteger(raw) && raw >= 0 ? raw : 'invalid';
  }
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
    const n = Number(raw.trim());
    return Number.isSafeInteger(n) && n >= 0 ? n : 'invalid';
  }
  return 'invalid';
}

function mapAttendanceRow(row: AttendanceDbRow) {
  return {
    lessonId: row.lesson_id,
    lessonDate: row.lesson_date,
    status: row.status === 'present' ? 'attended' : (row.status as ServerAttendanceStatus),
    updatedAt: row.updated_at,
    serverVersion: row.server_version ?? 1,
    serverUpdatedAt: row.server_updated_at || row.updated_at,
    ...(typeof row.sync_seq === 'number' ? { syncSeq: row.sync_seq } : {}),
    ...(row.device_id ? { deviceId: row.device_id } : {}),
  };
}

export async function handleGetAttendance(
  url: URL,
  auth: AuthContext,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const since = url.searchParams.get('since')?.trim();
  const sinceSeq = parseOptionalSyncSeq(url.searchParams.get('sinceSeq'));
  const from = url.searchParams.get('from')?.trim();
  const to = url.searchParams.get('to')?.trim();

  if (since && !isValidIsoTimestamp(since)) {
    return errorResponse('VALIDATION_ERROR', 'Некоректний параметр since', 400, corsHeaders);
  }
  if (sinceSeq === 'invalid') {
    return errorResponse('VALIDATION_ERROR', 'Некоректний параметр sinceSeq', 400, corsHeaders);
  }
  if ((from && !ISO_DATE_RE.test(from)) || (to && !ISO_DATE_RE.test(to))) {
    return errorResponse('VALIDATION_ERROR', 'Некоректний діапазон дат (YYYY-MM-DD)', 400, corsHeaders);
  }

  let sql = `SELECT lesson_id, lesson_date, status, updated_at, server_version, server_updated_at, sync_seq, device_id
             FROM attendance_records
             WHERE user_id = ?`;
  const binds: unknown[] = [auth.userId];

  if (sinceSeq !== null) {
    sql += ` AND sync_seq > ?`;
    binds.push(sinceSeq);
  } else if (since) {
    sql += ` AND server_updated_at >= ?`;
    binds.push(new Date(Date.parse(since)).toISOString());
  }
  if (from) {
    sql += ` AND lesson_date >= ?`;
    binds.push(from);
  }
  if (to) {
    sql += ` AND lesson_date <= ?`;
    binds.push(to);
  }

  sql += ` ORDER BY lesson_date ASC, lesson_id ASC`;

  const cursorStmt = env.DB.prepare(
    `SELECT COALESCE(MAX(last_seq), 0) AS sync_seq, strftime('%Y-%m-%dT%H:%M:%fZ', 'now') AS server_time
     FROM attendance_sync_cursors
     WHERE user_id = ?`
  ).bind(auth.userId);
  const pullStmt = env.DB.prepare(sql).bind(...binds);

  const [cursorRes, pullRes] = await env.DB.batch([cursorStmt, pullStmt]);
  const cursorRow = (cursorRes?.results?.[0] as SyncCursorRow | undefined) ?? null;
  const rows = (pullRes?.results ?? []) as AttendanceDbRow[];
  const records = rows.map(mapAttendanceRow);
  const maxRowSeq = rows.reduce((acc, r) => Math.max(acc, Number(r.sync_seq ?? 0)), 0);
  const syncCursor = Math.max(Number(cursorRow?.sync_seq ?? 0), maxRowSeq);
  const serverTime = cursorRow?.server_time || new Date().toISOString();

  return jsonResponse(
    {
      records,
      serverTime,
      syncCursor,
    },
    200,
    corsHeaders
  );
}

export async function handleSyncAttendance(
  request: Request,
  auth: AuthContext,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const parsed = await parseJsonBody<{
    mutations?: unknown;
    lastSyncAt?: unknown;
    lastSyncSeq?: unknown;
  }>(request, 131072);

  if (!parsed.ok) {
    return errorResponse('BAD_REQUEST', parsed.message, 400, corsHeaders);
  }

  const { mutations, lastSyncAt, lastSyncSeq: rawLastSyncSeq } = parsed.data;
  if (!Array.isArray(mutations)) {
    return errorResponse('VALIDATION_ERROR', 'Поле mutations має бути масивом', 400, corsHeaders);
  }
  if (mutations.length > MAX_MUTATIONS_PER_SYNC) {
    return errorResponse(
      'VALIDATION_ERROR',
      `Максимум ${MAX_MUTATIONS_PER_SYNC} записів за одну синхронізацію`,
      400,
      corsHeaders
    );
  }
  if (lastSyncAt !== undefined && lastSyncAt !== null && !isValidIsoTimestamp(lastSyncAt)) {
    return errorResponse('VALIDATION_ERROR', 'Некоректний lastSyncAt', 400, corsHeaders);
  }
  const lastSyncSeq = parseOptionalSyncSeq(rawLastSyncSeq);
  if (lastSyncSeq === 'invalid') {
    return errorResponse('VALIDATION_ERROR', 'Некоректний lastSyncSeq', 400, corsHeaders);
  }

  const serverNowMs = Date.now();
  const statements: D1PreparedStatement[] = [];

  for (const item of mutations) {
    if (typeof item !== 'object' || item === null) {
      return errorResponse('VALIDATION_ERROR', 'Некоректний елемент у mutations', 400, corsHeaders);
    }
    const candidate = item as Record<string, unknown>;
    const lessonId = typeof candidate.lessonId === 'string' ? candidate.lessonId.trim() : '';
    const lessonDate = typeof candidate.lessonDate === 'string' ? candidate.lessonDate.trim() : '';
    const status = normalizeStatus(candidate.status);
    const rawUpdatedAt = isValidIsoTimestamp(candidate.updatedAt)
      ? candidate.updatedAt
      : null;
    const baseVersion =
      typeof candidate.baseVersion === 'number' &&
      Number.isInteger(candidate.baseVersion) &&
      candidate.baseVersion >= 0
        ? candidate.baseVersion
        : null;

    if (!lessonId || lessonId.length > 128) {
      return errorResponse('VALIDATION_ERROR', 'Некоректний lessonId', 400, corsHeaders);
    }
    if (!ISO_DATE_RE.test(lessonDate)) {
      return errorResponse('VALIDATION_ERROR', 'Некоректний lessonDate (YYYY-MM-DD)', 400, corsHeaders);
    }
    if (!status) {
      return errorResponse('VALIDATION_ERROR', 'Некоректний статус відвідуваності', 400, corsHeaders);
    }
    if (!rawUpdatedAt) {
      return errorResponse('VALIDATION_ERROR', 'Некоректний timestamp updatedAt', 400, corsHeaders);
    }

    const clampedUpdatedAt = clampClientTimestamp(rawUpdatedAt, serverNowMs);

    // Server-versioned LWW strictly scoped to auth.userId (IDOR-safe & clock-skew hardened).
    // OMEGA-001: server_updated_at & sync_seq are assigned atomically inside SQLite at commit time.
    statements.push(
      env.DB.prepare(
        `INSERT INTO attendance_records (
           user_id, lesson_id, lesson_date, status, updated_at, server_version, server_updated_at, sync_seq, device_id
         ) VALUES (
           ?, ?, ?, ?, ?, 1,
           strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
           (SELECT last_seq FROM attendance_sync_cursors WHERE user_id = ?),
           ?
         )
         ON CONFLICT(user_id, lesson_id, lesson_date) DO UPDATE SET
           status = excluded.status,
           updated_at = excluded.updated_at,
           server_version = attendance_records.server_version + 1,
           server_updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
           sync_seq = (SELECT last_seq FROM attendance_sync_cursors WHERE user_id = ?),
           device_id = excluded.device_id
         WHERE (? IS NOT NULL AND attendance_records.server_version = ?)
            OR excluded.updated_at > attendance_records.updated_at`
      ).bind(
        auth.userId,
        lessonId,
        lessonDate,
        status,
        clampedUpdatedAt,
        auth.userId,
        auth.deviceId,
        auth.userId,
        baseVersion,
        baseVersion
      )
    );
  }

  let applied = 0;
  let skippedOlder = 0;
  // Reserve 1 slot per D1 batch for atomic per-user cursor increment (max 99 mutations + 1 cursor = 100)
  for (let i = 0; i < statements.length; i += 99) {
    const chunk = statements.slice(i, i + 99);
    const bumpCursorStmt = env.DB.prepare(
      `INSERT INTO attendance_sync_cursors (user_id, last_seq) VALUES (?, 1)
       ON CONFLICT(user_id) DO UPDATE SET last_seq = attendance_sync_cursors.last_seq + 1`
    ).bind(auth.userId);
    const batchResults = await env.DB.batch([bumpCursorStmt, ...chunk]);
    // Skip index 0 (bumpCursorStmt) when counting applied/skipped attendance mutations
    for (let j = 1; j < batchResults.length; j += 1) {
      const res = batchResults[j]!;
      if (res.meta.changes && res.meta.changes > 0) {
        applied += 1;
      } else {
        skippedOlder += 1;
      }
    }
  }

  const normalizedLastSyncAt =
    typeof lastSyncAt === 'string' ? new Date(Date.parse(lastSyncAt)).toISOString() : null;
  const cursorStmt = env.DB.prepare(
    `SELECT COALESCE(MAX(last_seq), 0) AS sync_seq, strftime('%Y-%m-%dT%H:%M:%fZ', 'now') AS server_time
     FROM attendance_sync_cursors
     WHERE user_id = ?`
  ).bind(auth.userId);

  const pullStmt =
    lastSyncSeq !== null
      ? env.DB.prepare(
          `SELECT lesson_id, lesson_date, status, updated_at, server_version, server_updated_at, sync_seq, device_id
           FROM attendance_records
           WHERE user_id = ? AND sync_seq > ?
           ORDER BY lesson_date ASC, lesson_id ASC`
        ).bind(auth.userId, lastSyncSeq)
      : normalizedLastSyncAt !== null
        ? env.DB.prepare(
            `SELECT lesson_id, lesson_date, status, updated_at, server_version, server_updated_at, sync_seq, device_id
             FROM attendance_records
             WHERE user_id = ? AND server_updated_at >= ?
             ORDER BY lesson_date ASC, lesson_id ASC`
          ).bind(auth.userId, normalizedLastSyncAt)
        : env.DB.prepare(
            `SELECT lesson_id, lesson_date, status, updated_at, server_version, server_updated_at, sync_seq, device_id
             FROM attendance_records
             WHERE user_id = ?
             ORDER BY lesson_date ASC, lesson_id ASC`
          ).bind(auth.userId);

  // Atomic read snapshot: syncCursor and pulled records belong to the exact same SQLite read transaction
  const [cursorRes, pullRes] = await env.DB.batch([cursorStmt, pullStmt]);
  const cursorRow = (cursorRes?.results?.[0] as SyncCursorRow | undefined) ?? null;
  const rows = (pullRes?.results ?? []) as AttendanceDbRow[];
  const maxRowSeq = rows.reduce((acc, r) => Math.max(acc, Number(r.sync_seq ?? 0)), 0);
  const syncCursor = Math.max(Number(cursorRow?.sync_seq ?? 0), maxRowSeq);
  const serverTime = cursorRow?.server_time || new Date().toISOString();

  return jsonResponse(
    {
      applied,
      skippedOlder,
      serverTime,
      syncCursor,
      records: rows.map(mapAttendanceRow),
    },
    200,
    corsHeaders
  );
}
