import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { performance } from 'node:perf_hooks';
import worker from '../src/index';
import { runNotificationCron } from '../src/push/scheduler';
import { clearLastSeenThrottleCache, hashSyncToken } from '../src/security';
import type { Env } from '../src/types';
import { RealSqliteD1 } from '../tests/helpers/realSqliteD1';

const MIGRATIONS_DIR = path.join(process.cwd(), 'workers/api/migrations');
const PHASE = process.argv[2] ?? 'before';
const OUT_FILE =
  process.argv[3] ?? path.join(process.cwd(), `docs/v5/benchmarks/free-tier-${PHASE}.json`);

const PEPPER = 'bench-pepper-1234567890abcdef';
const ORIGIN = 'https://uni-schedule-opal.vercel.app';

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

function makeEnv(db: RealSqliteD1, extra: Partial<Env> = {}): Env {
  return {
    DB: db.asD1(),
    REQUIRE_TOKEN_PEPPER: 'true',
    TOKEN_PEPPER: PEPPER,
    ALLOWED_ORIGINS: ORIGIN,
    SCHEDULE_CACHE_TTL_SECONDS: '21600',
    GROUPS_CACHE_TTL_SECONDS: '86400',
    MAX_PUSH_SUBREQUESTS_PER_TICK: '40',
    ...extra,
  };
}

