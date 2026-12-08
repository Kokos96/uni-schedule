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
  errors: string[];
} {
  const errors: string[] = [];
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return { ok: false, errors: ['localStorage недоступний для відкату.'] };
  }
  const entries = Object.entries(snapshot);
  // V5-048: Remove grown touched keys FIRST to free quota before restoring previous values
  for (const [key] of entries) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Best-effort pre-clear
    }
  }
  for (const [key, prevValue] of entries) {
    try {
      if (prevValue !== null) {
        window.localStorage.setItem(key, prevValue);
      }
    } catch (err) {
      errors.push(
        `Не вдалося відновити ключ "${key}": ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
  return { ok: errors.length === 0, errors };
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

export interface StartupRecoveryResult {
  recovered: boolean;
  restoredKeys: string[];
  errors: string[];
}

let pendingStartupRecovery: StartupRecoveryResult | null = null;

/**
 * Runs crash recovery synchronously BEFORE React mounts (`src/main.tsx`) so all hooks
 * hydrate directly from the restored pre-import snapshot (V5-045).
 */
export function runStartupRecoveryOnce(): StartupRecoveryResult {
  const result = recoverInterruptedImportIfNeeded();
  if (result.recovered) {
    pendingStartupRecovery = result;
  }
  return result;
}

export function consumeStartupRecoveryResult(): StartupRecoveryResult | null {
  const current = pendingStartupRecovery;
  pendingStartupRecovery = null;
  return current;
}

/**
 * Checks on startup whether a previous import was interrupted abruptly before completion.
 * If a valid recovery journal is found, restores ONLY allowlisted portable keys and clears the journal.
 */
export function recoverInterruptedImportIfNeeded(): StartupRecoveryResult {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return { recovered: false, restoredKeys: [], errors: [] };
  }

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(IMPORT_RECOVERY_JOURNAL_KEY);
  } catch {
    return { recovered: false, restoredKeys: [], errors: [] };
  }
  if (!raw) {
    return { recovered: false, restoredKeys: [], errors: [] };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<RecoveryJournal>;
    if (!parsed || typeof parsed !== 'object' || !parsed.snapshot || typeof parsed.snapshot !== 'object') {
      window.localStorage.removeItem(IMPORT_RECOVERY_JOURNAL_KEY);
      return { recovered: false, restoredKeys: [], errors: [] };
    }
    // V5-013: Strictly filter recovery journal snapshot to allowlisted PORTABLE_STORAGE_KEYS with string|null values
    const filteredSnapshot: StorageSnapshot = {};
    for (const [k, v] of Object.entries(parsed.snapshot as Record<string, unknown>)) {
      if (ALLOWED_RECOVERY_KEYS.has(k) && (typeof v === 'string' || v === null)) {
        filteredSnapshot[k] = v;
      }
    }
    const restored = restoreStorageSnapshot(filteredSnapshot);
    // W4 Follow-up: Only remove recovery journal after confirming restore succeeded 100%
    if (restored.ok) {
      try {
        window.localStorage.removeItem(IMPORT_RECOVERY_JOURNAL_KEY);
      } catch {
        // ignore
      }
    }
    return {
      recovered: restored.ok && Object.keys(filteredSnapshot).length > 0,
      restoredKeys: restored.ok ? Object.keys(filteredSnapshot) : [],
      errors: restored.errors,
    };
  } catch {
    try {
      window.localStorage.removeItem(IMPORT_RECOVERY_JOURNAL_KEY);
    } catch {
      // ignore
    }
    return { recovered: false, restoredKeys: [], errors: [] };
  }
}
