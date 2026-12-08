import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import { handleLinkDevice, MAX_ACTIVE_DEVICES_PER_USER } from '../src/routes/authDevices';
import type { Env } from '../src/types';
import { RealSqliteD1 } from './helpers/realSqliteD1';

const MIGRATIONS_DIR = path.join(process.cwd(), 'workers/api/migrations');

describe('Wave 2 (V5-029 & V5-030): Real SQLite 3 Migration 0012 EXPLAIN QUERY PLAN & Device Cap', () => {
  it('uses index seeks across attendance pull, academic cron, push subscriptions, TTL pruning, and normalized group lookup', () => {
    const db = new RealSqliteD1(':memory:');
    try {
      const applied = db.applyMigrations(MIGRATIONS_DIR);
      assert.ok(applied.includes('0012_wave2_indexes_and_hygiene.sql'));

      const attPlan = db.explainQueryPlan(
        `SELECT lesson_id, lesson_date, status, updated_at, server_updated_at
         FROM attendance_records
         WHERE user_id = ? AND server_updated_at > ?
         ORDER BY server_updated_at ASC LIMIT 200`,
        ['u_1', '2026-12-01T00:00:00.000Z']
      );
      assert.ok(attPlan.some((l) => l.includes('idx_attendance_user_server_updated')), `Got: ${attPlan}`);
      assert.ok(!attPlan.some((l) => l.includes('TEMP B-TREE')), `Should not use TEMP B-TREE: ${attPlan}`);

      const acadPlan = db.explainQueryPlan(
        `SELECT id, event_type, subject, event_date
         FROM academic_events
         WHERE university_id = ? AND scope_type = 'group' AND group_id = ? AND event_date IN (?, ?)`,
        ['lnu', 'lnu:ЕкЕ-11с', '2026-12-08', '2026-12-09']
      );
      assert.ok(acadPlan.some((l) => l.includes('idx_academic_events_group_date')), `Got: ${acadPlan}`);

      const pushPlan = db.explainQueryPlan(
        `SELECT id, user_id, endpoint FROM push_subscriptions WHERE fail_count < 10 ORDER BY created_at ASC LIMIT 25`
      );
      assert.ok(pushPlan.some((l) => l.includes('idx_push_subs_active_created')), `Got: ${pushPlan}`);

      const ratePlan = db.explainQueryPlan(`DELETE FROM rate_limit_buckets WHERE reset_at < ?`, [1700000000]);
      assert.ok(ratePlan.some((l) => l.includes('idx_rate_limit_buckets_reset_at')), `Got: ${ratePlan}`);

      const logPlan = db.explainQueryPlan(`DELETE FROM notification_logs WHERE sent_at < ?`, ['2026-11-01T00:00:00.000Z']);
      assert.ok(logPlan.some((l) => l.includes('idx_notification_logs_sent_at')), `Got: ${logPlan}`);

      const groupNormPlan = db.explainQueryPlan(
        `SELECT id, group_name FROM university_groups WHERE university_id = ? AND group_name_norm = ? LIMIT 1`,
        ['lnu', 'еке-11с']
      );
      assert.ok(groupNormPlan.some((l) => l.includes('idx_university_groups_univ_norm')), `Got: ${groupNormPlan}`);
    } finally {
      db.close();
    }
  });

  it('caps active linked devices per user at 10 and rejects the 11th with 400 DEVICE_LIMIT_EXCEEDED', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const now = new Date().toISOString();
      db.sqlite.prepare(`INSERT INTO users (id, created_at, updated_at) VALUES ('u_cap', ?, ?)`).run(now, now);
      for (let i = 0; i < MAX_ACTIVE_DEVICES_PER_USER; i += 1) {
        db.sqlite
          .prepare(
            `INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at, revoked_at)
             VALUES (?, 'u_cap', ?, ?, ?, ?, NULL)`
          )
          .run(`d_${i}`, `Device ${i}`, `hash_${i}`, now, now);
      }

      const env = { DB: db.asD1(), TOKEN_PEPPER: 'test-pepper-1234567890' } as unknown as Env;
      const res11 = await handleLinkDevice(
        new Request('https://api.test/api/devices/link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceName: 'Device 11' }),
        }),
        { userId: 'u_cap', deviceId: 'd_0' },
        env,
        {}
      );
      assert.equal(res11.status, 400);
      const body = (await res11.json()) as { error?: { code?: string } };
      assert.equal(body.error?.code, 'DEVICE_LIMIT_EXCEEDED');
    } finally {
      db.close();
    }
  });
});
