/**
 * Recoverable multi-key backup import engine for localStorage.
 *
 * Architectural limitation: Web `localStorage` does NOT provide true ACID multi-key
 * transactions. This module mitigates partial-write risk via:
 * 1. In-memory pre-import snapshot of every touched portable key.
 * 2. Best-effort persistent recovery journal (`uni_schedule_import_recovery_v1`) to recover
 *    if the browser tab/PWA terminates abruptly mid-import.
 * 3. Per-key write + immediate read-back verification.
 * 4. Automatic rollback to the pre-import snapshot on QuotaExceededError, SecurityError,
 *    or read-back mismatch.
 */

export const IMPORT_RECOVERY_JOURNAL_KEY = 'uni_schedule_import_recovery_v1';

export const PORTABLE_STORAGE_KEYS = [
  'uni_schedule_attendance_v1',
  'uni_schedule_settings_v2',
  'uni_schedule_notes_v1',
  'uni_schedule_deadlines_v1',
  'uni_schedule_academic_completions_v1',
  'uni_schedule_stats_only_my_lessons_v1',
  'uni_schedule_push_prefs_v1',
  'uni_schedule_release_push_decision_v1',
  'uni_schedule_seen_releases_v1',
] as const;

export type PortableStorageKey = (typeof PORTABLE_STORAGE_KEYS)[number];

export type StorageSnapshot = Record<string, string | null>;

interface RecoveryJournal {
  startedAt: string;
  keys: string[];
  snapshot: StorageSnapshot;
}

export interface RecoverableWriteSuccess {
  ok: true;
  verifiedKeys: string[];
}

export interface RecoverableWriteFailure {
  ok: false;
  errorCode: 'quota' | 'security' | 'verification_mismatch' | 'unavailable' | 'unknown';
  message: string;
  rolledBack: boolean;
  rollbackErrors: string[];
}

export type RecoverableWriteResult = RecoverableWriteSuccess | RecoverableWriteFailure;

function classifyStorageError(err: unknown): 'quota' | 'security' | 'unknown' {
  if (err && typeof err === 'object') {
    const domErr = err as { name?: string; code?: number };
    if (
      domErr.name === 'QuotaExceededError' ||
      domErr.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      domErr.code === 22 ||
      domErr.code === 1014
    ) {
      return 'quota';
    }
    if (domErr.name === 'SecurityError') {
      return 'security';
    }
  }
  return 'unknown';
}

export function captureStorageSnapshot(keys: readonly string[]): StorageSnapshot {
  const snapshot: StorageSnapshot = {};
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return snapshot;
  }
  for (const key of keys) {
    try {
      snapshot[key] = window.localStorage.getItem(key);
    } catch {
      snapshot[key] = null;
    }
  }
  return snapshot;
}

