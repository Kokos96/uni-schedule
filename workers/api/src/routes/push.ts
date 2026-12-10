import { base64UrlToBytes, isTrustedPushEndpointUrl } from '../push/webPush';
import { errorResponse, jsonResponse, parseJsonBody } from '../security';
import type { AuthContext, Env } from '../types';

const VALID_BEFORE_LESSON_MINUTES = new Set([5, 10, 15, 30]);
const VALID_BEFORE_END_MINUTES = new Set([5, 10, 15]);
const HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isSafePushEndpointUrl(parsed: URL): boolean {
  return isTrustedPushEndpointUrl(parsed);
}

interface PreferenceRow {
  user_id: string;
  enabled: number;
  morning_enabled: number;
  morning_time: string;
  before_lesson_enabled: number;
  before_lesson_minutes: number;
  before_end_enabled: number;
  before_end_minutes: number;
  evening_enabled: number;
  evening_time: string;
  friday_enabled: number;
  friday_time: string;
  schedule_change_enabled?: number;
  release_updates_enabled?: number;
  release_updates_enabled_at?: string | null;
  exam_24h_enabled?: number;
  exam_1h_enabled?: number;
  credit_eve_enabled?: number;
  consultation_enabled?: number;
  academic_change_enabled?: number;
  updated_at: string;
}

const DEFAULT_PREFERENCES = {
  enabled: false,
  morningEnabled: true,
  morningTime: '08:00',
  beforeLessonEnabled: true,
  beforeLessonMinutes: 10,
  beforeEndEnabled: false,
  beforeEndMinutes: 10,
  eveningEnabled: true,
  eveningTime: '20:00',
  fridayEnabled: true,
  fridayTime: '18:00',
  scheduleChangeEnabled: true,
  releaseUpdatesEnabled: false,
  exam24hEnabled: true,
  exam1hEnabled: true,
  creditEveEnabled: true,
  consultationEnabled: true,
  academicChangeEnabled: true,
};

function mapPreferenceRow(row: PreferenceRow) {
  return {
    enabled: row.enabled === 1,
    morningEnabled: row.morning_enabled === 1,
    morningTime: row.morning_time,
    beforeLessonEnabled: row.before_lesson_enabled === 1,
    beforeLessonMinutes: row.before_lesson_minutes,
    beforeEndEnabled: row.before_end_enabled === 1,
    beforeEndMinutes: row.before_end_minutes,
    eveningEnabled: row.evening_enabled === 1,
    eveningTime: row.evening_time,
    fridayEnabled: row.friday_enabled === 1,
    fridayTime: row.friday_time,
    scheduleChangeEnabled: row.schedule_change_enabled !== 0,
    releaseUpdatesEnabled: row.release_updates_enabled === 1,
    exam24hEnabled: row.exam_24h_enabled !== 0,
    exam1hEnabled: row.exam_1h_enabled !== 0,
    creditEveEnabled: row.credit_eve_enabled !== 0,
    consultationEnabled: row.consultation_enabled !== 0,
    academicChangeEnabled: row.academic_change_enabled !== 0,
    updatedAt: row.updated_at,
  };
}

export function handleGetVapidPublicKey(
  env: Env,
  corsHeaders: Record<string, string>
): Response {
  if (!env.VAPID_PUBLIC_KEY) {
    return errorResponse(
      'VAPID_NOT_CONFIGURED',
      'Публічний ключ VAPID ще не налаштований на сервері',
      503,
      corsHeaders
    );
  }
  return jsonResponse({ publicKey: env.VAPID_PUBLIC_KEY }, 200, corsHeaders);
}

export async function handleListPushSubscriptions(
  auth: AuthContext,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  // V5-063: Filter out subscriptions belonging to revoked devices
  const res = await env.DB.prepare(
    `SELECT ps.id, ps.device_id, ps.endpoint, ps.user_agent, ps.created_at, ps.last_success_at, ps.fail_count
     FROM push_subscriptions ps
     JOIN user_devices ud ON ud.id = ps.device_id AND ud.revoked_at IS NULL
     WHERE ps.user_id = ?
     ORDER BY ps.created_at DESC`
  )
    .bind(auth.userId)
    .all<{
      id: string;
      device_id: string;
      endpoint: string;
      user_agent: string | null;
      created_at: string;
      last_success_at: string | null;
      fail_count: number;
    }>();

  const subscriptions = (res.results ?? []).map((row) => ({
    id: row.id,
    deviceId: row.device_id,
    isCurrentDevice: row.device_id === auth.deviceId,
    endpointOrigin: (() => {
      try {
        return new URL(row.endpoint).origin;
      } catch {
        return 'unknown';
      }
    })(),
    userAgent: row.user_agent ?? undefined,
    createdAt: row.created_at,
    lastSuccessAt: row.last_success_at ?? undefined,
    failCount: row.fail_count,
  }));

  return jsonResponse({ subscriptions }, 200, corsHeaders);
}

