import { runNotificationCron } from '../src/push/scheduler';
import type { Env } from '../src/types';
import { RealSqliteD1 } from './helpers/realSqliteD1';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clearVapidCaches, createVapidJwt, sendWebPushWithRetry } from '../src/push/webPush';

async function credentials() {
  const pair = (await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']
  )) as CryptoKeyPair;
  const privateJwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return {
    privateKey: privateJwk.d!,
    publicKey: Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url'),
    subject: 'mailto:sender@example.invalid',
  };
}

test('parallel sends share the same JWT for one audience and expiry only', async () => {
  clearVapidCaches();
  const vapid = await credentials();
  const urls = Array.from({length: 10}, (_, i) => 'https://fcm.googleapis.com/send/' + i);
  const tokens = await Promise.all(urls.map(url => createVapidJwt(url, vapid, 1000)));
  assert.equal(new Set(tokens).size, 1);
  const [renewal, apple] = await Promise.all([
    createVapidJwt(urls[0]!, vapid, 1000 + 43200 - 300),
    createVapidJwt('https://web.push.apple.com/a', vapid, 1000),
  ]);
  assert.equal(new Set([tokens[0], renewal, apple]).size, 3);
});

test('Web Push retries reserve each request and use fresh ciphertext even with a shared JWT', async () => {
  const vapid = await credentials();
  const sub = {
    endpoint: 'https://fcm.googleapis.com/send/synthetic',
    p256dh: vapid.publicKey,
    auth: Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url'),
  };
  const original = globalThis.fetch;
  const bodies: string[] = [];
  let reservations = 0;
  try {
    globalThis.fetch = (async (_: unknown, init?: RequestInit) => {
      bodies.push(Buffer.from(init!.body as Uint8Array).toString('base64'));
      return new Response(null, { status: bodies.length === 1 ? 503 : 201 });
    }) as typeof fetch;
    const result = await sendWebPushWithRetry(sub, {title: 'test', body: 'test'}, vapid, 2, {
      tryReserveSubrequest: () => ++reservations <= 2,
    });
    assert.equal(result.ok, true);
    assert.equal(reservations, 2);
    assert.equal(new Set(bodies).size, 2);
  } finally {
    globalThis.fetch = original;
  }
});

