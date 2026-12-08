import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import worker from '../src/index';
import { runNotificationCron } from '../src/push/scheduler';
import { hashSyncToken } from '../src/security';
import type { Env } from '../src/types';
import { RealSqliteD1 } from '../tests/helpers/realSqliteD1';

const MIGRATIONS_DIR = path.join(process.cwd(), 'workers/api/migrations');
const PHASE = process.argv[2] ?? 'before';
const OUT_FILE = process.argv[3] ?? `/tmp/wave2_bench_${PHASE}.json`;

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Number(sorted[idx]!.toFixed(3));
}

async function generateTestVapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const pair = (await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  )) as CryptoKeyPair;
  const pubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const toB64Url = (bytes: Uint8Array) =>
    Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { publicKey: toB64Url(pubRaw), privateKey: jwk.d! };
}

async function runExplainPlans(db: RealSqliteD1) {
  return {
    attendancePull: db.explainQueryPlan(
      `SELECT lesson_id, lesson_date, status, updated_at, server_updated_at FROM attendance_records WHERE user_id = ? AND server_updated_at > ? ORDER BY server_updated_at ASC LIMIT 200`,
      ['u_1', '2026-12-01T00:00:00.000Z']
    ),
    academicCronWithoutScope: db.explainQueryPlan(
      `SELECT id, event_type, subject, event_date FROM academic_events WHERE university_id = ? AND group_id = ? AND event_date >= ?`,
      ['lnu', 'lnu:ЕкЕ-11с', '2026-12-08']
    ),
    academicCronWithScope: db.explainQueryPlan(
      `SELECT id, event_type, subject, event_date FROM academic_events WHERE university_id = ? AND scope_type = 'group' AND group_id = ? AND event_date >= ?`,
      ['lnu', 'lnu:ЕкЕ-11с', '2026-12-08']
    ),
    pushSubsScan: db.explainQueryPlan(
      `SELECT id, user_id, endpoint FROM push_subscriptions WHERE fail_count < 10 ORDER BY created_at ASC LIMIT 25 OFFSET 0`
    ),
    unknownGroupLookup: db.explainQueryPlan(
      `SELECT id, group_name FROM university_groups WHERE university_id = ?`,
      ['lnu']
    ),
    rateLimitPrune: db.explainQueryPlan(
      `DELETE FROM rate_limit_buckets WHERE reset_at < ?`,
      [1700000000]
    ),
    notifLogPrune: db.explainQueryPlan(
      `DELETE FROM notification_logs WHERE sent_at < ?`,
      ['2026-11-01T00:00:00.000Z']
    ),
  };
}

async function benchAuthenticatedGets(db: RealSqliteD1, count: number) {
  const token = 'ust_benchmark_token_1234567890abcdef';
  const tokenHash = await hashSyncToken(token, 'bench-pepper-1234567890');
  const now = new Date().toISOString();

  db.sqlite
    .prepare(`INSERT OR IGNORE INTO users (id, created_at, updated_at) VALUES ('u_bench', ?, ?)`)
    .run(now, now);
  db.sqlite
    .prepare(
      `INSERT OR REPLACE INTO student_profiles (user_id, university_id, faculty_id, course, group_id, group_name, subgroup, updated_at)
       VALUES ('u_bench', 'lnu', '1004', 1, 'lnu:GRP-0', 'GRP-0', 1, ?)`
    )
    .run(now);
  db.sqlite
    .prepare(
      `INSERT OR REPLACE INTO user_devices (id, user_id, token_hash, device_name, created_at, last_seen_at)
       VALUES ('dev_bench', 'u_bench', ?, 'Bench', ?, ?)`
    )
    .run(tokenHash, now, now);

  const env = {
    DB: db.asD1(),
    TOKEN_PEPPER: 'bench-pepper-1234567890',
    REQUIRE_TOKEN_PEPPER: 'true',
    ALLOWED_ORIGINS: 'https://uni-schedule-opal.vercel.app',
  } as unknown as Env;

  // Warm-up 2 calls
  for (let i = 0; i < 2; i += 1) {
    await worker.fetch(
      new Request('https://api.test/api/profile', {
        headers: { Authorization: `Bearer ${token}`, 'CF-Connecting-IP': `10.0.0.${i + 1}` },
      }),
      env
    );
  }

  db.resetMetrics();
  const latencies: number[] = [];
  const tStart = performance.now();
  for (let i = 0; i < count; i += 1) {
    const t0 = performance.now();
    const res = await worker.fetch(
      new Request('https://api.test/api/profile', {
        headers: { Authorization: `Bearer ${token}`, 'CF-Connecting-IP': `10.0.${Math.floor(i / 20)}.${(i % 20) + 1}` },
      }),
      env
    );
    if (res.status !== 200) throw new Error(`Expected 200 on /api/profile, got ${res.status}`);
    latencies.push(performance.now() - t0);
  }
  const totalMs = performance.now() - tStart;
  latencies.sort((a, b) => a - b);

  return {
    requests: count,
    wallClockMs: Number(totalMs.toFixed(2)),
    throughputRps: Number(((count / totalMs) * 1000).toFixed(1)),
    p50Ms: percentile(latencies, 50),
    p95Ms: percentile(latencies, 95),
    p99Ms: percentile(latencies, 99),
    d1: { ...db.metrics },
  };
}

