import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BACKUP_SCHEMA_VERSION,
  buildBackupPayload,
  MAX_BACKUP_BYTES,
  mergeAcademicCompletionsMap,
  mergeBackups,
  parseAndValidateBackup,
} from '../../src/utils/backup';
import {
  applyRecoverableStorageWrites,
  IMPORT_RECOVERY_JOURNAL_KEY,
  recoverInterruptedImportIfNeeded,
} from '../../src/utils/backupRecovery';
import { mergeAttendanceWithRemote } from '../../src/services/attendanceSync';
import {
  classifyViewportCapability,
  type ViewportCapabilitySample,
} from '../../src/utils/viewportCapability';
import type { UniScheduleBackupData } from '../../src/types/backup';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  public onSetItem?: (key: string, value: string) => void;

  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    if (this.onSetItem) this.onSetItem(key, value);
    this.map.set(key, String(value));
  }
}

function withMockWindowStorage<T>(fn: (storage: MemoryStorage) => T): T {
  const storage = new MemoryStorage();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = { localStorage: storage };
  try {
    return fn(storage);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
}

function makeFullBackupData(): UniScheduleBackupData {
  return {
    attendance: [
      {
        lessonId: 'les-1',
        date: '2026-12-01',
        status: 'present',
        updatedAt: '2026-12-01T10:00:00.000Z',
        serverVersion: 42, // Must be stripped on export
      },
      {
        lessonId: 'les-2',
        date: '2026-12-02',
        status: 'excused',
        updatedAt: '2026-12-02T12:30:00.000Z',
      },
    ],
    settings: {
      subgroup: 2,
      department: 'oit',
      electiveCourse: 'management',
      theme: 'light',
      attendanceGoal: 85,
      showWeekends: true,
      semesterStartDate: '2026-09-01',
      desktopScheduleMode: 'day',
      scheduleSourceMode: 'live',
      universityProfile: {
        universityId: 'lnu',
        facultyId: 'ami',
        facultyName: 'Факультет прикладної математики та інформатики',
        programId: 'cs-122',
        programName: "Комп'ютерні науки",
        course: 3,
        groupId: 'pmi-31',
        groupName: 'ПМІ-31',
        subgroup: 2,
      },
      selectedElectives: ['web-security'],
      selectedTrack: 2,
      selectedParallelGroups: { english: 'eng-2' },
      seasonal: {
        mode: 'christmas',
        palette: 'midnight',
        snowfall: 'strong',
        animatedGarlands: true,
        festiveAnimations: false,
      },
    },
    notes: [
      {
        id: 'note-1',
        lessonId: 'les-1',
        date: '2026-12-01',
        content: 'Принести лабораторну №4',
        link: 'https://example.edu/lab4',
        deadlineDate: '2026-12-08',
        updatedAt: '2026-12-01T11:00:00.000Z',
      },
    ],
    deadlines: [
      {
        id: 'dl-1',
        title: 'Здати курсову',
        subjectName: 'Бази даних',
        lessonId: 'les-1',
        dueDate: '2026-12-15',
        dueTime: '18:00',
        priority: 'high',
        completed: false,
        notes: 'Перевірити діаграму ER',
        link: 'https://example.edu/coursework',
        createdAt: '2026-12-01T09:00:00.000Z',
        updatedAt: '2026-12-02T09:00:00.000Z',
      },
    ],
    academicCompletions: {
      'exam-math-2026': {
        eventId: 'exam-math-2026',
        completed: true,
        note: 'Складено на 92',
        updatedAt: '2026-12-04T15:00:00.000Z',
      },
    },
    statsOnlyMyLessons: true,
    notificationPreferences: {
      enabled: true,
      morningEnabled: true,
      morningTime: '07:45',
      beforeLessonEnabled: true,
      beforeLessonMinutes: 15,
      beforeEndEnabled: false,
      beforeEndMinutes: 5,
      eveningEnabled: true,
      eveningTime: '21:00',
      fridayEnabled: true,
      fridayTime: '17:30',
      releaseUpdatesEnabled: true,
      exam24hEnabled: true,
      exam1hEnabled: true,
      creditEveEnabled: false,
      consultationEnabled: true,
      academicChangeEnabled: true,
      releasePushDecision: 'opt_in',
    },
    seenReleases: ['4.3.4.1', '4.4.0.1'],
  };
}

describe('H01 Safe Migration — Backup Schema v1/v2/v3 & Security Hardening', () => {
  it('roundtrips full v3 backup including seasonal, programId/Name, academicCompletions, stats & push prefs', () => {
    const input = makeFullBackupData();
    const payload = buildBackupPayload(input);
    assert.equal(payload.schemaVersion, BACKUP_SCHEMA_VERSION);
    assert.equal(
      (payload.data.attendance[0] as { serverVersion?: number }).serverVersion,
      undefined
    );

    const parsed = parseAndValidateBackup(JSON.stringify(payload));
    assert.equal(parsed.valid, true);
    if (!parsed.valid) return;

    assert.equal(parsed.format, 'v3');
    assert.equal(parsed.presentSections.academicCompletions, true);
    assert.equal(parsed.presentSections.seasonal, true);
    assert.equal(parsed.presentSections.notificationPreferences, true);
    assert.equal(parsed.presentSections.statsOnlyMyLessons, true);
    assert.equal(parsed.counts.academicCompletions, 1);
    assert.equal(parsed.backup.data.settings.universityProfile?.programId, 'cs-122');
    assert.equal(parsed.backup.data.settings.universityProfile?.programName, "Комп'ютерні науки");
    assert.equal(parsed.backup.data.settings.seasonal?.palette, 'midnight');
    assert.equal(parsed.backup.data.settings.seasonal?.snowfall, 'strong');
    assert.equal(parsed.backup.data.academicCompletions?.['exam-math-2026']?.completed, true);
    assert.equal(parsed.backup.data.statsOnlyMyLessons, true);
    assert.equal(parsed.backup.data.notificationPreferences?.morningTime, '07:45');
    assert.equal(parsed.backup.data.notificationPreferences?.releasePushDecision, 'opt_in');
    assert.deepEqual(parsed.backup.data.seenReleases, ['4.3.4.1', '4.4.0.1']);
    assert.ok(parsed.warnings.some((w) => w.includes('push-сповіщення')));
  });

  it('imports legacy v2 backup safely without marking absent v3 sections as present', () => {
    const v2Json = JSON.stringify({
      schemaVersion: 2,
      exportedAt: '2026-11-20T10:00:00.000Z',
      appVersion: '4.3.4',
      data: {
        attendance: [{ lessonId: 'l1', date: '2026-11-10', status: 'present' }],
        settings: {
          subgroup: 1,
          department: 'sp',
          electiveCourse: 'freelance',
          theme: 'dark',
          attendanceGoal: 80,
          showWeekends: false,
          semesterStartDate: '2026-09-01',
          desktopScheduleMode: 'week',
        },
        notes: [],
        deadlines: [],
      },
    });

    const res = parseAndValidateBackup(v2Json);
    assert.equal(res.valid, true);
    if (!res.valid) return;
    assert.equal(res.format, 'v2');
    assert.equal(res.presentSections.academicCompletions, false);
    assert.equal(res.presentSections.seasonal, false);
    assert.equal(res.presentSections.notificationPreferences, false);
    assert.equal(res.presentSections.statsOnlyMyLessons, false);
    assert.ok(res.warnings.length > 0);
  });

  it('imports legacy v1 raw AttendanceRecord[] safely', () => {
    const v1Json = JSON.stringify([{ lessonId: 'l1', date: '2026-10-05', status: 'absent' }]);
    const res = parseAndValidateBackup(v1Json);
    assert.equal(res.valid, true);
    if (!res.valid) return;
    assert.equal(res.format, 'legacy_attendance_v1');
    assert.equal(res.isPartialAttendanceOnly, true);
    assert.equal(res.presentSections.settings, false);
    assert.equal(res.counts.attendance, 1);
  });

  it('rejects unsupported future schema version and malformed JSON', () => {
    assert.equal(parseAndValidateBackup(JSON.stringify({ schemaVersion: 99, data: {} })).valid, false);
    assert.equal(parseAndValidateBackup('{"schemaVersion": 3, bad').valid, false);
  });

  it('rejects prototype pollution payloads (__proto__, constructor, prototype)', () => {
    const p1 =
      '{"schemaVersion":3,"data":{"__proto__":{"isAdmin":true},"attendance":[],"notes":[],"deadlines":[],"settings":{"subgroup":1,"department":"sp","electiveCourse":"freelance"}}}';
    const p2 =
      '{"schemaVersion":3,"data":{"constructor":{"prototype":{"x":1}},"attendance":[],"notes":[],"deadlines":[],"settings":{"subgroup":1,"department":"sp","electiveCourse":"freelance"}}}';
    assert.equal(parseAndValidateBackup(p1).valid, false);
    assert.equal(parseAndValidateBackup(p2).valid, false);
  });

  it('rejects security-sensitive credentials (syncToken, pushSubscription, p256dh, endpoint)', () => {
    const withToken = JSON.stringify({
      schemaVersion: 3,
      data: { ...makeFullBackupData(), syncToken: 'secret-bearer-token' },
    });
    const withPushSecret = JSON.stringify({
      schemaVersion: 3,
      data: {
        ...makeFullBackupData(),
        pushSubscription: { endpoint: 'https://push.example/1', p256dh: 'abc' },
      },
    });
    assert.equal(parseAndValidateBackup(withToken).valid, false);
    assert.equal(parseAndValidateBackup(withPushSecret).valid, false);
  });

  it('rejects unsafe URL schemes (javascript:, data:) in notes and deadlines', () => {
    const badNote = makeFullBackupData();
    badNote.notes[0].link = 'javascript:alert(1)';
    const resNote = parseAndValidateBackup(
      JSON.stringify({
        schemaVersion: 3,
        exportedAt: '2026-12-05T00:00:00Z',
        appVersion: '4.4.0.1',
        data: badNote,
      })
    );
    assert.equal(resNote.valid, false);

    const badDeadline = makeFullBackupData();
    badDeadline.deadlines[0].link = 'data:text/html,<script>alert(1)</script>';
    const resDl = parseAndValidateBackup(
      JSON.stringify({
        schemaVersion: 3,
        exportedAt: '2026-12-05T00:00:00Z',
        appVersion: '4.4.0.1',
        data: badDeadline,
      })
    );
    assert.equal(resDl.valid, false);
  });

  it('accepts realistic large valid backup under 2 MiB and rejects oversized > 2 MiB backup', () => {
    const large = makeFullBackupData();
    large.attendance = Array.from({ length: 1500 }, (_, i) => ({
      lessonId: `les-${i % 40}`,
      date: `2026-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
      status: i % 3 === 0 ? 'present' : i % 3 === 1 ? 'absent' : 'excused',
      updatedAt: '2026-12-01T10:00:00.000Z',
    }));
    large.notes = Array.from({ length: 250 }, (_, i) => ({
      id: `n-${i}`,
      lessonId: `les-${i % 40}`,
      content: `Нотатка до лекції #${i}: підготувати конспект та приклади коду.`,
      updatedAt: '2026-12-01T10:00:00.000Z',
    }));
    large.deadlines = Array.from({ length: 150 }, (_, i) => ({
      id: `d-${i}`,
      title: `Лабораторна робота #${i}`,
      dueDate: '2026-12-20',
      priority: i % 2 === 0 ? 'high' : 'normal',
      completed: false,
      createdAt: '2026-12-01T09:00:00.000Z',
    }));

    const json = JSON.stringify(buildBackupPayload(large));
    assert.ok(new TextEncoder().encode(json).length < MAX_BACKUP_BYTES);
    assert.equal(parseAndValidateBackup(json).valid, true);

    const oversized = ' '.repeat(MAX_BACKUP_BYTES + 1024);
    assert.equal(parseAndValidateBackup(oversized).valid, false);
  });

  it('merges duplicates idempotently with newer timestamps winning across repeated imports', () => {
    const current = makeFullBackupData();
    const incoming = makeFullBackupData();
    incoming.attendance[0] = {
      ...incoming.attendance[0],
      status: 'absent',
      updatedAt: '2026-12-04T10:00:00.000Z',
    };
    incoming.academicCompletions = {
      'exam-math-2026': {
        eventId: 'exam-math-2026',
        completed: false,
        updatedAt: '2026-12-03T10:00:00.000Z', // older -> current should win
      },
      'exam-algo-2026': {
        eventId: 'exam-algo-2026',
        completed: true,
        updatedAt: '2026-12-05T08:00:00.000Z',
      },
    };

    const mergedOnce = mergeBackups(current, incoming);
    const mergedTwice = mergeBackups(mergedOnce, incoming);

    assert.deepEqual(mergedOnce.attendance, mergedTwice.attendance);
    assert.equal(mergedOnce.attendance.find((r) => r.lessonId === 'les-1')?.status, 'absent');
    assert.equal(mergedOnce.academicCompletions?.['exam-math-2026']?.completed, true);
    assert.equal(mergedOnce.academicCompletions?.['exam-algo-2026']?.completed, true);
  });
});

describe('H01 Safe Migration — Recoverable Storage Writes & Failure Rollback', () => {
  it('applies multi-key writes and cleans up recovery journal on success', () => {
    withMockWindowStorage((storage) => {
      const res = applyRecoverableStorageWrites({
        uni_schedule_attendance_v1: '[{"lessonId":"l1"}]',
        uni_schedule_notes_v1: '[{"id":"n1"}]',
      });
      assert.equal(res.ok, true);
      assert.equal(storage.getItem('uni_schedule_attendance_v1'), '[{"lessonId":"l1"}]');
      assert.equal(storage.getItem('uni_schedule_notes_v1'), '[{"id":"n1"}]');
      assert.equal(storage.getItem(IMPORT_RECOVERY_JOURNAL_KEY), null);
    });
  });

  it('rolls back all written keys on QuotaExceededError without leaving partial state', () => {
    withMockWindowStorage((storage) => {
      storage.setItem('uni_schedule_attendance_v1', '["old-att"]');
      storage.setItem('uni_schedule_notes_v1', '["old-notes"]');

      storage.onSetItem = (key, value) => {
        if (key === 'uni_schedule_notes_v1' && value === '["new-notes"]') {
          const err = new Error('Quota exceeded');
          err.name = 'QuotaExceededError';
          throw err;
        }
      };

      const res = applyRecoverableStorageWrites({
        uni_schedule_attendance_v1: '["new-att"]',
        uni_schedule_notes_v1: '["new-notes"]',
      });

      assert.equal(res.ok, false);
      if (!res.ok) {
        assert.equal(res.errorCode, 'quota');
        assert.equal(res.rolledBack, true);
      }
      assert.equal(storage.getItem('uni_schedule_attendance_v1'), '["old-att"]');
      assert.equal(storage.getItem('uni_schedule_notes_v1'), '["old-notes"]');
      assert.equal(storage.getItem(IMPORT_RECOVERY_JOURNAL_KEY), null);
    });
  });

  it('recovers automatically from an interrupted import journal on next startup', () => {
    withMockWindowStorage((storage) => {
      storage.setItem('uni_schedule_attendance_v1', '["partial-new"]');
      storage.setItem(
        IMPORT_RECOVERY_JOURNAL_KEY,
        JSON.stringify({
          startedAt: '2026-12-05T00:00:00.000Z',
          keys: ['uni_schedule_attendance_v1', 'uni_schedule_notes_v1'],
          snapshot: {
            uni_schedule_attendance_v1: '["pre-crash-att"]',
            uni_schedule_notes_v1: null,
          },
        })
      );

      const recovery = recoverInterruptedImportIfNeeded();
      assert.equal(recovery.recovered, true);
      assert.equal(storage.getItem('uni_schedule_attendance_v1'), '["pre-crash-att"]');
      assert.equal(storage.getItem('uni_schedule_notes_v1'), null);
      assert.equal(storage.getItem(IMPORT_RECOVERY_JOURNAL_KEY), null);
    });
  });
});

describe('H01 Safe Migration — Backend Sync Safety (Isolated)', () => {
  it('empty remote state never wipes locally restored attendance records', () => {
    const localRestored = [
      {
        lessonId: 'les-1',
        date: '2026-12-01',
        status: 'present' as const,
        updatedAt: '2026-12-05T01:00:00.000Z',
      },
    ];
    const merged = mergeAttendanceWithRemote(localRestored, [], []);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].lessonId, 'les-1');
    assert.equal(merged[0].status, 'present');
  });

  it('merges academic completions safely without losing restored items on empty remote', () => {
    const merged = mergeAcademicCompletionsMap(
      { e1: { eventId: 'e1', completed: true, updatedAt: '2026-12-04T10:00:00.000Z' } },
      {}
    );
    assert.equal(merged.e1.completed, true);
  });
});