async function seedDatabase(db: RealSqliteD1) {
  const now = new Date().toISOString();
  const today = '2026-12-15';

  // Seed 25 groups including ФЕП-33с and ІНА-35с (lnu already seeded in migration 0001)
  db.sqlite
    .prepare(
      `INSERT OR IGNORE INTO universities (id, name, short_name, city, support_status, source_url)
       VALUES ('lnu', 'Львівський національний університет імені Івана Франка', 'ЛНУ ім. І. Франка', 'Львів', 'live', 'https://dekanat.lnu.edu.ua')`
    )
    .run();

  const groups: Array<[string, string, string, string]> = [
    ['lnu:ФЕП-33с', 'ФЕП-33с', '1005', 'феп-33с'],
    ['lnu:ІНА-35с', 'ІНА-35с', '1007', 'іна-35с'],
  ];
  for (let i = 1; i <= 23; i++) {
    const g = `ФЕП-${10 + i}с`;
    groups.push([`lnu:${g}`, g, '1005', g.toLowerCase()]);
  }

  for (const [id, name, fac, norm] of groups) {
    db.sqlite
      .prepare(
        `INSERT OR IGNORE INTO university_groups
          (id, university_id, faculty_id, course, group_code, group_name, group_name_norm, schedule_source_type, last_synced_at, covered_from, covered_to, created_at)
         VALUES (?, 'lnu', ?, 3, ?, ?, ?, 'dated', ?, '2026-09-01', '2026-12-31', ?)`
      )
      .run(id, fac, name, name, norm, now, now);
  }

  // Seed fresh groups directory sync log so GET /api/universities/lnu/groups stays 100% local (0 upstream HTTP calls)
  db.sqlite
    .prepare(
      `INSERT OR IGNORE INTO schedule_sync_logs (id, group_id, status, entries_count, error_message, synced_at)
       VALUES ('dir_sync_bench', 'lnu:__directory__', 'success', 25, NULL, ?)`
    )
    .run(now);
  for (const [gid] of groups.slice(0, 2)) {
    for (let d = 1; d <= 15; d++) {
      const dateStr = `2026-12-${String(d + 5).padStart(2, '0')}`;
      for (let pair = 1; pair <= 3; pair++) {
        db.sqlite
          .prepare(
            `INSERT OR IGNORE INTO schedule_entries
              (id, group_id, lesson_id, lesson_date, day_of_week, pair_number, start_time, end_time, subject, lesson_type, teacher, room, is_elective, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, '08:30', '09:50', ?, 'Лекція', 'Проф. Тестовий І.І.', 'Ауд. 101', 0, ?)`
          )
          .run(
            `${gid}:${dateStr}:p${pair}`,
            gid,
            `l_${d}_${pair}`,
            dateStr,
            ((d - 1) % 5) + 1,
            pair,
            `Предмет ${pair}`,
            now
          );
      }
    }
  }

  // Seed realistic academic calendar (200 events across faculties, 14 for ФЕП-33с, 10 for ІНА-35с)
  db.sqlite
    .prepare(
      `INSERT OR IGNORE INTO academic_sources (id, university_id, faculty_id, faculty_name, source_url, coverage_status)
       VALUES ('src_1005', 'lnu', '1005', 'Факультет електроніки та комп’ютерних технологій', 'https://electronics.lnu.edu.ua/session', 'VERIFIED'),
              ('src_1007', 'lnu', '1007', 'Факультет іноземних мов', 'https://lingua.lnu.edu.ua/session', 'VERIFIED')`
    )
    .run();

  for (let i = 1; i <= 14; i++) {
    db.sqlite
      .prepare(
        `INSERT OR IGNORE INTO academic_events
          (id, university_id, scope_type, faculty_id, group_id, academic_year, semester_id, event_type, subject, event_date, start_time, last_verified_at, confirmation_status, updated_at)
         VALUES (?, 'lnu', 'group', '1005', 'lnu:ФЕП-33с', '2026-2027', '2026-2027-autumn', ?, ?, ?, '10:00', ?, 'confirmed', ?)`
      )
      .run(
        `ev_fep_${i}`,
        i % 2 === 0 ? 'exam' : 'credit',
        `Дисципліна ФЕП ${i}`,
        `2026-12-${String(Math.min(31, 14 + i)).padStart(2, '0')}`,
        now,
        now
      );
  }
  for (let i = 1; i <= 10; i++) {
    db.sqlite
      .prepare(
        `INSERT OR IGNORE INTO academic_events
          (id, university_id, scope_type, faculty_id, group_id, academic_year, semester_id, event_type, subject, event_date, start_time, last_verified_at, confirmation_status, updated_at)
         VALUES (?, 'lnu', 'group', '1007', 'lnu:ІНА-35с', '2026-2027', '2026-2027-autumn', ?, ?, ?, '10:00', ?, 'confirmed', ?)`
      )
      .run(
        `ev_ina_${i}`,
        i % 2 === 0 ? 'exam' : 'credit',
        `Дисципліна ІНА ${i}`,
        `2026-12-${String(Math.min(31, 14 + i)).padStart(2, '0')}`,
        now,
        now
      );
  }
  for (let i = 1; i <= 176; i++) {
    db.sqlite
      .prepare(
        `INSERT OR IGNORE INTO academic_events
          (id, university_id, scope_type, faculty_id, group_id, academic_year, semester_id, event_type, subject, event_date, start_time, last_verified_at, confirmation_status, updated_at)
         VALUES (?, 'lnu', 'group', '1001', ?, '2026-2027', '2026-2027-autumn', 'exam', ?, '2026-12-20', '10:00', ?, 'confirmed', ?)`
      )
      .run(`ev_other_${i}`, `lnu:БІО-${(i % 20) + 1}1`, `Біологія ${i}`, now, now);
  }

  // Seed 20 synthetic authenticated users/devices
  const users: Array<{ userId: string; deviceId: string; token: string }> = [];
  for (let i = 0; i < 20; i++) {
    const userId = `u_bench_${i}`;
    const deviceId = `d_bench_${i}`;
    const token = `ust_bench_token_${String(i).padStart(4, '0')}_abcdef1234567890`;
    const tokenHash = await hashSyncToken(token, PEPPER);
    db.sqlite
      .prepare(`INSERT OR IGNORE INTO users (id, created_at, updated_at) VALUES (?, ?, ?)`)
      .run(userId, now, now);
    db.sqlite
      .prepare(
        `INSERT OR IGNORE INTO user_devices (id, user_id, device_name, token_hash, last_seen_at, created_at)
         VALUES (?, ?, 'Bench iPhone', ?, ?, ?)`
      )
      .run(deviceId, userId, tokenHash, now, now);
    db.sqlite
      .prepare(
        `INSERT OR IGNORE INTO student_profiles
          (user_id, university_id, faculty_id, group_id, group_name, source_mode, subgroup, department, revision, updated_at)
         VALUES (?, 'lnu', '1005', 'lnu:ФЕП-33с', 'ФЕП-33с', 'live', 1, 1, 1, ?)`
      )
      .run(userId, now);
    // 5 existing attendance records
    for (let a = 1; a <= 5; a++) {
      db.sqlite
        .prepare(
          `INSERT OR IGNORE INTO attendance_records
            (user_id, lesson_id, lesson_date, status, updated_at, server_updated_at, server_version)
           VALUES (?, ?, ?, 'attended', ?, ?, 1)`
        )
        .run(userId, `lnu:ФЕП-33с:${today}:p${a}`, today, now, now);
    }
    users.push({ userId, deviceId, token });
  }

  return users;
}

