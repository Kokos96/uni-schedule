import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  buildBackupPayload,
  deduplicateAttendanceRecords,
  parseAndValidateBackup,
} from '../../src/utils/backup';
import {
  consumeStartupRecoveryResult,
  IMPORT_RECOVERY_JOURNAL_KEY,
  restoreStorageSnapshot,
  runStartupRecoveryOnce,
} from '../../src/utils/backupRecovery';
import {
  classifyViewportCapability,
  type ViewportCapabilitySample,
} from '../../src/utils/viewportCapability';

const ROOT = process.cwd();

function installMockLocalStorage(quotaBytes?: number) {
  const store = new Map<string, string>();
  const mockStorage = {
    get length() {
      return store.size;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    getItem(k: string) {
      return store.has(k) ? store.get(k)! : null;
    },
    setItem(k: string, v: string) {
      if (quotaBytes !== undefined) {
        let total = 0;
        for (const [ek, ev] of store.entries()) {
          if (ek !== k) total += ek.length + ev.length;
        }
        if (total + k.length + v.length > quotaBytes) {
          const err = new Error('QuotaExceededError');
          err.name = 'QuotaExceededError';
          throw err;
        }
      }
      store.set(k, v);
    },
    removeItem(k: string) {
      store.delete(k);
    },
    clear() {
      store.clear();
    },
  };
  (globalThis as unknown as { window: { localStorage: typeof mockStorage } }).window = {
    localStorage: mockStorage,
  };
  return { store, mockStorage };
}

describe('Wave 3 Group C (V5-012, V5-013, V5-044..V5-048): Safe Migration Stabilization', () => {
  it('V5-013: rejects __proto__ eventId value in academicCompletions and filters recovery journal strictly to PORTABLE_STORAGE_KEYS', () => {
    const malicious = JSON.stringify({
      schemaVersion: 3,
      app: 'uni-schedule',
      exportedAt: '2026-12-08T12:00:00.000Z',
      data: {
        attendance: [],
        settings: {
          subgroup: 1,
          department: 'sp',
          electiveCourse: 'freelance',
          theme: 'dark',
          attendanceGoal: 80,
          showWeekends: false,
          semesterStartDate: '2026-09-01',
          desktopScheduleMode: 'day',
        },
        notes: [],
        deadlines: [],
        academicCompletions: {
          legit_key: {
            eventId: '__proto__',
            completed: true,
            updatedAt: '2026-12-08T12:00:00.000Z',
          },
        },
      },
    });
    const res = parseAndValidateBackup(malicious);
    assert.equal(res.valid, false, 'Value-level __proto__ eventId MUST be rejected');

    // Recovery journal must ignore non-portable keys (e.g. uni_schedule_device_auth_v1)
    const { store } = installMockLocalStorage();
    store.set('uni_schedule_device_auth_v1', 'ORIGINAL_SECRET_TOKEN');
    store.set('uni_schedule_notes_v1', 'CORRUPTED_PARTIAL');
    store.set(
      IMPORT_RECOVERY_JOURNAL_KEY,
      JSON.stringify({
        startedAt: '2026-12-08T12:00:00.000Z',
        snapshot: {
          uni_schedule_notes_v1: '[{"id":"n1"}]',
          uni_schedule_device_auth_v1: 'INJECTED_ATTACKER_TOKEN',
          evil_arbitrary_key: 'bad',
        },
      })
    );

    const rec = runStartupRecoveryOnce();
    assert.equal(rec.recovered, true);
    assert.deepEqual(rec.restoredKeys, ['uni_schedule_notes_v1']);
    assert.equal(store.get('uni_schedule_notes_v1'), '[{"id":"n1"}]');
    assert.equal(
      store.get('uni_schedule_device_auth_v1'),
      'ORIGINAL_SECRET_TOKEN',
      'Non-portable auth key MUST never be overwritten by recovery journal'
    );
    assert.equal(store.has('evil_arbitrary_key'), false);

    const consumed = consumeStartupRecoveryResult();
    assert.equal(consumed?.recovered, true);
    assert.equal(consumeStartupRecoveryResult(), null);

    // W4 Follow-up: Recovery journal MUST NOT be deleted if restoreStorageSnapshot fails (e.g. quota error)
    const { store: tightStore } = installMockLocalStorage(20);
    tightStore.set(
      IMPORT_RECOVERY_JOURNAL_KEY,
      JSON.stringify({
        startedAt: '2026-12-08T12:00:00.000Z',
        snapshot: { uni_schedule_notes_v1: 'X'.repeat(50) },
      })
    );
    const failedRec = runStartupRecoveryOnce();
    assert.equal(failedRec.recovered, false);
    assert.ok(failedRec.errors.length > 0);
    assert.equal(
      tightStore.has(IMPORT_RECOVERY_JOURNAL_KEY),
      true,
      'Recovery journal MUST remain intact when restore fails so next launch can retry'
    );
  });

  it('V5-044: dated local attendance record wins over undated legacy v1 incoming record during Merge', () => {
    const localDated = {
      lessonId: 'l1',
      date: '2026-12-08',
      status: 'present' as const,
      updatedAt: '2026-12-08T10:00:00.000Z',
    };
    const incomingLegacyV1 = {
      lessonId: 'l1',
      date: '2026-12-08',
      status: 'absent' as const,
      updatedAt: undefined,
    };

    const merged = deduplicateAttendanceRecords([localDated, incomingLegacyV1]);
    assert.equal(merged.length, 1);
    assert.equal(merged[0]!.status, 'present', 'Dated local record MUST win over undated legacy v1 record');
  });

  it('V5-046: classifyViewportCapability stays RESTRICTED_VIEWPORT across rapid taps within 500ms', () => {
    const base: Omit<ViewportCapabilitySample, 'timestampMs'> = {
      isStandalone: true,
      isIosTouchDevice: true,
      isPortrait: true,
      screenWidth: 440,
      screenHeight: 956,
      innerWidth: 440,
      innerHeight: 894,
      visualWidth: 440,
      visualHeight: 894,
      visualScale: 1,
      visualOffsetTop: 0,
      safeAreaTop: 0,
      hasFocusedTextInput: false,
      documentVisible: true,
    };

    const samples: ViewportCapabilitySample[] = [
      { ...base, timestampMs: 1000 },
      { ...base, timestampMs: 2600 },
      // Rapid tap 50ms later — previously caused spanMs=50 < 500 -> TRANSIENT_VIEWPORT!
      { ...base, timestampMs: 2650 },
    ];
    const evalRes = classifyViewportCapability(samples, 1000);
    assert.equal(evalRes.status, 'RESTRICTED_VIEWPORT');
  });

  it('V5-048: restoreStorageSnapshot removes grown keys BEFORE restoring prevValues to avoid secondary QuotaExceededError', () => {
    // Tight quota: 120 bytes total. Grown key uses 100 bytes; previous value was 40 bytes.
    const { store } = installMockLocalStorage(120);
    store.set('uni_schedule_notes_v1', 'X'.repeat(80)); // grown partial write
    const res = restoreStorageSnapshot({
      uni_schedule_notes_v1: 'OLD_OK',
      uni_schedule_deadlines_v1: 'D'.repeat(20),
    });
    assert.equal(res.ok, true, `Rollback should succeed after pre-clearing grown keys: ${res.errors.join('; ')}`);
    assert.equal(store.get('uni_schedule_notes_v1'), 'OLD_OK');
    assert.equal(store.get('uni_schedule_deadlines_v1'), 'D'.repeat(20));
  });

  it('V5-012, V5-045, V5-047, V5-048: verifies startup recovery in main.tsx, clean Replace settings, push-restored gate, and zero secret export', () => {
    const mainSrc = fs.readFileSync(path.join(ROOT, 'src/main.tsx'), 'utf8');
    assert.match(mainSrc, /runStartupRecoveryOnce\(\)/);

    const notifSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/settings/NotificationsSettingsSection.tsx'),
      'utf8'
    );
    assert.match(notifSrc, /isCheckingSubscription/);
    assert.match(notifSrc, /isBackupPushRestored/);

    const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
    assert.match(appSrc, /prepareBackupWritePlan\(/);
    const planSrc = fs.readFileSync(path.join(ROOT, 'src/utils/backupWritePlan.ts'), 'utf8');
    assert.match(planSrc, /mode === 'replace'\s*\?\s*\{\s*\.\.\.DEFAULT_SETTINGS/s);
    assert.match(appSrc, /setSeenReleaseIds/);

    // Verify buildBackupPayload never includes syncToken / device auth
    const payload = buildBackupPayload({
      attendance: [],
      settings: {
        subgroup: 1,
        department: 'sp',
        electiveCourse: 'freelance',
        theme: 'dark',
        attendanceGoal: 80,
        showWeekends: false,
        semesterStartDate: '2026-09-01',
        desktopScheduleMode: 'day',
        scheduleSourceMode: 'live',
      },
      notes: [],
      deadlines: [],
    });
    const serialized = JSON.stringify(payload);
    assert.ok(!serialized.includes('syncToken'));
    assert.ok(!serialized.includes('uni_schedule_device_auth'));
  });
});