async function benchCronAtScale(
  subCount: number,
  vapid: { publicKey: string; privateKey: string }
) {
  const db = new RealSqliteD1(':memory:');
  db.applyMigrations(MIGRATIONS_DIR);
  const now = '2026-12-08T06:00:00.000Z'; // 08:00 Europe/Kyiv (morning digest trigger!)

  db.sqlite.exec('BEGIN');
  // Seed 20 groups with 5 lessons each on 2026-12-08
  for (let g = 0; g < 20; g += 1) {
    const gId = `lnu:ГРП-${10 + g}`;
    db.sqlite
      .prepare(
        `INSERT INTO university_groups (id, university_id, faculty_id, course, group_code, group_name, last_synced_at, schedule_source_type, covered_from, covered_to, created_at)
         VALUES (?, 'lnu', '1004', 1, ?, ?, ?, 'dated', '2026-12-05', '2026-12-22', ?)`
      )
      .run(gId, `ГРП-${10 + g}`, `ГРП-${10 + g}`, now, now);
    for (let p = 1; p <= 4; p += 1) {
      db.sqlite
        .prepare(
          `INSERT INTO schedule_entries (id, group_id, lesson_id, lesson_date, day_of_week, pair_number, start_time, end_time, subject, lesson_type, is_elective, status, updated_at)
           VALUES (?, ?, ?, '2026-12-08', 2, ?, '08:30', '09:50', ?, 'lecture', 0, 'active', ?)`
        )
        .run(`${gId}|2026-12-08|l${p}`, gId, `l${p}`, p, `Subject ${p}`, now);
    }
  }

  // Generate 1 real P-256 subscription keypair for valid RFC 8291 encryption
  const subPair = (await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  )) as CryptoKeyPair;
  const p256dh = Buffer.from(new Uint8Array(await crypto.subtle.exportKey('raw', subPair.publicKey)))
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const auth = Buffer.from(crypto.getRandomValues(new Uint8Array(16)))
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  for (let i = 0; i < subCount; i += 1) {
    const uId = `u_${i}`;
    const gId = `lnu:ГРП-${10 + (i % 20)}`;
    const groupCode = `ГРП-${10 + (i % 20)}`;
    db.sqlite.prepare(`INSERT INTO users (id, created_at, updated_at) VALUES (?, ?, ?)`).run(uId, now, now);
    db.sqlite
      .prepare(
        `INSERT INTO student_profiles (user_id, university_id, faculty_id, course, group_id, group_name, subgroup, source_mode, revision, updated_at)
         VALUES (?, 'lnu', '1004', 1, ?, ?, 1, 'live', 1, ?)`
      )
      .run(uId, groupCode, groupCode, now);
    db.sqlite
      .prepare(
        `INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at)
         VALUES (?, ?, 'Bench', ?, ?, ?)`
      )
      .run(`dev_${i}`, uId, `hash_${i}`, now, now);
    db.sqlite
      .prepare(
        `INSERT INTO push_subscriptions (id, user_id, device_id, endpoint, p256dh, auth, fail_count, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
      )
      .run(`sub_${i}`, uId, `dev_${i}`, `https://fcm.googleapis.com/fcm/send/mock_sub_${i}`, p256dh, auth, now);
    db.sqlite
      .prepare(
        `INSERT INTO notification_preferences (
           user_id, enabled, morning_enabled, morning_time,
           before_lesson_enabled, evening_enabled, friday_enabled, updated_at
         ) VALUES (?, 1, 1, '08:00', 0, 0, 0, ?)`
      )
      .run(uId, now);
  }
  db.sqlite.exec('COMMIT');

  let mockPushCalls = 0;
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    mockPushCalls += 1;
    return new Response('', { status: 201 });
  }) as typeof fetch;

  const env = {
    DB: db.asD1(),
    VAPID_PUBLIC_KEY: vapid.publicKey,
    VAPID_PRIVATE_KEY: vapid.privateKey,
    VAPID_SUBJECT: 'mailto:bench@example.com',
    // Allow full raw throughput measurement up to 5000 in simulation
    MAX_PUSH_SUBREQUESTS_PER_TICK: '10000',
  } as unknown as Env;

  db.resetMetrics();
  const memBefore = process.memoryUsage().rss;
  const t0 = performance.now();
  let summary: unknown;
  try {
    summary = await runNotificationCron(env, new Date(now));
  } finally {
    globalThis.fetch = origFetch;
  }
  const wallMs = performance.now() - t0;
  const memAfter = process.memoryUsage().rss;
  const metrics = { ...db.metrics };
  db.close();

  return {
    subscribers: subCount,
    wallClockMs: Number(wallMs.toFixed(2)),
    mockPushSubrequests: mockPushCalls,
    rssDeltaMb: Number(((memAfter - memBefore) / (1024 * 1024)).toFixed(2)),
    d1: metrics,
    summary,
  };
}

