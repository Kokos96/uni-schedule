import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateAcademicChangeNotificationsForUser,
  evaluateAcademicRemindersForUser,
  type ActiveSubscriptionRow,
  type ScheduledAcademicEventRow,
} from '../src/push/scheduler';
import {
  buildAcademicEventChangeDiff,
  checkAcademicSourcesFreshness,
  handleGetAcademicCalendar,
  handleUpsertAcademicCompletions,
} from '../src/routes/academic';
import type { Env } from '../src/types';

function makeSubRow(overrides: Partial<ActiveSubscriptionRow> = {}): ActiveSubscriptionRow {
  return {
    sub_id: 'sub_1',
    user_id: 'user_1',
    device_id: 'dev_1',
    endpoint: 'https://push.example.com/1',
    p256dh: 'k1',
    auth: 'a1',
    university_id: 'lnu',
    group_id: 'ФЕП-33с',
    subgroup: 1,
    timezone: 'Europe/Kyiv',
    morning_enabled: 1,
    morning_time: '08:00',
    before_lesson_enabled: 1,
    before_lesson_minutes: 10,
    before_end_enabled: 0,
    before_end_minutes: 10,
    evening_enabled: 1,
    evening_time: '20:00',
    friday_enabled: 1,
    friday_time: '18:00',
    exam_24h_enabled: 1,
    exam_1h_enabled: 1,
    credit_eve_enabled: 1,
    consultation_enabled: 1,
    ...overrides,
  };
}

