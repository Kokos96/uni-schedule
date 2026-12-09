import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildReplacedSettings, DEFAULT_SETTINGS } from '../../src/hooks/useSettings';
import { resolveAttendanceMerge } from '../../src/utils/backupMerge';
import type { AttendanceRecord } from '../../src/types';

test('W5B1-B (V5-048): buildReplacedSettings produces clean Replace state with ZERO leak of previous optional fields', () => {
  // Incoming backup has NO universityProfile, NO selectedElectives, NO selectedTrack, NO selectedParallelGroups
  const replaced = buildReplacedSettings({
    scheduleSourceMode: 'builtin',
    subgroup: 2,
    theme: 'light',
    showWeekends: true,
  });

  assert.equal(replaced.scheduleSourceMode, 'builtin');
  assert.equal(replaced.subgroup, 2);
  assert.equal(replaced.theme, 'light');
  assert.equal(replaced.showWeekends, true);
  assert.equal(replaced.universityProfile, undefined);
  assert.equal(replaced.selectedElectives, undefined);
  assert.equal(replaced.selectedTrack, undefined);
  assert.equal(replaced.selectedParallelGroups, undefined);
  assert.deepEqual(replaced.seasonal, DEFAULT_SETTINGS.seasonal);

  // Incoming live backup WITH profile but WITHOUT old electives/track/parallelGroups
  const replacedLive = buildReplacedSettings({
    scheduleSourceMode: 'live',
    universityProfile: {
      universityId: 'lnu',
      facultyId: 'fekt',
      groupId: 'lnu-fep-31s',
      groupName: 'ФЕП-31с',
    },
    subgroup: 1,
  });
  assert.equal(replacedLive.scheduleSourceMode, 'live');
  assert.equal(replacedLive.universityProfile?.groupName, 'ФЕП-31с');
  assert.equal(replacedLive.selectedElectives, undefined);
  assert.equal(replacedLive.selectedTrack, undefined);
  assert.equal(replacedLive.selectedParallelGroups, undefined);

  // Verify App.tsx actually calls replaceSettings() in replace mode and updateSettings() in merge mode
  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.match(appSrc, /if \(mode === 'replace'\) replaceSettings\(nextSettingsPayload\)/);
  assert.match(appSrc, /else updateSettings\(nextSettingsPayload\)/);
});