describe('H01 Safe Migration — Capability-Based Viewport Detection', () => {
  function baseSample(
    overrides: Partial<ViewportCapabilitySample> = {}
  ): ViewportCapabilitySample {
    return {
      timestampMs: 2200,
      isStandalone: true,
      isIosTouchDevice: true,
      isPortrait: true,
      screenWidth: 440,
      screenHeight: 956,
      innerWidth: 440,
      innerHeight: 956,
      visualWidth: 440,
      visualHeight: 956,
      visualScale: 1,
      visualOffsetTop: 0,
      safeAreaTop: 62,
      hasFocusedTextInput: false,
      documentVisible: true,
      ...overrides,
    };
  }

  it('classifies stable full-height iOS standalone with safeAreaTop > 0 as FULL_VIEWPORT', () => {
    const s1 = baseSample({ timestampMs: 1600 });
    const s2 = baseSample({ timestampMs: 2300 });
    assert.equal(classifyViewportCapability([s1, s2], 0).status, 'FULL_VIEWPORT');
  });

  it('classifies persistent inset deficit with safeAreaTop === 0 as RESTRICTED_VIEWPORT', () => {
    const s1 = baseSample({ timestampMs: 1600, innerHeight: 894, visualHeight: 894, safeAreaTop: 0 });
    const s2 = baseSample({ timestampMs: 2300, innerHeight: 894, visualHeight: 894, safeAreaTop: 0 });
    assert.equal(classifyViewportCapability([s1, s2], 0).status, 'RESTRICTED_VIEWPORT');
  });

  it('returns TRANSIENT_VIEWPORT during startup stabilization or active 894->956 resize', () => {
    const early = baseSample({ timestampMs: 300, innerHeight: 894, visualHeight: 894, safeAreaTop: 0 });
    assert.equal(classifyViewportCapability([early], 0).status, 'TRANSIENT_VIEWPORT');

    const changing1 = baseSample({ timestampMs: 1600, innerHeight: 894, visualHeight: 894, safeAreaTop: 62 });
    const changing2 = baseSample({ timestampMs: 2300, innerHeight: 956, visualHeight: 956, safeAreaTop: 62 });
    assert.equal(classifyViewportCapability([changing1, changing2], 0).status, 'TRANSIENT_VIEWPORT');
  });

  it('prevents false positives on keyboard, input focus, pinch-zoom, landscape, browser, desktop, and non-notched devices', () => {
    const s1 = baseSample({ timestampMs: 1600, innerHeight: 894, visualHeight: 894, safeAreaTop: 0 });

    assert.equal(
      classifyViewportCapability(
        [s1, baseSample({ timestampMs: 2300, innerHeight: 894, visualHeight: 540, safeAreaTop: 0 })],
        0
      ).status,
      'TRANSIENT_VIEWPORT'
    );

    assert.equal(
      classifyViewportCapability(
        [
          s1,
          baseSample({
            timestampMs: 2300,
            innerHeight: 894,
            visualHeight: 894,
            safeAreaTop: 0,
            hasFocusedTextInput: true,
          }),
        ],
        0
      ).status,
      'TRANSIENT_VIEWPORT'
    );

    assert.equal(
      classifyViewportCapability(
        [s1, baseSample({ timestampMs: 2300, innerHeight: 894, visualHeight: 894, safeAreaTop: 0, visualScale: 1.4 })],
        0
      ).status,
      'TRANSIENT_VIEWPORT'
    );

    assert.equal(
      classifyViewportCapability(
        [baseSample({ timestampMs: 2300, isPortrait: false, innerWidth: 956, innerHeight: 440, safeAreaTop: 0 })],
        0
      ).status,
      'UNKNOWN'
    );

    assert.equal(
      classifyViewportCapability(
        [s1, baseSample({ timestampMs: 2300, isStandalone: false, innerHeight: 894, safeAreaTop: 0 })],
        0
      ).status,
      'UNKNOWN'
    );

    assert.equal(
      classifyViewportCapability(
        [s1, baseSample({ timestampMs: 2300, isIosTouchDevice: false, innerHeight: 894, safeAreaTop: 0 })],
        0
      ).status,
      'UNKNOWN'
    );

    assert.equal(
      classifyViewportCapability(
        [
          baseSample({
            timestampMs: 1600,
            screenWidth: 375,
            screenHeight: 667,
            innerWidth: 375,
            innerHeight: 667,
            visualHeight: 667,
            safeAreaTop: 0,
          }),
          baseSample({
            timestampMs: 2300,
            screenWidth: 375,
            screenHeight: 667,
            innerWidth: 375,
            innerHeight: 667,
            visualHeight: 667,
            safeAreaTop: 0,
          }),
        ],
        0
      ).status,
      'UNKNOWN'
    );
  });
});