async function measureEndpoint(
  db: RealSqliteD1,
  env: Env,
  name: string,
  req: Request
) {
  db.resetMetrics();
  const t0 = performance.now();
  const res = await worker.fetch(req, env);
  const body = await res.text();
  const durationMs = Number((performance.now() - t0).toFixed(3));
  const rawBytes = Buffer.byteLength(body, 'utf8');
  const gzipBytes = zlib.gzipSync(body).byteLength;
  return {
    name,
    method: req.method,
    path: new URL(req.url).pathname + new URL(req.url).search,
    status: res.status,
    cacheControl: res.headers.get('Cache-Control'),
    cacheStatus: res.headers.get('X-Uni-Cache') ?? null,
    rawBytes,
    gzipBytes,
    durationMs,
    cloudflareCpuMs: 'NOT_MEASURED',
    d1: { ...db.metrics },
  };
}

async function runSteppedLoad(
  db: RealSqliteD1,
  env: Env,
  name: string,
  concurrencyLevels: number[],
  buildReq: (idx: number) => Request
) {
  const results = [];
  for (const concurrency of concurrencyLevels) {
    db.resetMetrics();
    const latencies: number[] = [];
    let errors = 0;
    let rateLimited = 0;
    const tStart = performance.now();
    await Promise.all(
      Array.from({ length: concurrency }, async (_, i) => {
        const t0 = performance.now();
        try {
          const res = await worker.fetch(buildReq(i), env);
          await res.text();
          if (res.status === 429) rateLimited += 1;
          else if (res.status >= 500) errors += 1;
        } catch {
          errors += 1;
        } finally {
          latencies.push(performance.now() - t0);
        }
      })
    );
    const totalMs = performance.now() - tStart;
    latencies.sort((a, b) => a - b);
    const mem = process.memoryUsage();
    results.push({
      scenario: name,
      concurrency,
      totalMs: Number(totalMs.toFixed(2)),
      throughputRps: Number(((concurrency / Math.max(totalMs, 0.001)) * 1000).toFixed(1)),
      p50Ms: percentile(latencies, 50),
      p95Ms: percentile(latencies, 95),
      p99Ms: percentile(latencies, 99),
      errors,
      rateLimited,
      d1: { ...db.metrics },
      readsPerReq: Number((db.metrics.readStatements / concurrency).toFixed(2)),
      writesPerReq: Number((db.metrics.writeStatements / concurrency).toFixed(2)),
      rowsReturnedPerReq: Number((db.metrics.totalRowsReturned / concurrency).toFixed(2)),
      rowsChangedPerReq: Number((db.metrics.totalRowsChanged / concurrency).toFixed(2)),
      heapUsedMB: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
      rssMB: Number((mem.rss / 1024 / 1024).toFixed(1)),
    });
  }
  return results;
}