export async function handleUpsertPushSubscription(
  request: Request,
  auth: AuthContext,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const parsed = await parseJsonBody<{
    endpoint?: unknown;
    keys?: unknown;
  }>(request);
  if (!parsed.ok) {
    return errorResponse('BAD_REQUEST', parsed.message, 400, corsHeaders);
  }

  const endpoint =
    typeof parsed.data.endpoint === 'string' ? parsed.data.endpoint.trim() : '';
  if (!endpoint || endpoint.length > 2048) {
    return errorResponse('VALIDATION_ERROR', 'Некоректний push endpoint', 400, corsHeaders);
  }

  const rawKeys = parsed.data.keys;
  if (typeof rawKeys !== 'object' || rawKeys === null || Array.isArray(rawKeys)) {
    return errorResponse(
      'VALIDATION_ERROR',
      'Некоректні ключі підписки (p256dh / auth)',
      400,
      corsHeaders
    );
  }
  const keysObj = rawKeys as Record<string, unknown>;
  const p256dh = typeof keysObj.p256dh === 'string' ? keysObj.p256dh.trim() : '';
  const authKey = typeof keysObj.auth === 'string' ? keysObj.auth.trim() : '';

  let parsedEndpoint: URL;
  try {
    parsedEndpoint = new URL(endpoint);
  } catch {
    return errorResponse('VALIDATION_ERROR', 'Некоректний push endpoint', 400, corsHeaders);
  }

  if (!isSafePushEndpointUrl(parsedEndpoint)) {
    return errorResponse(
      'VALIDATION_ERROR',
      'Push endpoint повинен використовувати публічний HTTPS домен',
      400,
      corsHeaders
    );
  }

  let keysValid = false;
  if (p256dh && p256dh.length <= 256 && authKey && authKey.length <= 128) {
    try {
      const p256dhBytes = base64UrlToBytes(p256dh);
      const authBytes = base64UrlToBytes(authKey);
      keysValid = p256dhBytes.length === 65 && authBytes.length === 16;
    } catch {
      keysValid = false;
    }
  }

  if (!keysValid) {
    return errorResponse(
      'VALIDATION_ERROR',
      'Некоректні ключі підписки (p256dh / auth)',
      400,
      corsHeaders
    );
  }

  const existingOwner = await env.DB.prepare(
    `SELECT user_id FROM push_subscriptions WHERE endpoint = ? LIMIT 1`
  )
    .bind(endpoint)
    .first<{ user_id: string }>();

  if (existingOwner && existingOwner.user_id !== auth.userId) {
    return errorResponse(
      'CONFLICT',
      'Цей push endpoint вже зареєстрований іншим користувачем',
      409,
      corsHeaders
    );
  }

  const subId = crypto.randomUUID();
  const now = new Date().toISOString();
  const ua = request.headers.get('User-Agent')?.slice(0, 180) ?? null;

  // V5-031: Execute ownership-guarded upsert first and verify meta.changes > 0
  // so a concurrent registration by another user returns 409 CONFLICT instead of false 201.
  const upsertRes = await env.DB.prepare(
    `INSERT INTO push_subscriptions (
       id, user_id, device_id, endpoint, p256dh, auth, user_agent, created_at, fail_count
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
     ON CONFLICT(endpoint) DO UPDATE SET
       device_id = excluded.device_id,
       p256dh = excluded.p256dh,
       auth = excluded.auth,
       user_agent = excluded.user_agent,
       fail_count = 0
     WHERE push_subscriptions.user_id = excluded.user_id`
  )
    .bind(subId, auth.userId, auth.deviceId, endpoint, p256dh, authKey, ua, now)
    .run();

  if (!upsertRes.meta?.changes) {
    return errorResponse(
      'CONFLICT',
      'Цей push endpoint вже зареєстрований іншим користувачем',
      409,
      corsHeaders
    );
  }

  // Ensure default notification_preferences row exists and enable notifications
  await env.DB.prepare(
    `INSERT INTO notification_preferences (user_id, enabled, updated_at)
     VALUES (?, 1, ?)
     ON CONFLICT(user_id) DO UPDATE SET enabled = 1, updated_at = excluded.updated_at`
  )
    .bind(auth.userId, now)
    .run();

  return jsonResponse(
    {
      subscribed: true,
      deviceId: auth.deviceId,
      createdAt: now,
    },
    201,
    corsHeaders
  );
}