test('default Cron budget updates only delivered subscriptions and drains the rest next tick', async () => {
  const db = new RealSqliteD1();
  const original = globalThis.fetch;
  try {
    db.applyMigrations('workers/api/migrations');
    const vapid = await credentials();
    const client = await credentials();
    const now = '2026-12-15T10:00:00.000Z';
    const auth = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url');
    for (let i = 0; i < 30; ++i) {
      const id = String(i);
      db.sqlite.prepare('INSERT INTO users(id,created_at,updated_at) VALUES(?,?,?)').run(id,now,now);
      db.sqlite.prepare(`INSERT INTO user_devices(id,user_id,device_name,token_hash,created_at,last_seen_at)
        VALUES(?,?,'device',?,?,?)`).run(id,id,id,now,now);
      db.sqlite.prepare(`INSERT INTO notification_preferences(user_id,enabled,morning_enabled,updated_at)
        VALUES(?,1,1,?)`).run(id,now);
      db.sqlite.prepare(`INSERT INTO push_subscriptions(id,user_id,device_id,endpoint,p256dh,auth,fail_count,created_at)
        VALUES(?,?,?,?,?,?,2,?)`).run(id,id,id,'https://fcm.googleapis.com/send/'+id,client.publicKey,auth,now);
      db.sqlite.prepare(`INSERT INTO notification_delivery_queue(
        id,dedup_key,user_id,device_id,subscription_id,type,payload_json,scheduled_at,expires_at,next_retry_at,
        status,attempt_count,created_at,updated_at)
        VALUES(?,?,?,?,?,'morning','{"title":"T","body":"B"}',?,'2026-12-15T11:00:00.000Z',?,'pending',0,?,?)`)
        .run(id,id,id,id,id,now,now,now,now);
    }
    const env = { DB: db.asD1(), VAPID_PRIVATE_KEY: vapid.privateKey, VAPID_PUBLIC_KEY: vapid.publicKey } as Env;
    const delivered = new Set<string>();
    const providerTtls: number[] = [];
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      providerTtls.push(Number(new Headers(init?.headers).get('TTL')));
      delivered.add(url);
      return new Response(null, {status: 201});
    }) as typeof fetch;
    const first = await runNotificationCron(env, new Date(now));
    assert.equal(first.sent, 25);
    assert.equal(first.pendingQueueSize, 5);
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM push_subscriptions WHERE fail_count=0 AND last_success_at=?').get(now)?.n, 25);
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM push_subscriptions WHERE fail_count=2 AND last_success_at IS NULL').get()?.n, 5);
    const next = await runNotificationCron(env, new Date('2026-12-15T10:05:00Z'));
    assert.equal(next.sent, 5);
    assert.equal(next.pendingQueueSize, 0);
    assert.equal(delivered.size, 30);
    assert.equal(providerTtls.length, 30);
    assert.ok(providerTtls.slice(25).every(ttl => ttl > 0 && ttl <= 3300));

    // Same lesson and date for two profiles, with conflicting marks and a shared
    // attendance read. Each queued body must contain only its own user's result.
    db.sqlite.exec(`
      INSERT OR IGNORE INTO universities(id,name,short_name,city,support_status)
        VALUES ('lnu','LNU','LNU','Lviv','live');
      INSERT INTO university_groups(id,university_id,faculty_id,group_code,group_name,group_name_norm,schedule_source_type,created_at)
        VALUES ('lnu:G','lnu','1005','G','G','G','recurring','2026-12-15');
      INSERT INTO schedule_entries(group_id,lesson_id,day_of_week,pair_number,start_time,end_time,subject,lesson_type,status,updated_at)
        VALUES ('lnu:G','lesson',2,1,'08:30','09:50','Subject','Lecture','active','2026-12-15');
      INSERT INTO student_profiles(user_id,university_id,group_id,group_name,subgroup,timezone,source_mode,revision,updated_at)
        SELECT id,'lnu','G','G',1,'Europe/Kyiv','live',1,'2026-12-15' FROM users WHERE id IN ('0','1');
      UPDATE notification_preferences SET evening_enabled=1, evening_time='20:00';
      INSERT INTO attendance_records(user_id,lesson_id,lesson_date,status,updated_at)
        VALUES ('0','lesson','2026-12-15','present','2026-12-15'),
               ('1','lesson','2026-12-15','absent','2026-12-15');
    `);
    const evening = await runNotificationCron(env, new Date('2026-12-15T18:00:00Z'));
    assert.equal(evening.sent, 2);
    const bodies = db.sqlite.prepare("SELECT payload_json FROM notification_delivery_queue WHERE type='evening' ORDER BY user_id").all();
    assert.match(String(bodies[0]?.payload_json), /Відвідано: 1.*пропущено: 0/);
    assert.match(String(bodies[1]?.payload_json), /Відвідано: 0.*пропущено: 1/);
  } finally {
    globalThis.fetch = original;
    db.close();
  }
});

async function seedBeforeLessonBurst(
  db: RealSqliteD1,
  count: number,
  clientPublicKey: string,
  opts: { morningPrefixCount?: number } = {}
) {
  const seedTs = '2026-12-21T06:00:00.000Z';
  const auth = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url');
  const morningPrefixCount = opts.morningPrefixCount ?? 0;

  db.sqlite.exec(`
    INSERT OR IGNORE INTO universities(id,name,short_name,city,support_status)
      VALUES ('lnu','LNU','LNU','Lviv','live');
    INSERT OR IGNORE INTO university_groups(id,university_id,faculty_id,group_code,group_name,group_name_norm,schedule_source_type,created_at)
      VALUES ('lnu:ФЕП-33с','lnu','1005','ФЕП-33с','ФЕП-33с','феп-33с','dated','${seedTs}');
    INSERT OR IGNORE INTO schedule_entries(
      group_id,lesson_id,lesson_date,day_of_week,pair_number,start_time,end_time,
      subject,lesson_type,teacher,room,building,subgroup,is_elective,status,updated_at
    ) VALUES ('lnu:ФЕП-33с','l-1','2026-12-21',1,1,'08:30','09:50','Програмування','Лекція','Іванов','101','Г',NULL,0,'active','${seedTs}');
  `);

  const total = morningPrefixCount + count;
  for (let i = 1; i <= total; ++i) {
    const id = `bl-${i}`;
    const ts = new Date(Date.parse(seedTs) + i * 100).toISOString();
    const isMorning = i <= morningPrefixCount ? 1 : 0;
    const isBefore = i > morningPrefixCount ? 1 : 0;
    db.sqlite.prepare('INSERT INTO users(id,created_at,updated_at) VALUES(?,?,?)').run(id, ts, ts);
    db.sqlite.prepare(`INSERT INTO user_devices(id,user_id,device_name,token_hash,created_at,last_seen_at)
      VALUES(?,?,'iPhone',?,?,?)`).run(id, id, id, ts, ts);
    db.sqlite.prepare(`INSERT INTO student_profiles(user_id,university_id,faculty_id,group_id,group_name,subgroup,timezone,source_mode,revision,updated_at)
      VALUES(?,'lnu','1005','ФЕП-33с','ФЕП-33с',1,'Europe/Kyiv','live',1,?)`).run(id, ts);
    db.sqlite.prepare(`INSERT INTO notification_preferences(
      user_id,enabled,morning_enabled,morning_time,before_lesson_enabled,before_lesson_minutes,
      before_end_enabled,before_end_minutes,evening_enabled,evening_time,friday_enabled,friday_time,updated_at
    ) VALUES(?,1,?,'08:15',?,15,0,5,0,'20:00',0,'18:00',?)`).run(id, isMorning, isBefore, ts);
    db.sqlite.prepare(`INSERT INTO push_subscriptions(id,user_id,device_id,endpoint,p256dh,auth,fail_count,created_at)
      VALUES(?,?,?,?,?,?,0,?)`).run(id, id, id, `https://fcm.googleapis.com/fcm/send/${id}`, clientPublicKey, auth, ts);
  }
}

