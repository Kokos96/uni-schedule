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
    for (let i = 0; i < 8; ++i) {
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
    globalThis.fetch = (async (url: string) => {
      delivered.add(url);
      return new Response(null, {status: 201});
    }) as typeof fetch;
    const first = await runNotificationCron(env, new Date(now));
    assert.equal(first.sent, 6);
    assert.equal(first.pendingQueueSize, 2);
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM push_subscriptions WHERE fail_count=0 AND last_success_at=?').get(now)?.n, 6);
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM push_subscriptions WHERE fail_count=2 AND last_success_at IS NULL').get()?.n, 2);
    const next = await runNotificationCron(env, new Date('2026-12-15T10:05:00Z'));
    assert.equal(next.sent, 2);
    assert.equal(next.pendingQueueSize, 0);
    assert.equal(delivered.size, 8);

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
