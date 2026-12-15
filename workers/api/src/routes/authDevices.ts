import {
  generateSyncToken,
  hashSyncToken,
  jsonResponse,
  errorResponse,
  parseJsonBody,
  resolveTokenPepper,
} from '../security';
import type { AuthContext, Env } from '../types';

function sanitizeDeviceName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Web Browser';
  const cleaned = raw.trim().slice(0, 64);
  return cleaned.length > 0 ? cleaned : 'Web Browser';
}

export async function handleRegisterUser(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const parsed = await parseJsonBody<{ deviceName?: unknown }>(request);
  if (!parsed.ok) {
    return errorResponse('BAD_REQUEST', parsed.message, 400, corsHeaders);
  }

  const userId = crypto.randomUUID();
  const deviceId = crypto.randomUUID();
  const deviceName = sanitizeDeviceName(parsed.data.deviceName);
  const syncToken = generateSyncToken();
  const tokenHash = await hashSyncToken(syncToken, resolveTokenPepper(env));
  const now = new Date().toISOString();

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO users (id, created_at, updated_at) VALUES (?, ?, ?)`
    ).bind(userId, now, now),
    env.DB.prepare(
      `INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at, revoked_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL)`
    ).bind(deviceId, userId, deviceName, tokenHash, now, now),
  ]);

  return jsonResponse(
    {
      userId,
      deviceId,
      deviceName,
      syncToken,
    },
    201,
    corsHeaders
  );
}

export async function handleListDevices(
  auth: AuthContext,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const result = await env.DB.prepare(
    `SELECT id, device_name, created_at, last_seen_at, revoked_at
     FROM user_devices
     WHERE user_id = ?
     ORDER BY created_at DESC`
  )
    .bind(auth.userId)
    .all<{
      id: string;
      device_name: string;
      created_at: string;
      last_seen_at: string;
      revoked_at: string | null;
    }>();

  const devices = (result.results ?? []).map((row) => ({
    id: row.id,
    deviceName: row.device_name,
    createdAt: row.created_at,
    lastSeenAt: row.last_seen_at,
    revokedAt: row.revoked_at,
    isCurrent: row.id === auth.deviceId,
  }));

  return jsonResponse({ devices }, 200, corsHeaders);
}

export const MAX_ACTIVE_DEVICES_PER_USER = 10;

export async function handleLinkDevice(
  request: Request,
  auth: AuthContext,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const parsed = await parseJsonBody<{ deviceName?: unknown; replaceDeviceId?: unknown }>(request);
  if (!parsed.ok) {
    return errorResponse('BAD_REQUEST', parsed.message, 400, corsHeaders);
  }

  const deviceId = crypto.randomUUID();
  const deviceName = sanitizeDeviceName(parsed.data.deviceName);
  const replaceDeviceId =
    typeof parsed.data.replaceDeviceId === 'string' && parsed.data.replaceDeviceId.trim().length > 0
      ? parsed.data.replaceDeviceId.trim()
      : null;

  if (replaceDeviceId) {
    if (replaceDeviceId.length > 64) {
      return errorResponse('BAD_REQUEST', 'Некоректний ID пристрою для заміни', 400, corsHeaders);
    }
    if (replaceDeviceId === auth.deviceId) {
      return errorResponse(
        'CANNOT_REPLACE_CURRENT_DEVICE',
        'Не можна замінити поточний активний пристрій. Оберіть інший пристрій.',
        400,
        corsHeaders
      );
    }
  }

  const syncToken = generateSyncToken();
  const tokenHash = await hashSyncToken(syncToken, resolveTokenPepper(env));
  const now = new Date().toISOString();

  // V5-063: Explicit device replacement when at cap (10) revokes the chosen old device
  // atomically before conditional INSERT; never auto-revokes without explicit replaceDeviceId.
  if (replaceDeviceId) {
    const [revokeRes, insertRes] = await env.DB.batch([
      env.DB.prepare(
        `UPDATE user_devices
         SET revoked_at = ?
         WHERE id = ? AND user_id = ? AND revoked_at IS NULL AND id != ?`
      ).bind(now, replaceDeviceId, auth.userId, auth.deviceId),
      env.DB.prepare(
        `INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at, revoked_at)
         SELECT ?, ?, ?, ?, ?, ?, NULL
         WHERE EXISTS (
           SELECT 1
           FROM user_devices
           WHERE id = ? AND user_id = ? AND revoked_at = ?
         ) AND (
           SELECT COUNT(*)
           FROM user_devices
           WHERE user_id = ? AND revoked_at IS NULL
         ) < ?`
      ).bind(
        deviceId,
        auth.userId,
        deviceName,
        tokenHash,
        now,
        now,
        replaceDeviceId,
        auth.userId,
        now,
        auth.userId,
        MAX_ACTIVE_DEVICES_PER_USER
      ),
    ]);

    if (!revokeRes.meta?.changes) {
      return errorResponse(
        'NOT_FOUND',
        'Обраний для заміни пристрій не знайдено або вже відкликано.',
        404,
        corsHeaders
      );
    }

    if (!insertRes.meta?.changes) {
      return errorResponse(
        'DEVICE_LIMIT_EXCEEDED',
        `Досягнуто ліміту активних пристроїв (${MAX_ACTIVE_DEVICES_PER_USER}). Відкличте старий пристрій у налаштуваннях.`,
        400,
        corsHeaders
      );
    }

    return jsonResponse(
      {
        userId: auth.userId,
        deviceId,
        deviceName,
        syncToken,
        replacedDeviceId: replaceDeviceId,
      },
      201,
      corsHeaders
    );
  }

  // V5-063: Atomic single-statement conditional INSERT eliminates check-then-insert TOCTOU race
  // on MAX_ACTIVE_DEVICES_PER_USER while never deleting or revoking existing devices.
  const insertRes = await env.DB.prepare(
    `INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at, revoked_at)
     SELECT ?, ?, ?, ?, ?, ?, NULL
     WHERE (
       SELECT COUNT(*)
       FROM user_devices
       WHERE user_id = ? AND revoked_at IS NULL
     ) < ?`
  )
    .bind(
      deviceId,
      auth.userId,
      deviceName,
      tokenHash,
      now,
      now,
      auth.userId,
      MAX_ACTIVE_DEVICES_PER_USER
    )
    .run();

  if (!insertRes.meta?.changes) {
    return errorResponse(
      'DEVICE_LIMIT_EXCEEDED',
      `Досягнуто ліміту активних пристроїв (${MAX_ACTIVE_DEVICES_PER_USER}). Відкличте старий пристрій у налаштуваннях.`,
      400,
      corsHeaders
    );
  }

  return jsonResponse(
    {
      userId: auth.userId,
      deviceId,
      deviceName,
      syncToken,
    },
    201,
    corsHeaders
  );
}

export async function handleRotateToken(
  auth: AuthContext,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const nextToken = generateSyncToken();
  const nextHash = await hashSyncToken(nextToken, resolveTokenPepper(env));
  const now = new Date().toISOString();

  const res = await env.DB.prepare(
    `UPDATE user_devices
     SET token_hash = ?, last_seen_at = ?
     WHERE id = ? AND user_id = ? AND revoked_at IS NULL`
  )
    .bind(nextHash, now, auth.deviceId, auth.userId)
    .run();

  if (!res.meta.changes) {
    return errorResponse('UNAUTHORIZED', 'Пристрій не знайдено або відкликано', 401, corsHeaders);
  }

  return jsonResponse(
    {
      deviceId: auth.deviceId,
      syncToken: nextToken,
      rotatedAt: now,
    },
    200,
    corsHeaders
  );
}

export async function handleRevokeDevice(
  deviceId: string,
  auth: AuthContext,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  if (!deviceId || deviceId.length > 64) {
    return errorResponse('BAD_REQUEST', 'Некоректний ID пристрою', 400, corsHeaders);
  }

  const now = new Date().toISOString();
  // Strict user_id scoping prevents IDOR across users
  const res = await env.DB.prepare(
    `UPDATE user_devices
     SET revoked_at = ?
     WHERE id = ? AND user_id = ? AND revoked_at IS NULL`
  )
    .bind(now, deviceId, auth.userId)
    .run();

  if (!res.meta.changes) {
    return errorResponse('NOT_FOUND', 'Пристрій не знайдено або вже відкликано', 404, corsHeaders);
  }

  return jsonResponse(
    {
      revoked: true,
      deviceId,
      revokedAt: now,
    },
    200,
    corsHeaders
  );
}
