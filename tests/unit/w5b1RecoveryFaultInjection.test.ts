import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  IMPORT_RECOVERY_JOURNAL_KEY,
  applyRecoverableStorageWrites,
  consumeStartupRecoveryResult,
  getStartupRecoveryResult,
  recoverInterruptedImportIfNeeded,
  restoreStorageSnapshot,
  retryStartupRecovery,
  runStartupRecoveryOnce,
} from '../../src/utils/backupRecovery';

class FaultInjectableStorage {
  private map = new Map<string, string>();
  failSetOnKey: string | null = null;
  failSetErrorName = 'QuotaExceededError';
  failRemoveOnKey: string | null = null;
  corruptReadBackKey: string | null = null;
  quotaBytes: number | null = null;

  getItem(key: string): string | null {
    if (this.corruptReadBackKey === key) return '__CORRUPTED__';
    return this.map.has(key) ? this.map.get(key)! : null;
  }

  setItem(key: string, value: string): void {
    if (this.failSetOnKey === key) {
      const err = new Error(`Simulated ${this.failSetErrorName} on ${key}`);
      err.name = this.failSetErrorName;
      throw err;
    }
    if (this.quotaBytes !== null) {
      let total = 0;
      for (const [k, v] of this.map.entries()) {
        if (k !== key) total += k.length + v.length;
      }
      if (total + key.length + value.length > this.quotaBytes) {
        const err = new Error('Simulated QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
    }
    this.map.set(key, String(value));
  }

  removeItem(key: string): void {
    if (this.failRemoveOnKey === key) {
      throw new Error(`Simulated removeItem failure on ${key}`);
    }
    this.map.delete(key);
  }

  clear(): void {
    this.map.clear();
  }

  snapshotObj(): Record<string, string> {
    return Object.fromEntries(this.map.entries());
  }
}

function withStorage(fn: (storage: FaultInjectableStorage) => void): void {
  const prevWindow = (globalThis as Record<string, unknown>).window;
  const storage = new FaultInjectableStorage();
  (globalThis as Record<string, unknown>).window = { localStorage: storage };
  try {
    fn(storage);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  }
}

test('W5B1-A (V5-052 / V5-045): Startup Recovery Fault-Injection Matrix', async (t) => {
  await t.test('1. No recovery required -> NO_RECOVERY_REQUIRED', () => {
    withStorage(() => {
      const res = runStartupRecoveryOnce();
      assert.equal(res.status, 'NO_RECOVERY_REQUIRED');
      assert.equal(res.recovered, false);
      assert.equal(res.journalRetained, false);
      assert.equal(getStartupRecoveryResult(), null);
    });
  });

  await t.test('2. Crash before journal creation leaves original state intact', () => {
    withStorage((st) => {
      st.setItem('uni_schedule_attendance_v1', '[{"lessonId":"l1"}]');
      const res = runStartupRecoveryOnce();
      assert.equal(res.status, 'NO_RECOVERY_REQUIRED');
      assert.equal(st.getItem('uni_schedule_attendance_v1'), '[{"lessonId":"l1"}]');
    });
  });

  await t.test('3. Crash after journal creation & mid-import restores original snapshot and removes journal', () => {
    withStorage((st) => {
      st.setItem('uni_schedule_attendance_v1', '[{"lessonId":"partial-corrupt"}]');
      st.setItem('uni_schedule_notes_v1', '[{"id":"new-note"}]');
      st.setItem(
        IMPORT_RECOVERY_JOURNAL_KEY,
        JSON.stringify({
          startedAt: '2026-12-09T10:00:00Z',
          keys: ['uni_schedule_attendance_v1', 'uni_schedule_notes_v1'],
          snapshot: {
            uni_schedule_attendance_v1: '[{"lessonId":"orig-1"}]',
            uni_schedule_notes_v1: null,
          },
        })
      );

      const res = runStartupRecoveryOnce();
      assert.equal(res.status, 'RECOVERY_SUCCESS');
      assert.equal(res.recovered, true);
      assert.equal(res.journalRetained, false);
      assert.equal(st.getItem('uni_schedule_attendance_v1'), '[{"lessonId":"orig-1"}]');
      assert.equal(st.getItem('uni_schedule_notes_v1'), null);
      assert.equal(st.getItem(IMPORT_RECOVERY_JOURNAL_KEY), null);
      assert.equal(consumeStartupRecoveryResult()?.status, 'RECOVERY_SUCCESS');
    });
  });

  await t.test('4. Failed restore on setItem QuotaExceededError -> RECOVERY_FAILED, journal RETAINED, followed by successful retry', () => {
    withStorage((st) => {
      st.setItem('uni_schedule_attendance_v1', '[{"lessonId":"corrupt"}]');
      st.setItem('uni_schedule_notes_v1', '[{"id":"corrupt"}]');
      st.setItem(
        IMPORT_RECOVERY_JOURNAL_KEY,
        JSON.stringify({
          startedAt: '2026-12-09T10:00:00Z',
          keys: ['uni_schedule_attendance_v1', 'uni_schedule_notes_v1'],
          snapshot: {
            uni_schedule_attendance_v1: '[{"lessonId":"orig-att"}]',
            uni_schedule_notes_v1: '[{"id":"orig-note"}]',
          },
        })
      );

      // Fault inject QuotaExceededError on 2nd restored key
      st.failSetOnKey = 'uni_schedule_notes_v1';
      const failed = runStartupRecoveryOnce();
      assert.equal(failed.status, 'RECOVERY_FAILED');
      assert.equal(failed.recovered, false);
      assert.equal(failed.journalRetained, true);
      assert.deepEqual(failed.failedKeys, ['uni_schedule_notes_v1']);
      assert.ok(failed.errors.length > 0);
      // Journal MUST be retained & error MUST NOT be dropped
      assert.notEqual(st.getItem(IMPORT_RECOVERY_JOURNAL_KEY), null);
      assert.equal(getStartupRecoveryResult()?.status, 'RECOVERY_FAILED');

      // Clear fault (simulating user freeing space / retry click in RecoverySafeMode)
      st.failSetOnKey = null;
      const retried = retryStartupRecovery();
      assert.equal(retried.status, 'RECOVERY_SUCCESS');
      assert.equal(retried.recovered, true);
      assert.equal(retried.journalRetained, false);
      assert.equal(st.getItem('uni_schedule_attendance_v1'), '[{"lessonId":"orig-att"}]');
      assert.equal(st.getItem('uni_schedule_notes_v1'), '[{"id":"orig-note"}]');
      assert.equal(st.getItem(IMPORT_RECOVERY_JOURNAL_KEY), null);
    });
  });

  await t.test('5. Failure during removeItem() on key whose prevValue was null -> RECOVERY_FAILED & journal retained', () => {
    withStorage((st) => {
      st.setItem('uni_schedule_deadlines_v1', '[{"id":"unwanted"}]');
      st.setItem(
        IMPORT_RECOVERY_JOURNAL_KEY,
        JSON.stringify({
          startedAt: '2026-12-09T10:00:00Z',
          keys: ['uni_schedule_deadlines_v1'],
          snapshot: { uni_schedule_deadlines_v1: null },
        })
      );
      st.failRemoveOnKey = 'uni_schedule_deadlines_v1';

      const res = runStartupRecoveryOnce();
      assert.equal(res.status, 'RECOVERY_FAILED');
      assert.equal(res.journalRetained, true);
      assert.deepEqual(res.failedKeys, ['uni_schedule_deadlines_v1']);
      assert.notEqual(st.getItem(IMPORT_RECOVERY_JOURNAL_KEY), null);
    });
  });

  await t.test('6. Read-back mismatch during restoreStorageSnapshot -> ok:false and RECOVERY_FAILED', () => {
    withStorage((st) => {
      st.corruptReadBackKey = 'uni_schedule_attendance_v1';
      const restored = restoreStorageSnapshot({
        uni_schedule_attendance_v1: '[{"lessonId":"orig"}]',
      });
      assert.equal(restored.ok, false);
      assert.deepEqual(restored.failedKeys, ['uni_schedule_attendance_v1']);
    });
  });

  await t.test('7. Repeated startup recovery after success is idempotent NO_RECOVERY_REQUIRED', () => {
    withStorage((st) => {
      st.setItem(
        IMPORT_RECOVERY_JOURNAL_KEY,
        JSON.stringify({
          startedAt: '2026-12-09T10:00:00Z',
          keys: ['uni_schedule_attendance_v1'],
          snapshot: { uni_schedule_attendance_v1: '[{"lessonId":"ok"}]' },
        })
      );
      assert.equal(runStartupRecoveryOnce().status, 'RECOVERY_SUCCESS');
      assert.equal(runStartupRecoveryOnce().status, 'NO_RECOVERY_REQUIRED');
      assert.equal(st.getItem('uni_schedule_attendance_v1'), '[{"lessonId":"ok"}]');
    });
  });

  await t.test('8. Corrupt JSON journal & unsupported journal format are cleared safely without crashing', () => {
    withStorage((st) => {
      st.setItem(IMPORT_RECOVERY_JOURNAL_KEY, '{corrupt json');
      assert.equal(recoverInterruptedImportIfNeeded().status, 'NO_RECOVERY_REQUIRED');
      assert.equal(st.getItem(IMPORT_RECOVERY_JOURNAL_KEY), null);

      st.setItem(IMPORT_RECOVERY_JOURNAL_KEY, JSON.stringify({ startedAt: 'x', snapshot: ['bad-array'] }));
      assert.equal(recoverInterruptedImportIfNeeded().status, 'NO_RECOVERY_REQUIRED');
      assert.equal(st.getItem(IMPORT_RECOVERY_JOURNAL_KEY), null);

      // Disallowed non-portable keys only
      st.setItem(
        IMPORT_RECOVERY_JOURNAL_KEY,
        JSON.stringify({ startedAt: 'x', snapshot: { uni_schedule_device_auth_v1: 'hijack' } })
      );
      assert.equal(recoverInterruptedImportIfNeeded().status, 'NO_RECOVERY_REQUIRED');
      assert.equal(st.getItem('uni_schedule_device_auth_v1'), null);
    });
  });

  await t.test('9. QuotaExceededError during applyRecoverableStorageWrites rolls back touched keys', () => {
    withStorage((st) => {
      st.setItem('uni_schedule_attendance_v1', '[{"lessonId":"orig"}]');
      st.failSetOnKey = 'uni_schedule_notes_v1';
      const res = applyRecoverableStorageWrites({
        uni_schedule_attendance_v1: '[{"lessonId":"new"}]',
        uni_schedule_notes_v1: '[{"id":"too-big"}]',
      });
      assert.equal(res.ok, false);
      if (!res.ok) {
        assert.equal(res.errorCode, 'quota');
        assert.equal(res.rolledBack, true);
      }
      assert.equal(st.getItem('uni_schedule_attendance_v1'), '[{"lessonId":"orig"}]');
      assert.equal(st.getItem(IMPORT_RECOVERY_JOURNAL_KEY), null);
    });
  });

  await t.test('10. Recovery operates with zero network & zero dependency on lazy backup.ts, and main.tsx gates <App /> on RECOVERY_FAILED', () => {
    const recoverySrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/utils/backupRecovery.ts'),
      'utf8'
    );
    assert.equal(recoverySrc.includes("from './backup'"), false);
    assert.equal(recoverySrc.includes('fetch('), false);

    const mainSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/main.tsx'), 'utf8');
    assert.match(mainSrc, /startupRecovery\.status === 'RECOVERY_FAILED'/);
    assert.match(mainSrc, /<RecoverySafeMode /);
  });
});
