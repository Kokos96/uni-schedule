import type { AttendanceRecord, AttendanceStatus } from '../types';
import { readStorage, writeStorage } from '../utils/storage';
import {
  clearStoredDeviceAuth,
  ensureRegisteredDevice,
  getApiBaseUrl,
  getStoredDeviceAuth,
} from './apiClient';

export type SyncAttendanceStatus = 'attended' | 'absent' | 'excused' | 'unmarked';

export interface AttendanceMutation {
  lessonId: string;
  lessonDate: string;
  status: SyncAttendanceStatus;
  updatedAt: string;
}

export interface RemoteAttendanceRecord {
  lessonId: string;
  lessonDate: string;
  status: SyncAttendanceStatus;
  updatedAt: string;
  serverVersion?: number;
}

export const ATTENDANCE_QUEUE_KEY = 'uni_schedule_attendance_queue_v1';
export const ATTENDANCE_LAST_SYNC_KEY = 'uni_schedule_attendance_last_sync_v1';
export const ATTENDANCE_SYNC_CURSOR_KEY = 'uni_schedule_attendance_sync_cursor_v1';

export function toSyncStatus(status: AttendanceStatus | null): SyncAttendanceStatus {
  if (status === 'present') return 'attended';
  if (status === 'absent') return 'absent';
  if (status === 'excused') return 'excused';
  return 'unmarked';
}

export function toLocalStatus(status: SyncAttendanceStatus): AttendanceStatus | null {
  if (status === 'attended') return 'present';
  if (status === 'absent') return 'absent';
  if (status === 'excused') return 'excused';
  return null;
}

export function readPendingQueue(): AttendanceMutation[] {
  const raw = readStorage<unknown>(ATTENDANCE_QUEUE_KEY, []);
  return Array.isArray(raw) ? (raw as AttendanceMutation[]) : [];
}

export function coalesceMutation(
  queue: readonly AttendanceMutation[],
  incoming: AttendanceMutation
): AttendanceMutation[] {
  const key = `${incoming.lessonId}:${incoming.lessonDate}`;
  const map = new Map<string, AttendanceMutation>();
  for (const item of queue) {
    map.set(`${item.lessonId}:${item.lessonDate}`, item);
  }
  const existing = map.get(key);
  if (!existing || incoming.updatedAt >= existing.updatedAt) {
    map.set(key, incoming);
  }
  return Array.from(map.values());
}

export function enqueueAttendanceMutation(mutation: AttendanceMutation): void {
  const next = coalesceMutation(readPendingQueue(), mutation);
  writeStorage(ATTENDANCE_QUEUE_KEY, next);
}

export function enqueueAttendanceMutations(mutations: readonly AttendanceMutation[]): void {
  if (mutations.length === 0) return;
  let next = readPendingQueue();
  for (const mutation of mutations) {
    next = coalesceMutation(next, mutation);
  }
  writeStorage(ATTENDANCE_QUEUE_KEY, next);
}

/**
 * Merges local records with remote server records using Last-Write-Wins (`updatedAt`)
 * while protecting any un-synced offline mutations in `pendingQueue`.
 */
export function mergeAttendanceWithRemote(
  localRecords: readonly AttendanceRecord[],
  remoteRecords: readonly RemoteAttendanceRecord[],
  pendingQueue: readonly AttendanceMutation[]
): AttendanceRecord[] {
  const map = new Map<
    string,
    { status: AttendanceStatus | null; updatedAt: string; serverVersion?: number }
  >();

  for (const rec of localRecords) {
    const key = `${rec.lessonId}:${rec.date}`;
    map.set(key, {
      status: rec.status,
      updatedAt: rec.updatedAt ?? '1970-01-01T00:00:00.000Z',
      serverVersion: rec.serverVersion,
    });
  }

  for (const remote of remoteRecords) {
    const key = `${remote.lessonId}:${remote.lessonDate}`;
    const current = map.get(key);
    const remoteHasNewerVersion =
      typeof remote.serverVersion === 'number' &&
      typeof current?.serverVersion === 'number' &&
      remote.serverVersion > current.serverVersion;
    if (!current || remoteHasNewerVersion || remote.updatedAt >= current.updatedAt) {
      map.set(key, {
        status: toLocalStatus(remote.status),
        updatedAt: remote.updatedAt,
        serverVersion: remote.serverVersion,
      });
    }
  }

  for (const pending of pendingQueue) {
    const key = `${pending.lessonId}:${pending.lessonDate}`;
    const current = map.get(key);
    if (!current || pending.updatedAt >= current.updatedAt) {
      map.set(key, {
        status: toLocalStatus(pending.status),
        updatedAt: pending.updatedAt,
        serverVersion: current?.serverVersion,
      });
    }
  }

  const merged: AttendanceRecord[] = [];
  for (const [key, value] of map.entries()) {
    if (value.status === null) continue;
    const sepIdx = key.lastIndexOf(':');
    const lessonId = key.slice(0, sepIdx);
    const date = key.slice(sepIdx + 1);
    merged.push({
      lessonId,
      date,
      status: value.status,
      updatedAt: value.updatedAt,
      ...(value.serverVersion !== undefined ? { serverVersion: value.serverVersion } : {}),
    });
  }

  return merged;
}