export function restoreStorageSnapshot(snapshot: StorageSnapshot): {
  ok: boolean;
  restoredKeys: string[];
  failedKeys: string[];
  errors: string[];
} {
  const errors: string[] = [];
  const restoredKeys: string[] = [];
  const failedKeysSet = new Set<string>();
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return {
      ok: false,
      restoredKeys: [],
      failedKeys: Object.keys(snapshot),
      errors: ['localStorage недоступний для відкату.'],
    };
  }
  const entries = Object.entries(snapshot);
  // V5-048: Remove grown touched keys FIRST to free quota before restoring previous values
  for (const [key, prevValue] of entries) {
    try {
      window.localStorage.removeItem(key);
    } catch (err) {
      if (prevValue === null) {
        failedKeysSet.add(key);
        errors.push(
          `Не вдалося видалити ключ "${key}": ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
  }
  for (const [key, prevValue] of entries) {
    if (failedKeysSet.has(key)) continue;
    try {
      if (prevValue !== null) {
        window.localStorage.setItem(key, prevValue);
        const readBack = window.localStorage.getItem(key);
        if (readBack !== prevValue) {
          throw new Error('Перевірка цілісності після відкату не збіглася.');
        }
      }
      restoredKeys.push(key);
    } catch (err) {
      failedKeysSet.add(key);
      errors.push(
        `Не вдалося відновити ключ "${key}": ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
  const failedKeys = Array.from(failedKeysSet);
  return { ok: errors.length === 0 && failedKeys.length === 0, restoredKeys, failedKeys, errors };
}

/**
 * Applies a batch of pre-serialized `localStorage` entries with pre-import snapshot,
 * best-effort crash recovery journal, read-back verification, and automatic rollback on failure.
 */
export function applyRecoverableStorageWrites(
  writes: Readonly<Record<string, string>>
): RecoverableWriteResult {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return {
      ok: false,
      errorCode: 'unavailable',
      message: 'Локальне сховище браузера недоступне.',
      rolledBack: true,
      rollbackErrors: [],
    };
  }

  const keys = Object.keys(writes);
  if (keys.length === 0) {
    return { ok: true, verifiedKeys: [] };
  }

  const preSnapshot = captureStorageSnapshot(keys);

  // Best-effort persistent recovery journal (ignored if quota is already tight so it does not block valid imports)
  let journalWritten = false;
  try {
    const journal: RecoveryJournal = {
      startedAt: new Date().toISOString(),
      keys,
      snapshot: preSnapshot,
    };
    window.localStorage.setItem(IMPORT_RECOVERY_JOURNAL_KEY, JSON.stringify(journal));
    journalWritten = true;
  } catch {
    // Proceed with in-memory snapshot rollback; remove any stale journal
    try {
      window.localStorage.removeItem(IMPORT_RECOVERY_JOURNAL_KEY);
    } catch {
      // ignore
    }
  }

  const writtenKeys: string[] = [];
  try {
    for (const key of keys) {
      const value = writes[key];
      window.localStorage.setItem(key, value);
      writtenKeys.push(key);

      const readBack = window.localStorage.getItem(key);
      if (readBack !== value) {
        throw new Error(`VERIFY_MISMATCH:${key}`);
      }
    }

    if (journalWritten) {
      try {
        window.localStorage.removeItem(IMPORT_RECOVERY_JOURNAL_KEY);
      } catch {
        // ignore cleanup failure after verified writes
      }
    }

    return { ok: true, verifiedKeys: writtenKeys };
  } catch (err) {
    const isVerifyMismatch = err instanceof Error && err.message.startsWith('VERIFY_MISMATCH:');
    const errorCode = isVerifyMismatch ? 'verification_mismatch' : classifyStorageError(err);

    // Free journal space first so rollback has room even after QuotaExceededError
    try {
      window.localStorage.removeItem(IMPORT_RECOVERY_JOURNAL_KEY);
    } catch {
      // ignore
    }

    // Roll back only keys that were touched (or all keys in preSnapshot for completeness)
    const touchedSnapshot: StorageSnapshot = {};
    for (const k of writtenKeys) {
      touchedSnapshot[k] = preSnapshot[k] ?? null;
    }
    const rollback = restoreStorageSnapshot(touchedSnapshot);

    const message =
      errorCode === 'quota'
        ? 'Недостатньо пам’яті в локальному сховищі (QuotaExceededError). Попередній стан відновлено, файл резервної копії не змінено.'
        : errorCode === 'verification_mismatch'
          ? 'Перевірка цілісності після запису не пройдена. Попередній стан відновлено.'
          : 'Не вдалося записати імпортовані дані в локальне сховище. Попередній стан відновлено.';

    return {
      ok: false,
      errorCode,
      message,
      rolledBack: rollback.ok,
      rollbackErrors: rollback.errors,
    };
  }
}

const ALLOWED_RECOVERY_KEYS = new Set<string>(PORTABLE_STORAGE_KEYS);

export type StartupRecoveryStatus =
  | 'NO_RECOVERY_REQUIRED'
  | 'RECOVERY_SUCCESS'
  | 'RECOVERY_FAILED';

export interface StartupRecoveryResult {
  status: StartupRecoveryStatus;
  recovered: boolean;
  restoredKeys: string[];
  failedKeys: string[];
  journalRetained: boolean;
  errors: string[];
}

let pendingStartupRecovery: StartupRecoveryResult | null = null;

/**
 * Runs crash recovery synchronously BEFORE React mounts (`src/main.tsx`) so all hooks
 * hydrate directly from the restored pre-import snapshot (V5-045 / V5-052).
 * Never drops RECOVERY_FAILED errors.
 */
export function runStartupRecoveryOnce(): StartupRecoveryResult {
  const result = recoverInterruptedImportIfNeeded();
  if (result.status === 'RECOVERY_SUCCESS' || result.status === 'RECOVERY_FAILED') {
    pendingStartupRecovery = result;
  } else {
    pendingStartupRecovery = null;
  }
  return result;
}

export function getStartupRecoveryResult(): StartupRecoveryResult | null {
  return pendingStartupRecovery;
}

export function consumeStartupRecoveryResult(): StartupRecoveryResult | null {
  const current = pendingStartupRecovery;
  pendingStartupRecovery = null;
  return current;
}

/**
 * Retries startup recovery from Recovery Safe Mode without mounting main application hooks.
 */
export function retryStartupRecovery(): StartupRecoveryResult {
  return runStartupRecoveryOnce();
}

/**
 * Checks on startup whether a previous import was interrupted abruptly before completion.
 * If a valid recovery journal is found, restores ONLY allowlisted portable keys and clears
 * the journal ONLY after 100% verified restoration.
 */
export function recoverInterruptedImportIfNeeded(): StartupRecoveryResult {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return {
      status: 'NO_RECOVERY_REQUIRED',
      recovered: false,
      restoredKeys: [],
      failedKeys: [],
      journalRetained: false,
      errors: [],
    };
  }

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(IMPORT_RECOVERY_JOURNAL_KEY);
  } catch (err) {
    return {
      status: 'RECOVERY_FAILED',
      recovered: false,
      restoredKeys: [],
      failedKeys: [IMPORT_RECOVERY_JOURNAL_KEY],
      journalRetained: true,
      errors: [
        `Не вдалося прочитати журнал відновлення: ${err instanceof Error ? err.message : String(err)}`,
      ],
    };
  }
  if (!raw) {
    return {
      status: 'NO_RECOVERY_REQUIRED',
      recovered: false,
      restoredKeys: [],
      failedKeys: [],
      journalRetained: false,
      errors: [],
    };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<RecoveryJournal>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.snapshot ||
      typeof parsed.snapshot !== 'object' ||
      Array.isArray(parsed.snapshot) ||
      (parsed.keys !== undefined && !Array.isArray(parsed.keys))
    ) {
      try {
        window.localStorage.removeItem(IMPORT_RECOVERY_JOURNAL_KEY);
      } catch {
        // ignore
      }
      return {
        status: 'NO_RECOVERY_REQUIRED',
        recovered: false,
        restoredKeys: [],
        failedKeys: [],
        journalRetained: false,
        errors: [],
      };
    }

    // V5-013: Strictly filter recovery journal snapshot to allowlisted PORTABLE_STORAGE_KEYS with string|null values
    const filteredSnapshot: StorageSnapshot = {};
    for (const [k, v] of Object.entries(parsed.snapshot as Record<string, unknown>)) {
      if (ALLOWED_RECOVERY_KEYS.has(k) && (typeof v === 'string' || v === null)) {
        filteredSnapshot[k] = v;
      }
    }

    const keysCount = Object.keys(filteredSnapshot).length;
    if (keysCount === 0) {
      try {
        window.localStorage.removeItem(IMPORT_RECOVERY_JOURNAL_KEY);
      } catch {
        // ignore
      }
      return {
        status: 'NO_RECOVERY_REQUIRED',
        recovered: false,
        restoredKeys: [],
        failedKeys: [],
        journalRetained: false,
        errors: [],
      };
    }

    const restored = restoreStorageSnapshot(filteredSnapshot);
    if (!restored.ok) {
      // V5-052: Retain recovery journal on failure so user can safely retry without data loss
      return {
        status: 'RECOVERY_FAILED',
        recovered: false,
        restoredKeys: restored.restoredKeys,
        failedKeys: restored.failedKeys,
        journalRetained: true,
        errors: restored.errors,
      };
    }

    // Remove recovery journal ONLY after 100% verified restoration
    let journalRetained = false;
    try {
      window.localStorage.removeItem(IMPORT_RECOVERY_JOURNAL_KEY);
    } catch {
      journalRetained = true;
    }

    return {
      status: 'RECOVERY_SUCCESS',
      recovered: true,
      restoredKeys: restored.restoredKeys,
      failedKeys: [],
      journalRetained,
      errors: [],
    };
  } catch {
    try {
      window.localStorage.removeItem(IMPORT_RECOVERY_JOURNAL_KEY);
    } catch {
      // ignore
    }
    return {
      status: 'NO_RECOVERY_REQUIRED',
      recovered: false,
      restoredKeys: [],
      failedKeys: [],
      journalRetained: false,
      errors: [],
    };
  }
}
