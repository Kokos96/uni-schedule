import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runNotificationCron } from '../src/push/scheduler';
import type { Env } from '../src/types';

function makeMockFridayDb(subscriberCount: number) {
  let weekQueryCalls = 0;
  let dayQueryCalls = 0;

  const subs = Array.from({ length: subscriberCount }, (_, idx) => ({
    sub_id: `sub-${idx}`,
    user_id: `u-${idx}`,
    device_id: `d-${idx}`,
    endpoint: `https://fcm.googleapis.com/fcm/send/sub-${idx}`,
    p256dh: 'dummy',
    auth: 'dummy',
    university_id: 'lnu',
    group_id: idx % 2 === 0 ? 'ФЕП-33с' : 'ІНА-35с',
    subgroup: (idx % 2) + 1,
    timezone: 'Europe/Kyiv',
    morning_enabled: 0,
    morning_time: '08:00',
    before_lesson_enabled: 0,
    before_lesson_minutes: 10,
    before_end_enabled: 0,
    before_end_minutes: 10,
    evening_enabled: 0,
    evening_time: '20:00',
    friday_enabled: 1,
    friday_time: '18:00',
    department: 'sp',
    elective_course: 'freelance',
    selected_electives: null,
    selected_track: null,
    selected_parallel_groups: null,
    revision: 1,
    schedule_source_type: 'dated',
    covered_from: '2026-11-23',
    covered_to: '2026-11-29',
  }));

  const db = {
    prepare(sql: string) {
      return {
        bind() { return this; },
        async all() {
          if (sql.includes('FROM push_subscriptions ps')) {
            return { results: subs };
          }
          if (sql.includes('FROM schedule_entries') && sql.includes('lesson_date BETWEEN')) {
            weekQueryCalls += 1;
            return {
              results: [
                {
                  lesson_id: 'l-mon',
                  lesson_date: '2026-11-23',
                  day_of_week: 1,
                  subgroup: null,
                  subject: 'Математика',
                  status: 'active',
                },
              ],
            };
          }
          if (sql.includes('FROM schedule_entries')) {
            dayQueryCalls += 1;
            return { results: [] };
          }
          if (sql.includes('FROM attendance_records')) {
            return { results: [] };
          }
          return { results: [] };
        },
        async first() {
          return { source_mode: 'live', revision: 1 };
        },
        async run() {
          return { meta: { changes: 0 } };
        },
      };
    },
    async batch() { return []; },
  };

  return {
    db: db as unknown as D1Database,
    getCounts: () => ({ weekQueryCalls, dayQueryCalls }),
  };
}

describe('O1 (v4.3.2): Friday scheduler weekRes eligibility & per-group caching', () => {
  it('executes 0 Friday weekRes SQL queries outside the friday_time window', async () => {
    const mock = makeMockFridayDb(10);
    const env = {
      DB: mock.db,
      VAPID_PUBLIC_KEY: 'pub',
      VAPID_PRIVATE_KEY: 'priv',
    } as unknown as Env;

    // Friday 2026-11-27 10:00 Europe/Kyiv (08:00 UTC) — OUTSIDE 18:00 friday_time window
    await runNotificationCron(env, new Date('2026-11-27T08:00:00.000Z'));
    assert.equal(mock.getCounts().weekQueryCalls, 0, 'Must run 0 weekRes queries outside Friday window');
    assert.equal(mock.getCounts().dayQueryCalls, 1, 'Day schedule batched across both groups (1 query for 10 subs across 2 groups, OMEGA-002)');
  });

  it('caches Friday weekRes SQL once per unique group inside the friday_time window (2 queries for 10 subs across 2 groups)', async () => {
    const mock = makeMockFridayDb(10);
    const env = {
      DB: mock.db,
      VAPID_PUBLIC_KEY: 'pub',
      VAPID_PRIVATE_KEY: 'priv',
    } as unknown as Env;

    // Friday 2026-11-27 18:01 Europe/Kyiv (16:01 UTC) — INSIDE 18:00..18:05 friday_time window
    await runNotificationCron(env, new Date('2026-11-27T16:01:00.000Z'));
    assert.equal(mock.getCounts().weekQueryCalls, 2, 'Week schedule cached once per unique group (2 vs 10 uncached)');
  });
});
