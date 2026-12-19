import type { AcademicEventCompletion } from './academicCalendar';
import { ensureRegisteredDevice, getApiBaseUrl, getStoredDeviceAuth } from '../services/apiClient';
import { readStorage, writeStorage } from './storage';

export const ACADEMIC_PENDING_SYNC_KEY = 'uni_schedule_academic_pending_sync_v1';
export const ACADEMIC_COMPLETION_SYNC_BATCH_SIZE = 50; // Safely below API cap (100) & D1 batch limits
export const MAX_ACADEMIC_EVENT_ID_LENGTH = 96;

export interface AcademicFlushResult {
  flushedCount: number;
  remainingCount: number;
  droppedInvalidCount: number;
  batchesSent: number;
  stoppedReason?: 'empty' | 'offline' | 'no_api' | 'no_auth' | 'auth_changed' | 'http_error' | 'network_error';
  lastHttpStatus?: number;
}

function isValidCompletionItem(item: unknown): item is AcademicEventCompletion {
  if (!item || typeof item !== 'object') return false;
  const c = item as Partial<AcademicEventCompletion>;
  return (
    typeof c.eventId === 'string' &&
    c.eventId.trim().length > 0 &&
    c.eventId.trim().length <= MAX_ACADEMIC_EVENT_ID_LENGTH &&
    typeof c.completed === 'boolean' &&
    typeof c.updatedAt === 'string' &&
    c.updatedAt.length > 0
  );
}

/**
 * Deduplicates pending academic completions by `eventId` using LWW (`updatedAt`)
 * and filters out malformed entries so one bad record cannot permanently stall sync.
 */
export function coalesceAndPartitionAcademicCompletions(
  raw: readonly unknown[]
): { valid: AcademicEventCompletion[]; droppedInvalidCount: number } {
  const map = new Map<string, AcademicEventCompletion>();
  let droppedInvalidCount = 0;

  for (const item of raw) {
    if (!isValidCompletionItem(item)) {
      droppedInvalidCount += 1;
      continue;
    }
    const normalized: AcademicEventCompletion = {
      eventId: item.eventId.trim(),
      completed: item.completed,
      ...(typeof item.note === 'string' ? { note: item.note.trim().slice(0, 300) } : {}),
      updatedAt: item.updatedAt,
    };
    const existing = map.get(normalized.eventId);
    if (!existing || normalized.updatedAt >= existing.updatedAt) {
      map.set(normalized.eventId, normalized);
    }
  }

  return { valid: Array.from(map.values()), droppedInvalidCount };
}

/**
 * Chunks academic completion mutations into bounded batches (default 50 <= API max 100).
 */
export function chunkAcademicCompletions(
  items: readonly AcademicEventCompletion[],
  batchSize = ACADEMIC_COMPLETION_SYNC_BATCH_SIZE
): AcademicEventCompletion[][] {
  const safeSize = Math.max(1, Math.min(batchSize, 100));
  const out: AcademicEventCompletion[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    out.push(items.slice(i, i + safeSize));
  }
  return out;
}

/**
 * OMEGA-005: Safely flushes offline pending academic completions in bounded chunks.
 * - Acknowledges and removes ONLY items confirmed by each succeeded chunk.
 * - Preserves concurrent local edits (newer `updatedAt`) made while a chunk is in-flight.
 * - Stops cleanly on 400/401/429/503/network errors without infinite retry storms.
 * - Guards against account switch / logout mid-flight.
 */