export async function handleDeletePushSubscription(
  subscriptionId: string,
  auth: AuthContext,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  if (!subscriptionId || subscriptionId.length > 64) {
    return errorResponse('BAD_REQUEST', 'Некоректний ID підписки', 400, corsHeaders);
  }

  const res = await env.DB.prepare(
    `DELETE FROM push_subscriptions WHERE id = ? AND user_id = ?`
  )
    .bind(subscriptionId, auth.userId)
    .run();

  if (!res.meta.changes) {
    return errorResponse('NOT_FOUND', 'Підписку не знайдено', 404, corsHeaders);
  }

  return jsonResponse({ deleted: true, id: subscriptionId }, 200, corsHeaders);
}

export async function handleGetNotificationPreferences(
  auth: AuthContext,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const row = await env.DB.prepare(
    `SELECT user_id, enabled, morning_enabled, morning_time,
            before_lesson_enabled, before_lesson_minutes,
            before_end_enabled, before_end_minutes,
            evening_enabled, evening_time,
            friday_enabled, friday_time, schedule_change_enabled,
            release_updates_enabled, release_updates_enabled_at,
            exam_24h_enabled, exam_1h_enabled, credit_eve_enabled,
            consultation_enabled, academic_change_enabled, updated_at
     FROM notification_preferences
     WHERE user_id = ?`
  )
    .bind(auth.userId)
    .first<PreferenceRow>();

  return jsonResponse(
    {
      preferences: row ? mapPreferenceRow(row) : DEFAULT_PREFERENCES,
    },
    200,
    corsHeaders
  );
}