async function runPushCapacityFreeTier(vapid: { publicKey: string; privateKey: string }) {
  const counts = [100, 500, 1000, 2500, 5000, 10000];
  const origFetch = globalThis.fetch;
  const rows: Array<Record<string, unknown>> = [];

  for (const subCount of counts) {
    const db = new RealSqliteD1(':memory:');
    db.applyMigrations(MIGRATIONS_DIR);
    const now = '2026-12-15T05:50:00.000Z';
    const lessonDate = '2026-12-15';

    db.sqlite
      .prepare(
        `INSERT OR IGNORE INTO universities (id, name, short_name, city, support_status, source_url)
         VALUES ('lnu', 'LNU', 'LNU', 'Lviv', 'live', 'https://dekanat.lnu.edu.ua')`
      )
      .run();
    db.sqlite
      .prepare(
        `INSERT OR IGNORE INTO university_groups (id, university_id, faculty_id, course, group_code, group_name, group_name_norm, schedule_source_type, last_synced_at, created_at)
         VALUES ('lnu:ФЕП-33с', 'lnu', '1005', 3, 'ФЕП-33с', 'ФЕП-33с', 'феп-33с', 'dated', ?, ?)`
      )
      .run(now, now);
    db.sqlite
      .prepare(
        `INSERT OR IGNORE INTO schedule_entries (id, group_id, lesson_id, lesson_date, day_of_week, pair_number, start_time, end_time, subject, lesson_type, teacher, room, is_elective, updated_at)
         VALUES ('l1', 'lnu:ФЕП-33с', 'l1', ?, 2, 1, '08:30', '09:50', 'Математика', 'Лекція', 'Проф.', '101', 0, ?)`
      )
      .run(lessonDate, now);

    db.sqlite.exec('BEGIN IMMEDIATE;');
    const insU = db.sqlite.prepare(`INSERT INTO users (id, created_at, updated_at) VALUES (?, ?, ?)`);
    const insD = db.sqlite.prepare(
      `INSERT INTO user_devices (id, user_id, device_name, token_hash, last_seen_at, created_at) VALUES (?, ?, 'iPhone', ?, ?, ?)`
    );
    const insP = db.sqlite.prepare(
      `INSERT INTO student_profiles (user_id, university_id, faculty_id, group_id, group_name, source_mode, revision, updated_at)
       VALUES (?, 'lnu', '1005', 'lnu:ФЕП-33с', 'ФЕП-33с', 'live', 1, ?)`
    );
    const insPref = db.sqlite.prepare(
      `INSERT INTO notification_preferences (user_id, enabled, morning_enabled, morning_time, before_lesson_enabled, before_lesson_minutes, updated_at)
       VALUES (?, 1, 1, '08:00', 0, 15, ?)`
    );
    const insSub = db.sqlite.prepare(
      `INSERT INTO push_subscriptions (id, user_id, device_id, endpoint, p256dh, auth, fail_count, created_at)
       VALUES (?, ?, ?, ?, 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U', 'tBHItJI5svbpez7KI4CCXg', 0, ?)`
    );
    for (let i = 0; i < subCount; i++) {
      const uid = `pu_${i}`;
      const did = `pd_${i}`;
      insU.run(uid, now, now);
      insD.run(did, uid, `th_${i}`, now, now);
      insP.run(uid, now);
      insPref.run(uid, now);
      insSub.run(`ps_${i}`, uid, did, `https://fcm.googleapis.com/fcm/send/mock_${i}`, now);
    }
    db.sqlite.exec('COMMIT;');

    let externalFetches = 0;
    globalThis.fetch = (async () => {
      externalFetches += 1;
      return new Response('', { status: 201 });
    }) as typeof fetch;

    const env = makeEnv(db, {
      VAPID_PUBLIC_KEY: vapid.publicKey,
      VAPID_PRIVATE_KEY: vapid.privateKey,
      VAPID_SUBJECT: 'mailto:bench@uni-schedule.local',
      MAX_PUSH_SUBREQUESTS_PER_TICK: '40',
    });

    db.resetMetrics();
    let totalSent = 0;
    let totalExpired = 0;
    let totalFailed = 0;
    const t0 = performance.now();
    // 10 realistic */5 ticks: 08:00..08:45 Kyiv (06:00..06:45 UTC in winter)
    for (let tick = 0; tick < 10; tick++) {
      const tickUtc = new Date(Date.UTC(2026, 11, 15, 6, tick * 5, 0));
      const res = await runNotificationCron(env, tickUtc);
      totalSent += res.sent;
      totalExpired += res.expiredByLateness ?? 0;
      totalFailed += res.failed;
    }
    const wallMs = Number((performance.now() - t0).toFixed(2));
    rows.push({
      subscribers: subCount,
      budgetPerTick: 40,
      ticksRun: 10,
      providerAccepted: totalSent,
      expiredByLateness: totalExpired,
      failed: totalFailed,
      completionPct: Number(((totalSent / subCount) * 100).toFixed(1)),
      externalFetches,
      wallMs,
      d1ReadStatements: db.metrics.readStatements,
      d1WriteStatements: db.metrics.writeStatements,
      d1RowsReturned: db.metrics.totalRowsReturned,
      d1RowsChanged: db.metrics.totalRowsChanged,
      avgReadsPerTick: Number((db.metrics.readStatements / 10).toFixed(1)),
      avgWritesPerTick: Number((db.metrics.writeStatements / 10).toFixed(1)),
    });
    db.sqlite.close();
  }

  globalThis.fetch = origFetch;
  return rows;
}