describe('v4.3.3 Academic Reminders & Backend Routes', () => {
  const sampleEvents: ScheduledAcademicEventRow[] = [
    {
      id: 'ev_exam_timed',
      event_type: 'exam',
      subject: 'Цифрова обробка інформації',
      event_date: '2026-12-19',
      start_time: '09:00',
      teacher: 'проф. Половинко І.І.',
      classroom: 'ауд. 128/Т',
      confirmation_status: 'confirmed',
    },
    {
      id: 'ev_exam_tbd',
      event_type: 'exam',
      subject: 'Іспит без точного часу',
      event_date: '2026-12-19',
      start_time: null,
      teacher: null,
      classroom: null,
      confirmation_status: 'confirmed',
    },
    {
      id: 'ev_credit_1',
      event_type: 'credit',
      subject: 'М’які обчислення',
      event_date: '2026-12-15',
      start_time: null,
      teacher: 'проф. Оленич І.Б.',
      classroom: null,
      confirmation_status: 'confirmed',
    },
  ];

  it('triggers exam_1h ONLY when start_time is explicitly known (never for TBD exams)', () => {
    const row = makeSubRow();
    // 08:00 on 2026-12-19 -> 1h before 09:00 exam
    const cands = evaluateAcademicRemindersForUser(
      row,
      { isoDate: '2026-12-19', weekday: 6, minutesOfDay: 8 * 60 },
      sampleEvents
    );
    assert.equal(cands.length, 1);
    assert.equal(cands[0]!.type, 'exam_1h');
    assert.equal(cands[0]!.eventId, 'ev_exam_timed');
    assert.ok(cands[0]!.payload.title.includes('09:00'));
  });

  it('triggers exam_24h on the previous day and respects explicit user opt-out', () => {
    const enabledCands = evaluateAcademicRemindersForUser(
      makeSubRow({ exam_24h_enabled: 1 }),
      { isoDate: '2026-12-18', weekday: 5, minutesOfDay: 9 * 60 },
      sampleEvents
    );
    assert.equal(enabledCands.length, 2); // both timed (09:00) and TBD (fallback 09:00)
    assert.ok(enabledCands.every((c) => c.type === 'exam_24h'));

    const optedOutCands = evaluateAcademicRemindersForUser(
      makeSubRow({ exam_24h_enabled: 0 }),
      { isoDate: '2026-12-18', weekday: 5, minutesOfDay: 9 * 60 },
      sampleEvents
    );
    assert.equal(optedOutCands.length, 0);
  });

  it('triggers credit_eve at 18:00 the day before a credit and respects opt-out', () => {
    const cands = evaluateAcademicRemindersForUser(
      makeSubRow({ credit_eve_enabled: 1 }),
      { isoDate: '2026-12-14', weekday: 1, minutesOfDay: 18 * 60 },
      sampleEvents
    );
    assert.equal(cands.length, 1);
    assert.equal(cands[0]!.type, 'credit_eve');
    assert.equal(cands[0]!.eventId, 'ev_credit_1');

    const optedOut = evaluateAcademicRemindersForUser(
      makeSubRow({ credit_eve_enabled: 0 }),
      { isoDate: '2026-12-14', weekday: 1, minutesOfDay: 18 * 60 },
      sampleEvents
    );
    assert.equal(optedOut.length, 0);
  });

  it('validates /api/academic/calendar date parameters and returns profile-scoped payload', async () => {
    const capturedQueries: string[] = [];
    const mockDb = {
      prepare(sql: string) {
        capturedQueries.push(sql);
        return {
          bind(..._args: unknown[]) {
            return {
              all: async () => ({ results: [] }),
              first: async () => null,
              run: async () => ({ meta: { changes: 0 } }),
            };
          },
        };
      },
      batch: async () => [],
    } as unknown as D1Database;

    const env = { DB: mockDb } as Env;
    const badRes = await handleGetAcademicCalendar(
      new URL('https://api.test/api/academic/calendar?from=bad-date'),
      env,
      {}
    );
    assert.equal(badRes.status, 400);

    const okRes = await handleGetAcademicCalendar(
      new URL('https://api.test/api/academic/calendar?universityId=lnu&facultyId=1005&group=%D0%A4%D0%95%D0%9F-33%D1%81'),
      env,
      {}
    );
    assert.equal(okRes.status, 200);
    const body = (await okRes.json()) as { groupId: string; facultyId: string; events: unknown[] };
    assert.equal(body.groupId, 'lnu:ФЕП-33с');
    assert.equal(body.facultyId, '1005');
    assert.ok(capturedQueries.some((q) => q.includes("scope_type = 'group' AND group_id = ?")));
  });

  it('validates /api/academic/completions payloads without touching attendance_records', async () => {
    const touchedSql: string[] = [];
    const mockDb = {
      prepare(sql: string) {
        touchedSql.push(sql);
        return {
          bind(..._args: unknown[]) {
            return { sql };
          },
        };
      },
      batch: async () => [],
    } as unknown as D1Database;

    const req = new Request('https://api.test/api/academic/completions', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        completions: [{ eventId: 'acad_exam_1', completed: true }],
      }),
    });
    const res = await handleUpsertAcademicCompletions(
      req,
      { userId: 'u1', deviceId: 'd1' },
      { DB: mockDb } as Env,
      {}
    );
    assert.equal(res.status, 200);
    assert.ok(touchedSql.every((s) => !s.includes('attendance_records')));
    assert.ok(touchedSql.some((s) => s.includes('academic_event_completions')));
  });

  it('flags change_detected on conditional HEAD change without auto-publishing', async () => {
    const updateBinds: unknown[][] = [];
    const mockDb = {
      prepare(sql: string) {
        return {
          bind(...args: unknown[]) {
            if (sql.includes('UPDATE academic_sources')) updateBinds.push(args);
            return {
              all: async () => ({
                results: [
                  {
                    id: 'src_lnu_1005',
                    university_id: 'lnu',
                    faculty_id: '1005',
                    faculty_name: 'ФЕКТ',
                    source_url: 'https://electronics.lnu.edu.ua/students/rozklad-format-pdf/',
                    coverage_status: 'VERIFIED',
                    etag: '"old-etag"',
                    last_modified: null,
                    content_hash: null,
                    discovered_files_count: 6,
                    covered_groups_count: 53,
                    events_count: 315,
                    change_detected: 0,
                    last_checked_at: '2026-11-28T00:00:00.000Z',
                    note: null,
                  },
                ],
              }),
              run: async () => ({ meta: { changes: 1 } }),
            };
          },
        };
      },
    } as unknown as D1Database;

    const fakeFetch = (async () =>
      new Response(null, {
        status: 200,
        headers: { etag: '"new-etag"' },
      })) as unknown as typeof fetch;

    const result = await checkAcademicSourcesFreshness(
      { DB: mockDb } as Env,
      new Date('2026-11-29T15:00:00.000Z'),
      fakeFetch
    );
    assert.equal(result.checked, 1);
    assert.equal(result.changesDetected, 1);
    assert.equal(updateBinds[0]?.[2], 1); // change_detected = 1
  });

  it('generates academic_change notifications for rescheduled, cancelled, and updated events with consent & dedup', () => {
    const baseEvent = {
      id: 'acad_exam_1',
      eventType: 'exam',
      subject: 'Цифрова обробка інформації',
      date: '2026-12-19',
      startTime: '09:00',
      classroom: 'ауд. 128/Т',
      confirmationStatus: 'confirmed',
    };

    const rescheduled = buildAcademicEventChangeDiff(baseEvent, {
      ...baseEvent,
      date: '2026-12-21',
      startTime: '11:00',
    });
    assert.equal(rescheduled.changed, true);
    if (rescheduled.changed) assert.equal(rescheduled.changeKind, 'rescheduled');

    const cancelled = buildAcademicEventChangeDiff(baseEvent, {
      ...baseEvent,
      confirmationStatus: 'cancelled',
    });
    assert.equal(cancelled.changed, true);
    if (cancelled.changed) assert.equal(cancelled.changeKind, 'cancelled');

    const unchanged = buildAcademicEventChangeDiff(baseEvent, { ...baseEvent });
    assert.equal(unchanged.changed, false);

    // Enabled user receives both rescheduled & cancelled with unique per-revision dedup keys
    const enabledRow = makeSubRow({ academic_change_enabled: 1 });
    const cands = evaluateAcademicChangeNotificationsForUser(enabledRow, [
      {
        eventId: 'acad_exam_1',
        eventType: 'exam',
        subject: 'Цифрова обробка інформації',
        changeKind: 'rescheduled',
        changeRevision: 'rev2',
        eventDate: '2026-12-21',
        previousDate: '2026-12-19',
        startTime: '11:00',
        classroom: 'ауд. 128/Т',
      },
      {
        eventId: 'acad_exam_2',
        eventType: 'exam',
        subject: 'Методи та технології обчислень',
        changeKind: 'cancelled',
        changeRevision: 'rev3',
        eventDate: '2026-12-23',
      },
    ]);
    assert.equal(cands.length, 2);
    assert.ok(cands[0]!.payload.title.includes('Перенесено'));
    assert.ok(cands[0]!.dedupKey.includes('rev2'));
    assert.ok(cands[1]!.payload.title.includes('Скасовано'));
    assert.ok(cands[1]!.dedupKey.includes('rev3'));

    // Explicit opt-out suppresses all academic_change notifications
    const optedOutRow = makeSubRow({ academic_change_enabled: 0 });
    assert.equal(
      evaluateAcademicChangeNotificationsForUser(optedOutRow, [
        {
          eventId: 'acad_exam_1',
          eventType: 'exam',
          subject: 'Цифрова обробка інформації',
          changeKind: 'cancelled',
          changeRevision: 'rev4',
          eventDate: '2026-12-19',
        },
      ]).length,
      0
    );
  });
});