test('Wave N.2C: production default (25/tick, no override) delivers 19 and 50 before_lesson reminders with retry and 0 expired', async () => {
  const vapid = await credentials();
  const client = await credentials();
  const original = globalThis.fetch;

  for (const count of [19, 50]) {
    const db = new RealSqliteD1();
    try {
      db.applyMigrations('workers/api/migrations');
      await seedBeforeLessonBurst(db, count, client.publicKey);
      // Production default: MAX_PUSH_SUBREQUESTS_PER_TICK intentionally unset (= 25)
      const env = { DB: db.asD1(), VAPID_PRIVATE_KEY: vapid.privateKey, VAPID_PUBLIC_KEY: vapid.publicKey } as Env;
      let failedOnce = false;
      globalThis.fetch = (async () => {
        if (!failedOnce) {
          failedOnce = true;
          return new Response(null, { status: 503, headers: { 'Retry-After': '300' } });
        }
        return new Response(null, { status: 201 });
      }) as typeof fetch;

      const baseMs = Date.parse('2026-12-21T06:15:00.000Z'); // 08:15 Europe/Kyiv
      for (const min of [0, 5, 10, 15]) {
        await runNotificationCron(env, new Date(baseMs + min * 60_000));
      }

      const sent = (db.sqlite.prepare(`SELECT COUNT(*) AS c FROM notification_delivery_queue WHERE status='sent'`).get() as { c: number }).c;
      const expired = (db.sqlite.prepare(`SELECT COUNT(*) AS c FROM notification_delivery_queue WHERE status='expired'`).get() as { c: number }).c;
      const pending = (db.sqlite.prepare(`SELECT COUNT(*) AS c FROM notification_delivery_queue WHERE status='pending'`).get() as { c: number }).c;
      assert.equal(sent, count, `All ${count} before_lesson reminders (with 1 retry) must be delivered before 15m TTL`);
      assert.equal(expired, 0, `0 reminders may expire for workload=${count}`);
      assert.equal(pending, 0);
    } finally {
      globalThis.fetch = original;
      db.close();
    }
  }
});

test('Wave N.2C: production default (25/tick) enforces honest 75-attempt 15m ceiling (76th item expires at t=15m)', async () => {
  const db = new RealSqliteD1();
  const original = globalThis.fetch;
  try {
    db.applyMigrations('workers/api/migrations');
    const vapid = await credentials();
    const client = await credentials();
    await seedBeforeLessonBurst(db, 76, client.publicKey);
    const env = { DB: db.asD1(), VAPID_PRIVATE_KEY: vapid.privateKey, VAPID_PUBLIC_KEY: vapid.publicKey } as Env;
    globalThis.fetch = (async () => new Response(null, { status: 201 })) as typeof fetch;

    const baseMs = Date.parse('2026-12-21T06:15:00.000Z');
    for (const min of [0, 5, 10, 15]) {
      await runNotificationCron(env, new Date(baseMs + min * 60_000));
    }

    const sent = (db.sqlite.prepare(`SELECT COUNT(*) AS c FROM notification_delivery_queue WHERE status='sent'`).get() as { c: number }).c;
    const expired = (db.sqlite.prepare(`SELECT COUNT(*) AS c FROM notification_delivery_queue WHERE status='expired'`).get() as { c: number }).c;
    assert.equal(sent, 75);
    assert.equal(expired, 1);
  } finally {
    globalThis.fetch = original;
    db.close();
  }
});

