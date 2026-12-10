import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareBackupWritePlan } from '../../src/utils/backupWritePlan';
import { DEFAULT_SETTINGS } from '../../src/hooks/useSettings';
import type { UniScheduleBackupData } from '../../src/types/backup';

const backup = (): UniScheduleBackupData => ({ settings: { ...DEFAULT_SETTINGS }, attendance: [], notes: [], deadlines: [] });
const snapshot = () => ({ records: [], settings: { ...DEFAULT_SETTINGS, selectedTrack: 'legacy' }, notes: [], deadlines: [], completions: {}, seenReleases: ['old'] });

test('backup write plan Replace removes old optional settings and never mutates snapshots', () => {
  const state = snapshot();
  const data = backup();
  const before = JSON.stringify({state,data});
  const plan = prepareBackupWritePlan('replace', data, undefined, state, DEFAULT_SETTINGS);
  assert.equal(plan.nextSettingsPayload.selectedTrack, undefined);
  assert.equal(JSON.parse(plan.writes.uni_schedule_settings_v2).selectedTrack, undefined);
  assert.equal(JSON.stringify({state,data}), before);
  assert.equal(plan.shouldUpdateSettings, true);
});

test('attendance-only backup plan cannot overwrite unrelated sections', () => {
  const plan = prepareBackupWritePlan('replace', backup(), {isPartialAttendanceOnly:true}, snapshot(), DEFAULT_SETTINGS);
  assert.deepEqual(Object.keys(plan.writes), ['uni_schedule_attendance_v1']);
  assert.equal(plan.shouldUpdateSettings, false);
  assert.equal(plan.shouldUpdateAcademic, false);
  assert.equal(plan.restoredPushPrefs, false);
});

test('backup seen-release merge is idempotent while Replace uses only imported ids', () => {
  const data = {...backup(), seenReleases:['old','new']};
  const merged = prepareBackupWritePlan('merge', data, undefined, snapshot(), DEFAULT_SETTINGS);
  assert.deepEqual(JSON.parse(merged.writes.uni_schedule_seen_releases_v1), ['old','new']);
  const repeated = prepareBackupWritePlan('merge', data, undefined, {...snapshot(),seenReleases:['old','new']}, DEFAULT_SETTINGS);
  assert.deepEqual(repeated.writes, merged.writes);
  const replaced = prepareBackupWritePlan('replace', {...data,seenReleases:['new']}, undefined, snapshot(), DEFAULT_SETTINGS);
  assert.deepEqual(JSON.parse(replaced.writes.uni_schedule_seen_releases_v1), ['new']);
});

test('absent backup sections preserve existing settings and never create unrelated writes', () => {
  const presentSections = {attendance:true,settings:false,seasonal:false,notes:false,deadlines:false,academicCompletions:false,statsOnlyMyLessons:false,notificationPreferences:false,seenReleases:false};
  const plan = prepareBackupWritePlan('replace', {...backup(),seenReleases:['new']}, {presentSections}, snapshot(), DEFAULT_SETTINGS);
  assert.deepEqual(Object.keys(plan.writes), ['uni_schedule_attendance_v1']);
  assert.equal(plan.nextSettingsPayload.selectedTrack, 'legacy');
  assert.equal(plan.shouldUpdateSettings, false);
});