export async function handleUpdateNotificationPreferences(
  request: Request,
  auth: AuthContext,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const parsed = await parseJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) {
    return errorResponse('BAD_REQUEST', parsed.message, 400, corsHeaders);
  }

  const existingRow = await env.DB.prepare(
    `SELECT user_id, enabled, morning_enabled, morning_time,
            before_lesson_enabled, before_lesson_minutes,
            before_end_enabled, before_end_minutes,
            evening_enabled, evening_time,
            friday_enabled, friday_time, schedule_change_enabled,
            release_updates_enabled, release_updates_enabled_at,
            exam_24h_enabled, exam_1h_enabled, credit_eve_enabled,
            consultation_enabled, academic_change_enabled, updated_at
     FROM notification_preferences
     WHERE user_id = ?`
  )
    .bind(auth.userId)
    .first<PreferenceRow>();

  const base = existingRow ? mapPreferenceRow(existingRow) : DEFAULT_PREFERENCES;
  const b = parsed.data;

  const parseBool = (
    val: unknown,
    fallback: boolean,
    field: string
  ): { ok: true; value: boolean } | { ok: false; field: string } => {
    if (val === undefined) return { ok: true, value: fallback };
    if (typeof val !== 'boolean') return { ok: false, field };
    return { ok: true, value: val };
  };

  const parseTime = (
    val: unknown,
    fallback: string,
    field: string
  ): { ok: true; value: string } | { ok: false; field: string } => {
    if (val === undefined) return { ok: true, value: fallback };
    if (typeof val !== 'string' || !HHMM_RE.test(val)) return { ok: false, field };
    return { ok: true, value: val };
  };

  const parseAllowedInt = (
    val: unknown,
    allowed: Set<number>,
    fallback: number,
    field: string
  ): { ok: true; value: number } | { ok: false; field: string } => {
    if (val === undefined) return { ok: true, value: fallback };
    if (typeof val !== 'number' || !Number.isInteger(val) || !allowed.has(val)) {
      return { ok: false, field };
    }
    return { ok: true, value: val };
  };

  const rEnabled = parseBool(b.enabled, base.enabled, 'enabled');
  const rMorningEnabled = parseBool(b.morningEnabled, base.morningEnabled, 'morningEnabled');
  const rMorningTime = parseTime(b.morningTime, base.morningTime, 'morningTime');
  const rBeforeLessonEnabled = parseBool(
    b.beforeLessonEnabled,
    base.beforeLessonEnabled,
    'beforeLessonEnabled'
  );
  const rBeforeLessonMin = parseAllowedInt(
    b.beforeLessonMinutes,
    VALID_BEFORE_LESSON_MINUTES,
    base.beforeLessonMinutes,
    'beforeLessonMinutes'
  );
  const rBeforeEndEnabled = parseBool(
    b.beforeEndEnabled,
    base.beforeEndEnabled,
    'beforeEndEnabled'
  );
  const rBeforeEndMin = parseAllowedInt(
    b.beforeEndMinutes,
    VALID_BEFORE_END_MINUTES,
    base.beforeEndMinutes,
    'beforeEndMinutes'
  );
  const rEveningEnabled = parseBool(b.eveningEnabled, base.eveningEnabled, 'eveningEnabled');
  const rEveningTime = parseTime(b.eveningTime, base.eveningTime, 'eveningTime');
  const rFridayEnabled = parseBool(b.fridayEnabled, base.fridayEnabled, 'fridayEnabled');
  const rFridayTime = parseTime(b.fridayTime, base.fridayTime, 'fridayTime');
  const rScheduleChangeEnabled = parseBool(
    b.scheduleChangeEnabled,
    base.scheduleChangeEnabled,
    'scheduleChangeEnabled'
  );
  const rReleaseUpdatesEnabled = parseBool(
    b.releaseUpdatesEnabled,
    base.releaseUpdatesEnabled,
    'releaseUpdatesEnabled'
  );
  const rExam24hEnabled = parseBool(b.exam24hEnabled, base.exam24hEnabled, 'exam24hEnabled');
  const rExam1hEnabled = parseBool(b.exam1hEnabled, base.exam1hEnabled, 'exam1hEnabled');
  const rCreditEveEnabled = parseBool(b.creditEveEnabled, base.creditEveEnabled, 'creditEveEnabled');
  const rConsultationEnabled = parseBool(
    b.consultationEnabled,
    base.consultationEnabled,
    'consultationEnabled'
  );
  const rAcademicChangeEnabled = parseBool(
    b.academicChangeEnabled,
    base.academicChangeEnabled,
    'academicChangeEnabled'
  );

  const results = [
    rEnabled,
    rMorningEnabled,
    rMorningTime,
    rBeforeLessonEnabled,
    rBeforeLessonMin,
    rBeforeEndEnabled,
    rBeforeEndMin,
    rEveningEnabled,
    rEveningTime,
    rFridayEnabled,
    rFridayTime,
    rScheduleChangeEnabled,
    rReleaseUpdatesEnabled,
    rExam24hEnabled,
    rExam1hEnabled,
    rCreditEveEnabled,
    rConsultationEnabled,
    rAcademicChangeEnabled,
  ];
  const invalid = results.find((r) => !r.ok);
  if (invalid && !invalid.ok) {
    return errorResponse(
      'VALIDATION_ERROR',
      `Некоректне значення поля ${invalid.field}`,
      400,
      corsHeaders
    );
  }

  const enabled = (rEnabled as { ok: true; value: boolean }).value;
  const morningEnabled = (rMorningEnabled as { ok: true; value: boolean }).value;
  const morningTime = (rMorningTime as { ok: true; value: string }).value;
  const beforeLessonEnabled = (rBeforeLessonEnabled as { ok: true; value: boolean }).value;
  const beforeLessonMinutes = (rBeforeLessonMin as { ok: true; value: number }).value;
  const beforeEndEnabled = (rBeforeEndEnabled as { ok: true; value: boolean }).value;
  const beforeEndMinutes = (rBeforeEndMin as { ok: true; value: number }).value;
  const eveningEnabled = (rEveningEnabled as { ok: true; value: boolean }).value;
  const eveningTime = (rEveningTime as { ok: true; value: string }).value;
  const fridayEnabled = (rFridayEnabled as { ok: true; value: boolean }).value;
  const fridayTime = (rFridayTime as { ok: true; value: string }).value;
  const scheduleChangeEnabled = (rScheduleChangeEnabled as { ok: true; value: boolean }).value;
  const releaseUpdatesEnabled = (rReleaseUpdatesEnabled as { ok: true; value: boolean }).value;
  const exam24hEnabled = (rExam24hEnabled as { ok: true; value: boolean }).value;
  const exam1hEnabled = (rExam1hEnabled as { ok: true; value: boolean }).value;
  const creditEveEnabled = (rCreditEveEnabled as { ok: true; value: boolean }).value;
  const consultationEnabled = (rConsultationEnabled as { ok: true; value: boolean }).value;
  const academicChangeEnabled = (rAcademicChangeEnabled as { ok: true; value: boolean }).value;

  const now = new Date().toISOString();
  // Server-managed consent timestamp:
  // - missing field from older v4.2.1 clients preserves both state & original timestamp
  // - false -> true records a fresh server timestamp
  // - true -> true preserves the original consent timestamp
  // - true -> false revokes consent timestamp (NULL)
  const prevReleaseEnabled = base.releaseUpdatesEnabled;
  const prevReleaseEnabledAt = existingRow?.release_updates_enabled_at ?? null;
  let releaseUpdatesEnabledAt: string | null;
  if (b.releaseUpdatesEnabled === undefined) {
    releaseUpdatesEnabledAt = prevReleaseEnabled ? prevReleaseEnabledAt : null;
  } else if (releaseUpdatesEnabled) {
    releaseUpdatesEnabledAt = prevReleaseEnabled && prevReleaseEnabledAt ? prevReleaseEnabledAt : now;
  } else {
    releaseUpdatesEnabledAt = null;
  }

  // V5-031: Concurrency-safe partial update — only overwrite columns explicitly provided
  // in this request body so concurrent partial PUTs from multiple devices never clobber each other.
  const updateAssignments: string[] = ['updated_at = excluded.updated_at'];
  if (b.enabled !== undefined) updateAssignments.push('enabled = excluded.enabled');
  if (b.morningEnabled !== undefined) updateAssignments.push('morning_enabled = excluded.morning_enabled');
  if (b.morningTime !== undefined) updateAssignments.push('morning_time = excluded.morning_time');
  if (b.beforeLessonEnabled !== undefined) updateAssignments.push('before_lesson_enabled = excluded.before_lesson_enabled');
  if (b.beforeLessonMinutes !== undefined) updateAssignments.push('before_lesson_minutes = excluded.before_lesson_minutes');
  if (b.beforeEndEnabled !== undefined) updateAssignments.push('before_end_enabled = excluded.before_end_enabled');
  if (b.beforeEndMinutes !== undefined) updateAssignments.push('before_end_minutes = excluded.before_end_minutes');
  if (b.eveningEnabled !== undefined) updateAssignments.push('evening_enabled = excluded.evening_enabled');
  if (b.eveningTime !== undefined) updateAssignments.push('evening_time = excluded.evening_time');
  if (b.fridayEnabled !== undefined) updateAssignments.push('friday_enabled = excluded.friday_enabled');
  if (b.fridayTime !== undefined) updateAssignments.push('friday_time = excluded.friday_time');
  if (b.scheduleChangeEnabled !== undefined) updateAssignments.push('schedule_change_enabled = excluded.schedule_change_enabled');
  if (b.releaseUpdatesEnabled !== undefined) {
    updateAssignments.push('release_updates_enabled = excluded.release_updates_enabled');
    updateAssignments.push(
      `release_updates_enabled_at = CASE
         WHEN excluded.release_updates_enabled = 0 THEN NULL
         WHEN notification_preferences.release_updates_enabled = 1 AND notification_preferences.release_updates_enabled_at IS NOT NULL
           THEN notification_preferences.release_updates_enabled_at
         ELSE excluded.release_updates_enabled_at
       END`
    );
  }
  if (b.exam24hEnabled !== undefined) updateAssignments.push('exam_24h_enabled = excluded.exam_24h_enabled');
  if (b.exam1hEnabled !== undefined) updateAssignments.push('exam_1h_enabled = excluded.exam_1h_enabled');
  if (b.creditEveEnabled !== undefined) updateAssignments.push('credit_eve_enabled = excluded.credit_eve_enabled');
  if (b.consultationEnabled !== undefined) updateAssignments.push('consultation_enabled = excluded.consultation_enabled');
  if (b.academicChangeEnabled !== undefined) updateAssignments.push('academic_change_enabled = excluded.academic_change_enabled');

  // sql-safe-clause: updateAssignments contains hardcoded column assignment literals only
  await env.DB.prepare(
    `INSERT INTO notification_preferences (
       user_id, enabled, morning_enabled, morning_time,
       before_lesson_enabled, before_lesson_minutes,
       before_end_enabled, before_end_minutes,
       evening_enabled, evening_time,
       friday_enabled, friday_time, schedule_change_enabled,
       release_updates_enabled, release_updates_enabled_at,
       exam_24h_enabled, exam_1h_enabled, credit_eve_enabled,
       consultation_enabled, academic_change_enabled, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       ${updateAssignments.join(',\n       ')}`
  )
    .bind(
      auth.userId,
      enabled ? 1 : 0,
      morningEnabled ? 1 : 0,
      morningTime,
      beforeLessonEnabled ? 1 : 0,
      beforeLessonMinutes,
      beforeEndEnabled ? 1 : 0,
      beforeEndMinutes,
      eveningEnabled ? 1 : 0,
      eveningTime,
      fridayEnabled ? 1 : 0,
      fridayTime,
      scheduleChangeEnabled ? 1 : 0,
      releaseUpdatesEnabled ? 1 : 0,
      releaseUpdatesEnabledAt,
      exam24hEnabled ? 1 : 0,
      exam1hEnabled ? 1 : 0,
      creditEveEnabled ? 1 : 0,
      consultationEnabled ? 1 : 0,
      academicChangeEnabled ? 1 : 0,
      now
    )
    .run();

  const persisted = await env.DB.prepare(
    `SELECT enabled, morning_enabled, morning_time,
            before_lesson_enabled, before_lesson_minutes,
            before_end_enabled, before_end_minutes,
            evening_enabled, evening_time,
            friday_enabled, friday_time, schedule_change_enabled,
            COALESCE(release_updates_enabled, 0) AS release_updates_enabled,
            COALESCE(exam_24h_enabled, 1) AS exam_24h_enabled,
            COALESCE(exam_1h_enabled, 1) AS exam_1h_enabled,
            COALESCE(credit_eve_enabled, 1) AS credit_eve_enabled,
            COALESCE(consultation_enabled, 1) AS consultation_enabled,
            COALESCE(academic_change_enabled, 1) AS academic_change_enabled,
            updated_at
     FROM notification_preferences
     WHERE user_id = ?
     LIMIT 1`
  )
    .bind(auth.userId)
    .first<Record<string, unknown>>();

  return jsonResponse(
    {
      preferences: persisted
        ? {
            enabled: Boolean(persisted.enabled),
            morningEnabled: Boolean(persisted.morning_enabled),
            morningTime: String(persisted.morning_time ?? morningTime),
            beforeLessonEnabled: Boolean(persisted.before_lesson_enabled),
            beforeLessonMinutes: Number(persisted.before_lesson_minutes ?? beforeLessonMinutes),
            beforeEndEnabled: Boolean(persisted.before_end_enabled),
            beforeEndMinutes: Number(persisted.before_end_minutes ?? beforeEndMinutes),
            eveningEnabled: Boolean(persisted.evening_enabled),
            eveningTime: String(persisted.evening_time ?? eveningTime),
            fridayEnabled: Boolean(persisted.friday_enabled),
            fridayTime: String(persisted.friday_time ?? fridayTime),
            scheduleChangeEnabled: Boolean(persisted.schedule_change_enabled),
            releaseUpdatesEnabled: Boolean(persisted.release_updates_enabled),
            exam24hEnabled: Boolean(persisted.exam_24h_enabled),
            exam1hEnabled: Boolean(persisted.exam_1h_enabled),
            creditEveEnabled: Boolean(persisted.credit_eve_enabled),
            consultationEnabled: Boolean(persisted.consultation_enabled),
            academicChangeEnabled: Boolean(persisted.academic_change_enabled),
            updatedAt: String(persisted.updated_at ?? now),
          }
        : {
            enabled,
            morningEnabled,
            morningTime,
            beforeLessonEnabled,
            beforeLessonMinutes,
            beforeEndEnabled,
            beforeEndMinutes,
            eveningEnabled,
            eveningTime,
            fridayEnabled,
            fridayTime,
            scheduleChangeEnabled,
            releaseUpdatesEnabled,
            exam24hEnabled,
            exam1hEnabled,
            creditEveEnabled,
            consultationEnabled,
            academicChangeEnabled,
            updatedAt: now,
          },
    },
    200,
    corsHeaders
  );
}