test('Wave N.2C: Earliest-Deadline-First prioritizes 15m before_lesson ahead of 45m morning without starving morning', async () => {
  const db = new RealSqliteD1();
  const original = globalThis.fetch;
  try {
    db.applyMigrations('workers/api/migrations');
    const vapid = await credentials();
    const client = await credentials();
    // Seed 30 morning users FIRST (older created_at), then 25 before_lesson users
    await seedBeforeLessonBurst(db, 25, client.publicKey, { morningPrefixCount: 30 });
    const env = { DB: db.asD1(), VAPID_PRIVATE_KEY: vapid.privateKey, VAPID_PUBLIC_KEY: vapid.publicKey } as Env;
    globalThis.fetch = (async () => new Response(null, { status: 201 })) as typeof fetch;

    const baseMs = Date.parse('2026-12-21T06:15:00.000Z');
    // Tick 0 (0m): all 25 before_lesson (TTL 15m) must be delivered FIRST ahead of 30 morning (TTL 45m)
    await runNotificationCron(env, new Date(baseMs));
    const beforeSentTick0 = (db.sqlite.prepare(`SELECT COUNT(*) AS c FROM notification_delivery_queue WHERE type='before_lesson' AND status='sent'`).get() as { c: number }).c;
    assert.equal(beforeSentTick0, 25, 'EDF must deliver all 25 urgent before_lesson reminders on tick 0 ahead of morning');

    // Ticks 5m and 10m: all 30 morning reminders drain cleanly with 0 starvation and 0 expirations
    await runNotificationCron(env, new Date(baseMs + 5 * 60_000));
    await runNotificationCron(env, new Date(baseMs + 10 * 60_000));
    const morningSent = (db.sqlite.prepare(`SELECT COUNT(*) AS c FROM notification_delivery_queue WHERE type='morning' AND status='sent'`).get() as { c: number }).c;
    const totalExpired = (db.sqlite.prepare(`SELECT COUNT(*) AS c FROM notification_delivery_queue WHERE status='expired'`).get() as { c: number }).c;
    assert.equal(morningSent, 30);
    assert.equal(totalExpired, 0);
  } finally {
    globalThis.fetch = original;
    db.close();
  }
});

test('queue delivery caps provider TTL at the remaining window and respects short Retry-After', async () => {
  const vapid = await credentials();
  const sub = {
    endpoint: 'https://fcm.googleapis.com/send/synthetic',
    p256dh: vapid.publicKey,
    auth: Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url'),
  };
  const original = globalThis.fetch;
  const ttls: number[] = [];
  try {
    globalThis.fetch = (async (_: unknown, init?: RequestInit) => {
      ttls.push(Number(new Headers(init?.headers).get('TTL')));
      return new Response(null, { status: 429, headers: { 'Retry-After': '2' } });
    }) as typeof fetch;
    const payload = { title: 'test', body: 'test', ttlSeconds: 900 };
    const deadline = Date.now() + 300_000;
    const result = await sendWebPushWithRetry(sub, payload, vapid, 2, { deadline });
    assert.equal(result.retryAfterSeconds, 2);
    assert.equal(ttls.length, 1);
    assert.ok(ttls[0]! > 0 && ttls[0]! <= 300);
    const stale = await sendWebPushWithRetry(sub, payload, vapid, 2, { deadline: Date.now() - 1 });
    assert.equal(stale.ok, false);
    assert.equal(stale.expired, false, 'a late notification must not revoke the subscription');
    assert.equal(ttls.length, 1);
  } finally {
    globalThis.fetch = original;
  }
});

test('a short lead time never permits delivery at or after lesson start', async () => {
  const original = globalThis.fetch;
  const vapid = await credentials();
  const client = await credentials();
  for (const lead of [5, 10]) {
    const db = new RealSqliteD1();
    try {
      db.applyMigrations('workers/api/migrations');
      await seedBeforeLessonBurst(db, 51, client.publicKey);
      db.sqlite.prepare('UPDATE notification_preferences SET before_lesson_minutes=?').run(lead);
      const env = { DB: db.asD1(), VAPID_PRIVATE_KEY: vapid.privateKey, VAPID_PUBLIC_KEY: vapid.publicKey } as Env;
      const start = Date.parse('2026-12-21T06:30:00Z');
      const attempts: number[] = [];
      for (let left = lead; left >= 0; left -= 5) {
        globalThis.fetch = (async (_: unknown, init?: RequestInit) => {
          attempts.push(left * 60 - Number(new Headers(init?.headers).get('TTL')));
          return new Response(null, { status: 201 });
        }) as typeof fetch;
        await runNotificationCron(env, new Date(start - left * 60_000));
      }
      assert.equal(attempts.length, 25 * lead / 5);
      assert.ok(attempts.every(slack => slack >= 0));
      assert.equal(db.sqlite.prepare("SELECT COUNT(*) AS n FROM notification_delivery_queue WHERE status='expired'").get()?.n, 51 - attempts.length);
    } finally {
      globalThis.fetch = original;
      db.close();
    }
  }
});