async function main() {
  const db = new RealSqliteD1(':memory:');
  const appliedMigrations = db.applyMigrations(MIGRATIONS_DIR);

  // Seed 1,000 university_groups for realistic EXPLAIN & scan measurements
  db.sqlite.exec('BEGIN');
  for (let i = 0; i < 1000; i += 1) {
    db.sqlite
      .prepare(
        `INSERT INTO university_groups (id, university_id, faculty_id, course, group_code, group_name, created_at)
         VALUES (?, 'lnu', '1004', 1, ?, ?, '2026-09-01T00:00:00.000Z')`
      )
      .run(`lnu:GRP-${i}`, `GRP-${i}`, `GRP-${i}`);
  }
  db.sqlite.exec('COMMIT');

  const explainPlans = await runExplainPlans(db);
  const authGetBench = await benchAuthenticatedGets(db, 100);
  db.close();

  const vapid = await generateTestVapidKeys();
  const cronScales = PHASE === 'after' ? [10, 50, 100, 500, 1000, 2500, 5000] : [10, 50, 100, 500, 1000];
  const cronResults = [];
  for (const n of cronScales) {
    cronResults.push(await benchCronAtScale(n, vapid));
  }

  const report = {
    phase: PHASE,
    timestamp: new Date().toISOString(),
    runtime: {
      nodeVersion: process.version,
      platform: os.platform(),
      cpus: os.cpus().length,
      totalMemGb: Number((os.totalmem() / (1024 ** 3)).toFixed(1)),
      engine: 'node:sqlite (Real SQLite 3 in-memory D1 adapter, local simulation)',
    },
    appliedMigrations,
    explainPlans,
    authenticatedGet100: authGetBench,
    cronScalability: cronResults,
  };

  fs.writeFileSync(OUT_FILE, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