export async function flushPendingAcademicCompletions(
  apiBaseOverride?: string
): Promise<AcademicFlushResult> {
  const apiBase = apiBaseOverride ?? getApiBaseUrl();
  if (!apiBase) {
    return { flushedCount: 0, remainingCount: 0, droppedInvalidCount: 0, batchesSent: 0, stoppedReason: 'no_api' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const cur = readStorage<unknown[]>(ACADEMIC_PENDING_SYNC_KEY, []);
    return {
      flushedCount: 0,
      remainingCount: Array.isArray(cur) ? cur.length : 0,
      droppedInvalidCount: 0,
      batchesSent: 0,
      stoppedReason: 'offline',
    };
  }

  const rawPending = readStorage<unknown[]>(ACADEMIC_PENDING_SYNC_KEY, []);
  if (!Array.isArray(rawPending) || rawPending.length === 0) {
    return { flushedCount: 0, remainingCount: 0, droppedInvalidCount: 0, batchesSent: 0, stoppedReason: 'empty' };
  }

  const { valid, droppedInvalidCount } = coalesceAndPartitionAcademicCompletions(rawPending);
  if (droppedInvalidCount > 0) {
    writeStorage(ACADEMIC_PENDING_SYNC_KEY, valid);
  }
  if (valid.length === 0) {
    return { flushedCount: 0, remainingCount: 0, droppedInvalidCount, batchesSent: 0, stoppedReason: 'empty' };
  }

  let auth;
  try {
    auth = getStoredDeviceAuth() ?? (await ensureRegisteredDevice(apiBase));
  } catch {
    return {
      flushedCount: 0,
      remainingCount: valid.length,
      droppedInvalidCount,
      batchesSent: 0,
      stoppedReason: 'network_error',
    };
  }
  if (!auth?.syncToken) {
    return {
      flushedCount: 0,
      remainingCount: valid.length,
      droppedInvalidCount,
      batchesSent: 0,
      stoppedReason: 'no_auth',
    };
  }

  const chunks = chunkAcademicCompletions(valid, ACADEMIC_COMPLETION_SYNC_BATCH_SIZE);
  let flushedCount = 0;
  let batchesSent = 0;

  for (const chunk of chunks) {
    // Abort immediately if user logged out or switched accounts before sending next chunk
    const preAuth = getStoredDeviceAuth();
    if (!preAuth || preAuth.userId !== auth.userId || preAuth.deviceId !== auth.deviceId) {
      const cur = readStorage<unknown[]>(ACADEMIC_PENDING_SYNC_KEY, []);
      return {
        flushedCount,
        remainingCount: Array.isArray(cur) ? cur.length : 0,
        droppedInvalidCount,
        batchesSent,
        stoppedReason: 'auth_changed',
      };
    }

    let res: Response;
    try {
      res = await fetch(`${apiBase}/api/academic/completions`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.syncToken}`,
        },
        body: JSON.stringify({ completions: chunk }),
      });
    } catch {
      const cur = readStorage<unknown[]>(ACADEMIC_PENDING_SYNC_KEY, []);
      return {
        flushedCount,
        remainingCount: Array.isArray(cur) ? cur.length : 0,
        droppedInvalidCount,
        batchesSent,
        stoppedReason: 'network_error',
      };
    }

    batchesSent += 1;

    if (!res.ok) {
      // Stop remaining chunks cleanly on 400/401/429/503 without tight retry loop
      const cur = readStorage<unknown[]>(ACADEMIC_PENDING_SYNC_KEY, []);
      return {
        flushedCount,
        remainingCount: Array.isArray(cur) ? cur.length : 0,
        droppedInvalidCount,
        batchesSent,
        stoppedReason: 'http_error',
        lastHttpStatus: res.status,
      };
    }

    // Re-check auth identity after await so we never mutate another account's queue
    const postAuth = getStoredDeviceAuth();
    if (!postAuth || postAuth.userId !== auth.userId || postAuth.deviceId !== auth.deviceId) {
      const cur = readStorage<unknown[]>(ACADEMIC_PENDING_SYNC_KEY, []);
      return {
        flushedCount,
        remainingCount: Array.isArray(cur) ? cur.length : 0,
        droppedInvalidCount,
        batchesSent,
        stoppedReason: 'auth_changed',
      };
    }

    // Per-batch acknowledgement: remove ONLY items acknowledged in this chunk,
    // preserving any concurrent local edits with a strictly newer `updatedAt`.
    const currentRaw = readStorage<unknown[]>(ACADEMIC_PENDING_SYNC_KEY, []);
    const { valid: currentValid } = coalesceAndPartitionAcademicCompletions(
      Array.isArray(currentRaw) ? currentRaw : []
    );
    const sentMap = new Map(chunk.map((item) => [item.eventId, item.updatedAt]));
    const remaining = currentValid.filter((item) => {
      const sentAt = sentMap.get(item.eventId);
      return !sentAt || item.updatedAt > sentAt;
    });
    writeStorage(ACADEMIC_PENDING_SYNC_KEY, remaining);
    flushedCount += chunk.length;
  }

  const finalQueue = readStorage<unknown[]>(ACADEMIC_PENDING_SYNC_KEY, []);
  return {
    flushedCount,
    remainingCount: Array.isArray(finalQueue) ? finalQueue.length : 0,
    droppedInvalidCount,
    batchesSent,
  };
}