async function runGracefulDegradationChecks(env: Env) {
  // 1. 429 RATE_LIMITED with Retry-After on write endpoint (>20 writes/min)
  let status429 = 0;
  let retryAfter = '';
  for (let i = 0; i < 22; i++) {
    const res = await worker.fetch(
      new Request('https://api.local/api/auth/register', {
        method: 'POST',
        headers: {
          Origin: ORIGIN,
          'CF-Connecting-IP': '198.51.100.99',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ deviceName: 'RateTest' }),
      }),
      env
    );
    if (res.status === 429) {
      status429 = res.status;
      retryAfter = res.headers.get('Retry-After') ?? '';
      break;
    }
  }

  // 2. 503 DATABASE_UNAVAILABLE when D1 throws
  const brokenDb = {
    prepare() {
      return {
        bind() { return this; },
        async first() { throw new Error('D1_ERROR: simulated quota exhaustion'); },
        async all() { throw new Error('D1_ERROR: simulated quota exhaustion'); },
        async run() { throw new Error('D1_ERROR: simulated quota exhaustion'); },
      };
    },
    async batch() { throw new Error('D1_ERROR: simulated quota exhaustion'); },
  } as unknown as D1Database;

  const brokenEnv: Env = { ...env, DB: brokenDb };
  const health503 = await worker.fetch(
    new Request('https://api.local/api/health', { headers: { Origin: ORIGIN } }),
    brokenEnv
  );
  const acad503 = await worker.fetch(
    new Request('https://api.local/api/academic/calendar?universityId=lnu&facultyId=1005&group=%D0%A4%D0%95%D0%9F-33%D1%81&scopeVersion=2', {
      headers: { Origin: ORIGIN, 'CF-Connecting-IP': '198.51.100.77' },
    }),
    brokenEnv
  );

  return {
    writeRateLimit429: { status: status429, retryAfter, passed: status429 === 429 && Number(retryAfter) > 0 },
    healthDbUnavailable: { status: health503.status, passed: health503.status === 503 },
    academicDbUnavailable: { status: acad503.status, passed: acad503.status === 503 || acad503.status === 500 },
  };
}