export const MAX_SYNC_BATCH_MUTATIONS = 250;
export const MAX_SYNC_BATCH_BYTES = 96 * 1024; // Safely under 128 KiB backend limit
export const MAX_SYNC_LESSON_ID_LENGTH = 128;
export const ATTENDANCE_QUARANTINE_KEY = 'uni_schedule_attendance_quarantine_v1';

export interface QuarantinedAttendanceMutation {
  mutation: AttendanceMutation;
  reason: string;
  quarantinedAt: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_SYNC_STATUSES = new Set<SyncAttendanceStatus>(['attended', 'absent', 'excused', 'unmarked']);

/**
 * Splits queued mutations into backend-valid items and quarantined items.
 * Invalid legacy records are NEVER silently dropped — they are preserved in diagnostic storage.
 */
export function partitionAttendanceMutationsForSync(
  mutations: readonly AttendanceMutation[],
  nowIso: string = new Date().toISOString()
): {
  valid: AttendanceMutation[];
  quarantined: QuarantinedAttendanceMutation[];
} {
  const valid: AttendanceMutation[] = [];
  const quarantined: QuarantinedAttendanceMutation[] = [];

  for (const m of mutations) {
    if (typeof m.lessonId !== 'string' || m.lessonId.trim().length === 0 || m.lessonId.length > MAX_SYNC_LESSON_ID_LENGTH) {
      quarantined.push({ mutation: m, reason: 'invalid_lesson_id_length', quarantinedAt: nowIso });
      continue;
    }
    if (typeof m.lessonDate !== 'string' || !ISO_DATE_RE.test(m.lessonDate)) {
      quarantined.push({ mutation: m, reason: 'invalid_lesson_date', quarantinedAt: nowIso });
      continue;
    }
    if (!VALID_SYNC_STATUSES.has(m.status)) {
      quarantined.push({ mutation: m, reason: 'invalid_status', quarantinedAt: nowIso });
      continue;
    }
    if (typeof m.updatedAt !== 'string' || Number.isNaN(Date.parse(m.updatedAt))) {
      quarantined.push({ mutation: m, reason: 'invalid_updated_at', quarantinedAt: nowIso });
      continue;
    }
    valid.push(m);
  }
  return { valid, quarantined };
}

/**
 * Chunks validated mutations into bounded batches respecting both mutation count
 * and UTF-8 JSON payload byte size limits.
 */
export function chunkAttendanceMutations(
  mutations: readonly AttendanceMutation[],
  maxBatchCount: number = MAX_SYNC_BATCH_MUTATIONS,
  maxBatchBytes: number = MAX_SYNC_BATCH_BYTES
): AttendanceMutation[][] {
  if (mutations.length === 0) return [];
  const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
  const byteLen = (s: string) => (encoder ? encoder.encode(s).length : s.length * 2);

  const chunks: AttendanceMutation[][] = [];
  let current: AttendanceMutation[] = [];
  let currentBytes = 64; // Envelope overhead

  for (const m of mutations) {
    const itemBytes = byteLen(JSON.stringify(m)) + 2;
    if (
      current.length > 0 &&
      (current.length >= maxBatchCount || currentBytes + itemBytes > maxBatchBytes)
    ) {
      chunks.push(current);
      current = [];
      currentBytes = 64;
    }
    current.push(m);
    currentBytes += itemBytes;
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
}

export function readQuarantinedAttendanceMutations(): QuarantinedAttendanceMutation[] {
  const raw = readStorage<unknown>(ATTENDANCE_QUARANTINE_KEY, []);
  return Array.isArray(raw) ? (raw as QuarantinedAttendanceMutation[]) : [];
}

function appendQuarantinedMutations(items: readonly QuarantinedAttendanceMutation[]): void {
  if (items.length === 0) return;
  const existing = readQuarantinedAttendanceMutations();
  // Cap diagnostic quarantine history at 200 entries (newest kept)
  const combined = [...existing, ...items].slice(-200);
  writeStorage(ATTENDANCE_QUARANTINE_KEY, combined);
}

export interface AttendanceSyncResult {
  synced: boolean;
  records: AttendanceRecord[];
  remoteRecords: RemoteAttendanceRecord[];
  remainingQueue: AttendanceMutation[];
  quarantinedCount?: number;
}

let activeAttendanceSyncPromise: Promise<AttendanceSyncResult> | null = null;
let pendingFollowUpPromise: Promise<AttendanceSyncResult> | null = null;
let pendingFollowUpRecords: readonly AttendanceRecord[] | null = null;
let activeSyncGeneration = 0;

export type AttendanceSyncRunner = (
  localRecords: readonly AttendanceRecord[],
  apiBaseUrlOverride?: string
) => Promise<AttendanceSyncResult>;

let syncRunnerImpl: AttendanceSyncRunner = runAttendanceSync;

/** Test-only hook for deterministic single-flight concurrency verification (V5-055). */
export function __setAttendanceSyncRunnerForTest(runner: AttendanceSyncRunner | null): void {
  syncRunnerImpl = runner ?? runAttendanceSync;
  activeAttendanceSyncPromise = null;
  pendingFollowUpPromise = null;
  pendingFollowUpRecords = null;
  activeSyncGeneration += 1;
}

/**
 * V5-055: Single-flight attendance sync with at most ONE coalesced follow-up wave.
 * N concurrent callers (2, 10, 100+) share the single pending follow-up promise
 * so parallel `runAttendanceSync()` executions are structurally impossible.
 */
export function syncAttendanceWithServer(
  localRecords: readonly AttendanceRecord[],
  apiBaseUrlOverride?: string
): Promise<AttendanceSyncResult> {
  if (activeAttendanceSyncPromise) {
    pendingFollowUpRecords = localRecords;
    if (!pendingFollowUpPromise) {
      const scheduledGen = activeSyncGeneration;
      const followUp = activeAttendanceSyncPromise
        .catch(() => null)
        .then(() => {
          pendingFollowUpPromise = null;
          if (scheduledGen !== activeSyncGeneration) {
            return {
              synced: false,
              records: [...(pendingFollowUpRecords ?? localRecords)],
              remoteRecords: [],
              remainingQueue: readPendingQueue(),
            };
          }
          const nextRecords = pendingFollowUpRecords ?? localRecords;
          pendingFollowUpRecords = null;
          return launchSingleFlightSync(nextRecords, apiBaseUrlOverride);
        });
      pendingFollowUpPromise = followUp;
    }
    return pendingFollowUpPromise;
  }
  return launchSingleFlightSync(localRecords, apiBaseUrlOverride);
}

function launchSingleFlightSync(
  localRecords: readonly AttendanceRecord[],
  apiBaseUrlOverride?: string
): Promise<AttendanceSyncResult> {
  const run = syncRunnerImpl(localRecords, apiBaseUrlOverride);
  activeAttendanceSyncPromise = run;
  return run.finally(() => {
    if (activeAttendanceSyncPromise === run) {
      activeAttendanceSyncPromise = null;
    }
  });
}

async function runAttendanceSync(
  localRecords: readonly AttendanceRecord[],
  apiBaseUrlOverride?: string
): Promise<AttendanceSyncResult> {
  const apiBaseUrl = apiBaseUrlOverride ?? getApiBaseUrl();
  if (!apiBaseUrl || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return {
      synced: false,
      records: [...localRecords],
      remoteRecords: [],
      remainingQueue: readPendingQueue(),
    };
  }

  const auth = await ensureRegisteredDevice(apiBaseUrl);
  const pendingSnapshot = readPendingQueue();
  let lastSyncAt = readStorage<string | null>(ATTENDANCE_LAST_SYNC_KEY, null);
  const rawSyncCursor = readStorage<unknown>(ATTENDANCE_SYNC_CURSOR_KEY, null);
  let lastSyncSeq: number | null = null;
  if (
    rawSyncCursor &&
    typeof rawSyncCursor === 'object' &&
    'userId' in rawSyncCursor &&
    'seq' in rawSyncCursor
  ) {
    const scoped = rawSyncCursor as { userId?: unknown; seq?: unknown };
    if (scoped.userId === auth.userId && typeof scoped.seq === 'number' && Number.isInteger(scoped.seq) && scoped.seq >= 0) {
      lastSyncSeq = scoped.seq;
    } else if (scoped.userId !== auth.userId) {
      // Account switched or device re-bound to a different user: force full resync for new account
      lastSyncAt = null;
      lastSyncSeq = null;
      writeStorage(ATTENDANCE_LAST_SYNC_KEY, null);
      writeStorage(ATTENDANCE_SYNC_CURSOR_KEY, null);
    }
  } else if (typeof rawSyncCursor === 'number' && Number.isInteger(rawSyncCursor) && rawSyncCursor >= 0) {
    lastSyncSeq = rawSyncCursor;
  }

  // If this is the very first sync and user has legacy local records, push them too
  const initialMutations: AttendanceMutation[] =
    !lastSyncAt && pendingSnapshot.length === 0
      ? localRecords.map((r) => ({
          lessonId: r.lessonId,
          lessonDate: r.date,
          status: toSyncStatus(r.status),
          updatedAt: r.updatedAt ?? new Date().toISOString(),
        }))
      : [];

  const rawMutations = [...pendingSnapshot, ...initialMutations];
  const { valid, quarantined } = partitionAttendanceMutationsForSync(rawMutations);

  if (quarantined.length > 0) {
    appendQuarantinedMutations(quarantined);
    const quarantinedKeys = new Set(
      quarantined.map((q) => `${q.mutation.lessonId}:${q.mutation.lessonDate}:${q.mutation.updatedAt}`)
    );
    const cleanedQueue = readPendingQueue().filter(
      (item) => !quarantinedKeys.has(`${item.lessonId}:${item.lessonDate}:${item.updatedAt}`)
    );
    writeStorage(ATTENDANCE_QUEUE_KEY, cleanedQueue);
  }

  const batches = chunkAttendanceMutations(valid);
  // Always perform at least 1 pull request even when there are 0 outgoing mutations
  const requestBatches: AttendanceMutation[][] = batches.length > 0 ? batches : [[]];

  const aggregatedRemoteMap = new Map<string, RemoteAttendanceRecord>();
  let anyBatchSucceeded = false;

  for (let i = 0; i < requestBatches.length; i += 1) {
    const batch = requestBatches[i]!;
    const res = await fetch(`${apiBaseUrl}/api/attendance/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${auth.syncToken}`,
      },
      body: JSON.stringify({
        mutations: batch,
        lastSyncAt,
        ...(lastSyncSeq !== null ? { lastSyncSeq } : {}),
      }),
    });

    if (!res.ok) {
      if (res.status === 401) {
        clearStoredDeviceAuth();
      }
      const remainingQueue = readPendingQueue();
      const remoteRecords = Array.from(aggregatedRemoteMap.values());
      return {
        synced: anyBatchSucceeded,
        records: anyBatchSucceeded
          ? mergeAttendanceWithRemote(localRecords, remoteRecords, remainingQueue)
          : [...localRecords],
        remoteRecords,
        remainingQueue,
        quarantinedCount: quarantined.length,
      };
    }

    const data = (await res.json()) as {
      serverTime: string;
      syncCursor?: number;
      records: RemoteAttendanceRecord[];
    };

    // V5-055: Guard against stale response if device/user identity changed mid-flight
    const currentAuth = getStoredDeviceAuth();
    if (currentAuth && (currentAuth.userId !== auth.userId || currentAuth.deviceId !== auth.deviceId)) {
      return {
        synced: false,
        records: [...localRecords],
        remoteRecords: [],
        remainingQueue: readPendingQueue(),
        quarantinedCount: quarantined.length,
      };
    }

    anyBatchSucceeded = true;

    for (const rec of data.records ?? []) {
      aggregatedRemoteMap.set(`${rec.lessonId}:${rec.lessonDate}`, rec);
    }

    // Per-batch acknowledgement: remove only mutations acknowledged in this chunk
    const sentMap = new Map(
      batch.map((m) => [`${m.lessonId}:${m.lessonDate}`, m.updatedAt])
    );
    const remainingQueue = readPendingQueue().filter((item) => {
      const sentAt = sentMap.get(`${item.lessonId}:${item.lessonDate}`);
      return !sentAt || item.updatedAt > sentAt;
    });

    writeStorage(ATTENDANCE_QUEUE_KEY, remainingQueue);
    writeStorage(ATTENDANCE_LAST_SYNC_KEY, data.serverTime);
    lastSyncAt = data.serverTime;
    if (
      typeof data.syncCursor === 'number' &&
      Number.isInteger(data.syncCursor) &&
      data.syncCursor >= 0
    ) {
      writeStorage(ATTENDANCE_SYNC_CURSOR_KEY, { userId: auth.userId, seq: data.syncCursor });
      lastSyncSeq = data.syncCursor;
    }
  }

  const finalRemainingQueue = readPendingQueue();
  const finalRemoteRecords = Array.from(aggregatedRemoteMap.values());
  const merged = mergeAttendanceWithRemote(
    localRecords,
    finalRemoteRecords,
    finalRemainingQueue
  );

  return {
    synced: true,
    records: merged,
    remoteRecords: finalRemoteRecords,
    remainingQueue: finalRemainingQueue,
    quarantinedCount: quarantined.length,
  };
}
