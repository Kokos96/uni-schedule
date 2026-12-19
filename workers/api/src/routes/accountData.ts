import { errorResponse, jsonResponse, parseJsonBody } from '../security';
import type { AuthContext, Env } from '../types';

const REQUIRED_CONFIRM_TOKEN = 'DELETE_SYNCED_DATA';

/**
 * V5-037 (Option C): Explicit account-wide deletion of synchronized user data.
 *
 * Converts all server-side `attendance_records` and `academic_event_completions`
 * for `auth.userId` into monotonic LWW tombstones (`status = 'unmarked'`,
 * `completed = 0`, `updated_at = now`, `server_version = server_version + 1`).
 *
 * Why tombstones instead of raw DELETE:
 * - Other devices pulling incremental sync receive the tombstones and clear their local copies.
 * - Offline/stale devices attempting to push pre-deletion mutations (`updatedAt < clearedAt`)
 *   are rejected by LWW and cannot resurrect deleted records.
 * - Local-only notes and deadlines on other devices are NOT stored on the server and are
 *   not affected by this endpoint (explicitly disclosed in UI and Privacy Policy).
 */
export async function handleClearSyncedAccountData(
  request: Request,
  auth: AuthContext,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const parsed = await parseJsonBody<{ confirm?: unknown }>(request, 4096);
  if (!parsed.ok) {
    return errorResponse('BAD_REQUEST', parsed.message, 400, corsHeaders);
  }

  if (parsed.data.confirm !== REQUIRED_CONFIRM_TOKEN) {
    return errorResponse(
      'CONFIRMATION_REQUIRED',
      `Потрібне явне підтвердження (${REQUIRED_CONFIRM_TOKEN}) для видалення синхронізованих даних акаунта.`,
      400,
      corsHeaders
    );
  }

  const now = new Date().toISOString();

  const [, attendanceRes, completionsRes] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO attendance_sync_cursors (user_id, last_seq) VALUES (?, 1)
       ON CONFLICT(user_id) DO UPDATE SET last_seq = attendance_sync_cursors.last_seq + 1`
    ).bind(auth.userId),
    env.DB.prepare(
      `UPDATE attendance_records
       SET status = 'unmarked',
           updated_at = ?,
           server_updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
           sync_seq = (SELECT last_seq FROM attendance_sync_cursors WHERE user_id = ?),
           server_version = COALESCE(server_version, 1) + 1,
           device_id = ?
       WHERE user_id = ?`
    ).bind(now, auth.userId, auth.deviceId, auth.userId),
    env.DB.prepare(
      `UPDATE academic_event_completions
       SET completed = 0,
           note = NULL,
           updated_at = ?
       WHERE user_id = ?`
    ).bind(now, auth.userId),
  ]);

  return jsonResponse(
    {
      cleared: true,
      scope: 'account_synced_data',
      clearedAt: now,
      attendanceTombstoned: attendanceRes.meta?.changes ?? 0,
      completionsTombstoned: completionsRes.meta?.changes ?? 0,
    },
    200,
    corsHeaders,
    { 'Cache-Control': 'no-store' }
  );
}