async function main() {
  // Strictly block any accidental outbound network calls (university servers or production) during benchmark
  const origGlobalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const u = typeof input === 'string' ? input : input.toString();
    throw new Error(`BLOCKED_OUTBOUND_FETCH_IN_BENCHMARK: ${u}`);
  }) as typeof fetch;

  const db = new RealSqliteD1(':memory:');
  const migrations = db.applyMigrations(MIGRATIONS_DIR);
  const vapid = await generateTestVapidKeys();
  const users = await seedDatabase(db);
  const env = makeEnv(db, {
    VAPID_PUBLIC_KEY: vapid.publicKey,
    VAPID_PRIVATE_KEY: vapid.privateKey,
    VAPID_SUBJECT: 'mailto:bench@uni-schedule.local',
  });

  clearLastSeenThrottleCache();

  // Phase B: Per-endpoint measurements (cold + warm repeat)
  const u0 = users[0]!;
  const endpoints = [
    await measureEndpoint(db, env, 'GET /api/releases (cold)', new Request('https://api.local/api/releases', { headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.0.1' } })),
    await measureEndpoint(db, env, 'GET /api/releases (warm)', new Request('https://api.local/api/releases', { headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.0.2' } })),
    await measureEndpoint(db, env, 'GET /api/universities', new Request('https://api.local/api/universities', { headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.0.3' } })),
    await measureEndpoint(db, env, 'GET /api/universities/lnu/faculties', new Request('https://api.local/api/universities/lnu/faculties', { headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.0.4' } })),
    await measureEndpoint(db, env, 'GET /api/universities/lnu/groups', new Request('https://api.local/api/universities/lnu/groups?facultyId=1005', { headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.0.5' } })),
    await measureEndpoint(db, env, 'GET /api/schedule (cold)', new Request('https://api.local/api/schedule?universityId=lnu&group=%D0%A4%D0%95%D0%9F-33%D1%81', { headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.0.6' } })),
    await measureEndpoint(db, env, 'GET /api/schedule (warm)', new Request('https://api.local/api/schedule?universityId=lnu&group=%D0%A4%D0%95%D0%9F-33%D1%81', { headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.0.7' } })),
    await measureEndpoint(db, env, 'GET /api/academic/calendar (cold)', new Request('https://api.local/api/academic/calendar?universityId=lnu&facultyId=1005&group=%D0%A4%D0%95%D0%9F-33%D1%81&scopeVersion=2', { headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.0.8' } })),
    await measureEndpoint(db, env, 'GET /api/academic/calendar (warm)', new Request('https://api.local/api/academic/calendar?universityId=lnu&facultyId=1005&group=%D0%A4%D0%95%D0%9F-33%D1%81&scopeVersion=2', { headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.0.9' } })),
    await measureEndpoint(db, env, 'GET /api/academic/completions', new Request('https://api.local/api/academic/completions', { headers: { Origin: ORIGIN, Authorization: `Bearer ${u0.token}`, 'CF-Connecting-IP': '10.0.0.10' } })),
    await measureEndpoint(db, env, 'GET /api/profile (cold last_seen)', new Request('https://api.local/api/profile', { headers: { Origin: ORIGIN, Authorization: `Bearer ${u0.token}`, 'CF-Connecting-IP': '10.0.0.11' } })),
    await measureEndpoint(db, env, 'GET /api/profile (throttled last_seen)', new Request('https://api.local/api/profile', { headers: { Origin: ORIGIN, Authorization: `Bearer ${u0.token}`, 'CF-Connecting-IP': '10.0.0.12' } })),
    await measureEndpoint(
      db,
      env,
      'POST /api/attendance/sync (empty pull)',
      new Request('https://api.local/api/attendance/sync', {
        method: 'POST',
        headers: { Origin: ORIGIN, Authorization: `Bearer ${u0.token}`, 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.13' },
        body: JSON.stringify({ mutations: [], since: '2026-12-15T00:00:00.000Z' }),
      })
    ),
    await measureEndpoint(
      db,
      env,
      'POST /api/attendance/sync (3 mutations)',
      new Request('https://api.local/api/attendance/sync', {
        method: 'POST',
        headers: { Origin: ORIGIN, Authorization: `Bearer ${u0.token}`, 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.14' },
        body: JSON.stringify({
          mutations: [
            { lessonId: 'lnu:ФЕП-33с:2026-12-15:p1', lessonDate: '2026-12-15', status: 'attended', updatedAt: new Date().toISOString() },
            { lessonId: 'lnu:ФЕП-33с:2026-12-15:p2', lessonDate: '2026-12-15', status: 'absent', updatedAt: new Date().toISOString() },
            { lessonId: 'lnu:ФЕП-33с:2026-12-15:p3', lessonDate: '2026-12-15', status: 'excused', updatedAt: new Date().toISOString() },
          ],
          since: '2026-12-15T00:00:00.000Z',
        }),
      })
    ),
    await measureEndpoint(db, env, 'GET /api/push/vapid-public-key', new Request('https://api.local/api/push/vapid-public-key', { headers: { Origin: ORIGIN, 'CF-Connecting-IP': '10.0.0.15' } })),
  ];

  // Phase D: EXPLAIN QUERY PLAN for hot queries
  const explainPlans = {
    scheduleEntriesByGroup: db.explainQueryPlan(
      `SELECT * FROM schedule_entries WHERE group_id = ? AND lesson_date >= ? ORDER BY lesson_date ASC, pair_number ASC`,
      ['lnu:ФЕП-33с', '2026-12-01']
    ),
    academicCalendarByGroup: db.explainQueryPlan(
      `SELECT * FROM academic_events WHERE university_id = ? AND confirmation_status != 'cancelled' AND ((scope_type = 'university') OR (scope_type = 'faculty' AND faculty_id = ?) OR (scope_type = 'group' AND faculty_id = ? AND group_id = ?))`,
      ['lnu', '1005', '1005', 'lnu:ФЕП-33с']
    ),
    groupLookupByNorm: db.explainQueryPlan(
      `SELECT id, group_name FROM university_groups WHERE university_id = ? AND group_name_norm = ? LIMIT 1`,
      ['lnu', 'феп-33с']
    ),
    attendanceIncremental: db.explainQueryPlan(
      `SELECT lesson_id, lesson_date, status, updated_at, server_updated_at FROM attendance_records WHERE user_id = ? AND server_updated_at > ? ORDER BY server_updated_at ASC LIMIT 200`,
      ['u_bench_0', '2026-12-01T00:00:00.000Z']
    ),
    cronActivePushSubs: db.explainQueryPlan(
      `SELECT id, user_id, endpoint FROM push_subscriptions WHERE fail_count < 10 ORDER BY created_at ASC LIMIT 25 OFFSET 0`
    ),
    cronPendingQueue: db.explainQueryPlan(
      `SELECT id, dedup_key FROM notification_delivery_queue WHERE status = 'pending' AND next_retry_at <= ? AND expires_at > ? ORDER BY scheduled_at ASC LIMIT 40`,
      ['2026-12-15T06:00:00.000Z', '2026-12-15T06:00:00.000Z']
    ),
    rateLimitUpsert: db.explainQueryPlan(
      `SELECT count, reset_at FROM rate_limit_buckets WHERE bucket_key = ?`,
      ['r:10.0.0.1']
    ),
  };

  // Phase C: Stepped concurrent load tests
  const loadTests = {
    morningScheduleStampede: await runSteppedLoad(
      db,
      env,
      'morning_schedule_stampede',
      [10, 50, 100, 250, 500],
      (i) =>
        new Request('https://api.local/api/schedule?universityId=lnu&group=%D0%A4%D0%95%D0%9F-33%D1%81', {
          headers: { Origin: ORIGIN, 'CF-Connecting-IP': `10.1.${Math.floor(i / 200)}.${(i % 200) + 1}` },
        })
    ),
    massSessionSwitch: await runSteppedLoad(
      db,
      env,
      'mass_session_switch',
      [10, 50, 100, 250, 500],
      (i) =>
        new Request(
          i % 2 === 0
            ? 'https://api.local/api/academic/calendar?universityId=lnu&facultyId=1005&group=%D0%A4%D0%95%D0%9F-33%D1%81&scopeVersion=2'
            : 'https://api.local/api/academic/calendar?universityId=lnu&facultyId=1007&group=%D0%86%D0%9D%D0%90-35%D1%81&scopeVersion=2',
          {
            headers: { Origin: ORIGIN, 'CF-Connecting-IP': `10.2.${Math.floor(i / 200)}.${(i % 200) + 1}` },
          }
        )
    ),
    postOfflineAttendanceSyncStorm: await runSteppedLoad(
      db,
      env,
      'post_offline_attendance_sync_storm',
      [10, 50, 100],
      (i) => {
        const u = users[i % users.length]!;
        return new Request('https://api.local/api/attendance/sync', {
          method: 'POST',
          headers: {
            Origin: ORIGIN,
            Authorization: `Bearer ${u.token}`,
            'Content-Type': 'application/json',
            'CF-Connecting-IP': `10.3.${Math.floor(i / 200)}.${(i % 200) + 1}`,
          },
          body: JSON.stringify({
            mutations: [
              { lessonId: 'lnu:ФЕП-33с:2026-12-15:p1', lessonDate: '2026-12-15', status: 'attended', updatedAt: new Date().toISOString() },
            ],
            since: '2026-12-15T00:00:00.000Z',
          }),
        });
      }
    ),
  };

  // Phase G: Free Tier Push Notification Capacity (100..10000 subscribers)
  const pushFreeTier = await runPushCapacityFreeTier(vapid);

  // Phase J: Graceful degradation checks
  const degradation = await runGracefulDegradationChecks(env);

  const report = {
    phase: PHASE,
    generatedAt: new Date().toISOString(),
    host: {
      nodeVersion: process.version,
      platform: os.platform(),
      cpus: os.cpus().length,
      totalMemGB: Number((os.totalmem() / 1024 / 1024 / 1024).toFixed(2)),
      migrationsApplied: migrations.length,
    },
    disclaimer:
      'Local Node 22 + node:sqlite (in-memory SQLite 3) + mocked push HTTP 201. Cloudflare Worker CPU time is NOT MEASURED locally; local throughput/latency is NOT live Cloudflare edge performance.',
    endpoints,
    explainPlans,
    loadTests,
    pushFreeTier,
    degradation,
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(report, null, 2));
  console.log(`Wrote ${OUT_FILE}`);
  console.log('\n--- ENDPOINT SUMMARY ---');
  for (const e of endpoints) {
    console.log(
      `${e.name.padEnd(40)} | ${e.status} | cc=${String(e.cacheControl).padEnd(22)} | ${String(e.gzipBytes).padStart(5)}B gz | D1 r=${e.d1.readStatements} w=${e.d1.writeStatements} rowsR=${e.d1.totalRowsReturned} rowsW=${e.d1.totalRowsChanged}`
    );
  }
  console.log('\n--- LOAD SUMMARY (500 concurrent) ---');
  for (const [k, arr] of Object.entries(loadTests)) {
    const last = arr[arr.length - 1]!;
    console.log(
      `${k.padEnd(36)} | c=${last.concurrency} | ${last.throughputRps} rps | p95=${last.p95Ms}ms | D1 r=${last.d1.readStatements} w=${last.d1.writeStatements} | rowsW=${last.d1.totalRowsChanged} | err=${last.errors} 429=${last.rateLimited}`
    );
  }
  console.log('\n--- PUSH FREE TIER (40/tick, 10 ticks) ---');
  for (const p of pushFreeTier) {
    console.log(
      `subs=${String(p.subscribers).padStart(5)} | sent=${String(p.providerAccepted).padStart(4)} | exp=${String(p.expiredByLateness).padStart(5)} | ${String(p.completionPct).padStart(5)}% | wall=${p.wallMs}ms | D1 r=${p.d1ReadStatements} w=${p.d1WriteStatements}`
    );
  }
  console.log('\n--- DEGRADATION ---', JSON.stringify(degradation));
  db.sqlite.close();
  globalThis.fetch = origGlobalFetch;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