test('W5B1-C (V5-044): resolveAttendanceMerge enforces full 8-case conflict precedence BEFORE stamping nowIso', () => {
  const nowIso = '2026-12-09T18:00:00.000Z';

  const prev: AttendanceRecord[] = [
    // Case 1: Dated local vs undated legacy v1 incoming -> dated local MUST win
    { lessonId: 'c1', date: '2026-11-01', status: 'present', updatedAt: '2026-11-01T10:00:00.000Z' },
    // Case 2: Undated local vs dated incoming -> dated incoming MUST win
    { lessonId: 'c2', date: '2026-11-02', status: 'absent' },
    // Case 3: Newer local vs older incoming -> newer local MUST win
    { lessonId: 'c3', date: '2026-11-03', status: 'present', updatedAt: '2026-11-03T12:00:00.000Z' },
    // Case 4: Older local vs newer incoming -> newer incoming MUST win
    { lessonId: 'c4', date: '2026-11-04', status: 'absent', updatedAt: '2026-11-04T08:00:00.000Z' },
    // Case 5: Equal timestamps (same status) -> no spurious sync mutation
    { lessonId: 'c5', date: '2026-11-05', status: 'present', updatedAt: '2026-11-05T09:00:00.000Z' },
    // Case 6: Both undated -> incoming wins and gets stamped nowIso AFTER winning
    { lessonId: 'c6', date: '2026-11-06', status: 'absent' },
    // Case 7: Dated local vs invalid timestamp incoming -> dated local MUST win
    { lessonId: 'c7', date: '2026-11-07', status: 'excused', updatedAt: '2026-11-07T09:00:00.000Z' },
  ];

  const incoming: AttendanceRecord[] = [
    { lessonId: 'c1', date: '2026-11-01', status: 'absent' }, // undated legacy v1!
    { lessonId: 'c2', date: '2026-11-02', status: 'present', updatedAt: '2026-11-02T11:00:00.000Z' },
    { lessonId: 'c3', date: '2026-11-03', status: 'absent', updatedAt: '2026-11-03T07:00:00.000Z' },
    { lessonId: 'c4', date: '2026-11-04', status: 'excused', updatedAt: '2026-11-04T15:00:00.000Z' },
    { lessonId: 'c5', date: '2026-11-05', status: 'present', updatedAt: '2026-11-05T09:00:00.000Z' },
    { lessonId: 'c6', date: '2026-11-06', status: 'present' },
    { lessonId: 'c7', date: '2026-11-07', status: 'absent', updatedAt: 'not-a-valid-date' },
    // Case 8a: Undated incoming against a newer pending delete tombstone -> MUST NOT resurrect
    { lessonId: 'c8_tombstoned', date: '2026-11-08', status: 'present' },
    // Case 8b: Newer dated incoming against an older delete tombstone -> MAY restore
    { lessonId: 'c8_restored', date: '2026-11-09', status: 'present', updatedAt: '2026-11-10T10:00:00.000Z' },
    // Brand-new undated v1 record (no local conflict) -> inserted with updatedAt = nowIso
    { lessonId: 'c9_new_v1', date: '2026-11-11', status: 'present' },
  ];

  const tombstones = new Map<string, string>([
    ['c8_tombstoned::2026-11-08', '2026-11-08T12:00:00.000Z'],
    ['c8_restored::2026-11-09', '2026-11-09T12:00:00.000Z'],
  ]);

  const { merged, changedWinners } = resolveAttendanceMerge(prev, incoming, nowIso, tombstones);
  const byId = new Map(merged.map((r) => [r.lessonId, r]));
  const changedIds = new Set(changedWinners.map((r) => r.lessonId));

  // Case 1: dated local won over undated v1; original timestamp untouched; NOT re-enqueued
  assert.equal(byId.get('c1')?.status, 'present');
  assert.equal(byId.get('c1')?.updatedAt, '2026-11-01T10:00:00.000Z');
  assert.equal(changedIds.has('c1'), false);

  // Case 2: dated incoming won
  assert.equal(byId.get('c2')?.status, 'present');
  assert.equal(byId.get('c2')?.updatedAt, '2026-11-02T11:00:00.000Z');
  assert.equal(changedIds.has('c2'), true);

  // Case 3: newer local won
  assert.equal(byId.get('c3')?.status, 'present');
  assert.equal(changedIds.has('c3'), false);

  // Case 4: newer incoming won
  assert.equal(byId.get('c4')?.status, 'excused');
  assert.equal(byId.get('c4')?.updatedAt, '2026-11-04T15:00:00.000Z');
  assert.equal(changedIds.has('c4'), true);

  // Case 5: equal timestamp same status -> unchanged
  assert.equal(byId.get('c5')?.status, 'present');
  assert.equal(changedIds.has('c5'), false);

  // Case 6: both undated -> incoming won and received nowIso AFTER winning
  assert.equal(byId.get('c6')?.status, 'present');
  assert.equal(byId.get('c6')?.updatedAt, nowIso);
  assert.equal(changedIds.has('c6'), true);

  // Case 7: invalid timestamp incoming rejected against dated local
  assert.equal(byId.get('c7')?.status, 'excused');
  assert.equal(changedIds.has('c7'), false);

  // Case 8: tombstone respected
  assert.equal(byId.has('c8_tombstoned'), false);
  assert.equal(byId.get('c8_restored')?.status, 'present');
  assert.equal(changedIds.has('c8_restored'), true);

  // Case 9: brand-new undated v1 record receives nowIso
  assert.equal(byId.get('c9_new_v1')?.status, 'present');
  assert.equal(byId.get('c9_new_v1')?.updatedAt, nowIso);
  assert.equal(changedIds.has('c9_new_v1'), true);
});
