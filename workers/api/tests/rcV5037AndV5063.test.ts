import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import { handleClearSyncedAccountData } from '../src/routes/accountData';
import { handleSyncAttendance } from '../src/routes/attendance';
import { handleLinkDevice, MAX_ACTIVE_DEVICES_PER_USER } from '../src/routes/authDevices';
import type { AuthContext, Env } from '../src/types';
import { RealSqliteD1 } from './helpers/realSqliteD1';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'workers/api/migrations');

describe('v5.0.0-rc.1 — V5-037 Account-Wide Synced Data Delete & V5-063 Device Replacement', () => {
  it('V5-037: rejects missing confirmation phrase, isolates users (no IDOR), and prevents stale-sync resurrection', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const t0 = '2026-12-10T10:00:00.000Z';
      db.sqlite.exec(`
        INSERT INTO users (id, created_at, updated_at) VALUES ('u1', '${t0}', '${t0}'), ('u2', '${t0}', '${t0}');
        INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at)
        VALUES ('d1', 'u1', 'iPhone', 'h1', '${t0}', '${t0}'), ('d2', 'u2', 'Mac', 'h2', '${t0}', '${t0}');
        INSERT INTO attendance_records (user_id, lesson_date, lesson_id, status, updated_at, server_updated_at, server_version)
        VALUES
          ('u1', '2026-12-10', 'lesson-1', 'present', '${t0}', '${t0}', 1),
          ('u2', '2026-12-10', 'lesson-1', 'absent', '${t0}', '${t0}', 1);
        INSERT INTO academic_event_completions (user_id, event_id, completed, note, updated_at)
        VALUES
          ('u1', 'ev-1', 1, 'Prepared', '${t0}'),
          ('u2', 'ev-1', 1, 'Other user', '${t0}');
      `);

      const env: Env = { DB: db.asD1() };
      const authU1: AuthContext = { userId: 'u1', deviceId: 'd1' };

      // 1. Missing or wrong confirmation phrase -> 400
      const badConfirm = await handleClearSyncedAccountData(
        new Request('https://api.example/api/account/clear-synced-data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ confirm: 'WRONG' }),
        }),
        authU1,
        env,
        {}
      );
      assert.equal(badConfirm.status, 400);

      // 2. Valid confirmation phrase -> 200 and monotonic tombstones created ONLY for u1
      const okRes = await handleClearSyncedAccountData(
        new Request('https://api.example/api/account/clear-synced-data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ confirm: 'DELETE_SYNCED_DATA' }),
        }),
        authU1,
        env,
        {}
      );
      assert.equal(okRes.status, 200);
      const body = (await okRes.json()) as {
        cleared: boolean;
        attendanceTombstoned: number;
        completionsTombstoned: number;
      };
      assert.equal(body.cleared, true);
      assert.equal(body.attendanceTombstoned, 1);
      assert.equal(body.completionsTombstoned, 1);

      // 3. User u1 records are tombstoned; user u2 records are completely untouched
      const u1Att = db.sqlite
        .prepare(`SELECT status, server_version FROM attendance_records WHERE user_id = 'u1' AND lesson_id = 'lesson-1'`)
        .get() as { status: string; server_version: number };
      const u2Att = db.sqlite
        .prepare(`SELECT status, server_version FROM attendance_records WHERE user_id = 'u2' AND lesson_id = 'lesson-1'`)
        .get() as { status: string; server_version: number };
      assert.equal(u1Att.status, 'unmarked');
      assert.equal(u1Att.server_version, 2);
      assert.equal(u2Att.status, 'absent');
      assert.equal(u2Att.server_version, 1);

      const u1Comp = db.sqlite
        .prepare(`SELECT completed, note FROM academic_event_completions WHERE user_id = 'u1' AND event_id = 'ev-1'`)
        .get() as { completed: number; note: string | null };
      const u2Comp = db.sqlite
        .prepare(`SELECT completed, note FROM academic_event_completions WHERE user_id = 'u2' AND event_id = 'ev-1'`)
        .get() as { completed: number; note: string | null };
      assert.equal(u1Comp.completed, 0);
      assert.equal(u1Comp.note, null);
      assert.equal(u2Comp.completed, 1);
      assert.equal(u2Comp.note, 'Other user');

      // 4. Stale offline device pushing an older 'present' mutation MUST NOT resurrect deleted data
      const staleSyncRes = await handleSyncAttendance(
        new Request('https://api.example/api/attendance/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mutations: [
              {
                lessonId: 'lesson-1',
                lessonDate: '2026-12-10',
                status: 'present',
                updatedAt: '2026-12-10T10:05:00.000Z',
              },
            ],
          }),
        }),
        authU1,
        env,
        {}
      );
      assert.equal(staleSyncRes.status, 200);

      const afterStaleAtt = db.sqlite
        .prepare(`SELECT status, server_version FROM attendance_records WHERE user_id = 'u1' AND lesson_id = 'lesson-1'`)
        .get() as { status: string; server_version: number };
      assert.equal(
        afterStaleAtt.status,
        'unmarked',
        'Stale offline mutation must not resurrect account-cleared tombstone'
      );
    } finally {
      db.close();
    }
  });

  it('V5-063: enforces 10-device cap, rejects replacing current device, and atomically replaces an older device', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const now = '2026-12-15T01:00:00.000Z';
      db.sqlite.exec(`INSERT INTO users (id, created_at, updated_at) VALUES ('u1', '${now}', '${now}');`);
      for (let i = 1; i <= MAX_ACTIVE_DEVICES_PER_USER; i += 1) {
        db.sqlite.exec(`
          INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at)
          VALUES ('dev-${i}', 'u1', 'Device ${i}', 'hash-${i}', '${now}', '${now}');
        `);
      }

      const env: Env = { DB: db.asD1() };
      const auth: AuthContext = { userId: 'u1', deviceId: 'dev-1' };

      // 1. Linking without replaceDeviceId at cap 10 -> 400 DEVICE_LIMIT_EXCEEDED
      const capped = await handleLinkDevice(
        new Request('https://api.example/api/devices/link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceName: 'New iPhone' }),
        }),
        auth,
        env,
        {}
      );
      assert.equal(capped.status, 400);
      const cappedBody = (await capped.json()) as { error?: { code?: string } };
      assert.equal(cappedBody.error?.code, 'DEVICE_LIMIT_EXCEEDED');

      // 2. Trying to replace current device -> 400 CANNOT_REPLACE_CURRENT_DEVICE
      const selfReplace = await handleLinkDevice(
        new Request('https://api.example/api/devices/link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceName: 'New iPhone', replaceDeviceId: 'dev-1' }),
        }),
        auth,
        env,
        {}
      );
      assert.equal(selfReplace.status, 400);

      // 3. Replacing an older device (dev-10) -> 201, dev-10 revoked, total active remains 10
      const replaced = await handleLinkDevice(
        new Request('https://api.example/api/devices/link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceName: 'New iPhone', replaceDeviceId: 'dev-10' }),
        }),
        auth,
        env,
        {}
      );
      assert.equal(replaced.status, 201);
      const replacedBody = (await replaced.json()) as { deviceId: string; replacedDeviceId: string };
      assert.equal(replacedBody.replacedDeviceId, 'dev-10');
      assert.ok(replacedBody.deviceId);

      const activeCount = db.sqlite
        .prepare(`SELECT COUNT(*) AS cnt FROM user_devices WHERE user_id = 'u1' AND revoked_at IS NULL`)
        .get() as { cnt: number };
      assert.equal(activeCount.cnt, MAX_ACTIVE_DEVICES_PER_USER);

      const dev10 = db.sqlite
        .prepare(`SELECT revoked_at FROM user_devices WHERE id = 'dev-10'`)
        .get() as { revoked_at: string | null };
      assert.ok(dev10.revoked_at, 'Replaced device must be revoked');

      // 4. Regression (RC Reviewer Finding #1): invalid replaceDeviceId when active < 10 must NOT leak a ghost device
      db.sqlite.exec(`UPDATE user_devices SET revoked_at = '${now}' WHERE id = 'dev-9';`);
      const beforeGhost = db.sqlite
        .prepare(`SELECT COUNT(*) AS cnt FROM user_devices WHERE user_id = 'u1' AND revoked_at IS NULL`)
        .get() as { cnt: number };
      assert.equal(beforeGhost.cnt, MAX_ACTIVE_DEVICES_PER_USER - 1);

      const badReplace = await handleLinkDevice(
        new Request('https://api.example/api/devices/link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceName: 'Ghost Device', replaceDeviceId: 'nonexistent-dev' }),
        }),
        auth,
        env,
        {}
      );
      assert.equal(badReplace.status, 404);

      const afterGhost = db.sqlite
        .prepare(`SELECT COUNT(*) AS cnt FROM user_devices WHERE user_id = 'u1' AND revoked_at IS NULL`)
        .get() as { cnt: number };
      assert.equal(
        afterGhost.cnt,
        beforeGhost.cnt,
        'Invalid replaceDeviceId when active < 10 must not insert an orphaned active device'
      );
    } finally {
      db.close();
    }
  });
});
