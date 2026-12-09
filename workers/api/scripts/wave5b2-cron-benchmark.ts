import fs from 'node:fs';
import path from 'node:path';
import { runNotificationCron } from '../src/push/scheduler';
import type { Env } from '../src/types';
import { RealSqliteD1 } from '../tests/helpers/realSqliteD1';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'workers/api/migrations');
const OUT_FILE = path.resolve(process.cwd(), 'docs/v5/benchmarks/wave5b2-cron-multitick-benchmark.json');

async function generateVapidKeys() {
  const b64u = (bytes: Uint8Array) =>
    Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  const serverKp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const serverJwk = await crypto.subtle.exportKey('jwk', serverKp.privateKey);
  const serverPubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', serverKp.publicKey));
  const clientKp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const clientPubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', clientKp.publicKey));
  const authBytes = crypto.getRandomValues(new Uint8Array(16));
  return {
    publicKey: b64u(serverPubRaw),
    privateKey: serverJwk.d!,
    clientPub: b64u(clientPubRaw),
    clientAuth: b64u(authBytes),
  };
}

interface WorkloadSummary {
  subscribers: number;
  budgetPerTick: number;
  planTier: 'free_40' | 'paid_900';
  ticksSimulated: number;
  eligibleTotal: number;
  attemptedTotal: number;
  providerAcceptedTotal: number;
  deferredAfterTick1: number;
  retriedTotal: number;
  expiredByLatenessTotal: number;
  failedTotal: number;
  deduplicatedTotal: number;
  finalPendingQueueSize: number;
  externalRequestsTotal: number;
  dbStatementsTotal: number;
  dbBatchesTotal: number;
  budgetExhaustionTicks: number;
  totalProcessingMs: number;
  deliveryCompletionPct: number;
  maxDeliveryLatencyMinutes: number;
}

async function runScenario(
  subscribers: number,
  budgetPerTick: number,
  planTier: 'free_40' | 'paid_900',
  keys: Awaited<ReturnType<typeof generateVapidKeys>>
): Promise<WorkloadSummary> {
  const db = new RealSqliteD1(':memory:');
  const origFetch = globalThis.fetch;
  try {
    db.applyMigrations(MIGRATIONS_DIR);
    const seedNow = '2026-12-09T05:00:00.000Z';

    // Distribute subscribers across 20 realistic groups
    db.sqlite.exec('BEGIN');
    for (let g = 0; g < 20; g += 1) {
      const gName = `ФЕП-${11 + g}с`;
      const gKey = `lnu:${gName}`;
      db.sqlite.exec(`
        INSERT OR IGNORE INTO university_groups (
          id, university_id, faculty_id, course, group_code, group_name, group_name_norm,
          last_synced_at, schedule_source_type, covered_from, covered_to, created_at
        ) VALUES (
          '${gKey}', 'lnu', '1005', 3, '${gName}', '${gName}', 'феп-${11 + g}с',
          '${seedNow}', 'dated', '2026-12-01', '2026-12-31', '${seedNow}'
        );
        INSERT OR IGNORE INTO schedule_entries (
          id, group_id, lesson_id, lesson_date, day_of_week, pair_number,
          start_time, end_time, subject, lesson_type, status, updated_at
        ) VALUES (
          '${gKey}|2026-12-09|l1', '${gKey}', 'l1', '2026-12-09', 3, 1,
          '08:30', '09:50', 'Операційні системи', 'lecture', 'active', '${seedNow}'
        );
      `);
    }

    const uStmt = db.sqlite.prepare(`INSERT INTO users (id, created_at, updated_at) VALUES (?, ?, ?)`);
    const dStmt = db.sqlite.prepare(
      `INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at) VALUES (?, ?, 'iPhone', ?, ?, ?)`
    );
    const pStmt = db.sqlite.prepare(
      `INSERT INTO student_profiles (user_id, university_id, group_id, group_name, subgroup, timezone, updated_at, source_mode, revision) VALUES (?, 'lnu', ?, ?, 1, 'Europe/Kyiv', ?, 'live', 1)`
    );
    const nStmt = db.sqlite.prepare(
      `INSERT INTO notification_preferences (user_id, enabled, morning_enabled, morning_time, before_lesson_enabled, before_lesson_minutes, before_end_enabled, before_end_minutes, evening_enabled, evening_time, friday_enabled, friday_time, updated_at) VALUES (?, 1, 1, '08:00', 0, 15, 0, 5, 0, '20:00', 0, '18:00', ?)`
    );
    const sStmt = db.sqlite.prepare(
      `INSERT INTO push_subscriptions (id, user_id, device_id, endpoint, p256dh, auth, fail_count, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
    );

    for (let i = 0; i < subscribers; i += 1) {
      const uid = `u_${i}`;
      const did = `d_${i}`;
      const sid = `s_${i}`;
      const gName = `ФЕП-${11 + (i % 20)}с`;
      uStmt.run(uid, seedNow, seedNow);
      dStmt.run(did, uid, `tok_${i}`, seedNow, seedNow);
      pStmt.run(uid, gName, gName, seedNow);
      nStmt.run(uid, seedNow);
      sStmt.run(sid, uid, did, `https://fcm.googleapis.com/fcm/send/bench_${i}`, keys.clientPub, keys.clientAuth, seedNow);
    }
    db.sqlite.exec('COMMIT');

    db.resetMetrics();

    globalThis.fetch = (async () => new Response(null, { status: 201 })) as typeof fetch;

    const env: Env = {
      DB: db.asD1(),
      VAPID_PUBLIC_KEY: keys.publicKey,
      VAPID_PRIVATE_KEY: keys.privateKey,
      MAX_PUSH_SUBREQUESTS_PER_TICK: String(budgetPerTick),
    };

    // Real 5-minute production cadence: 08:00 -> 08:05 -> ... -> 08:45 (10 ticks = 45 min morning max lateness window!)
    const startMs = Date.parse('2026-12-09T06:00:00.000Z'); // 08:00 Europe/Kyiv
    let eligibleTotal = 0;
    let attemptedTotal = 0;
    let providerAcceptedTotal = 0;
    let deferredAfterTick1 = 0;
    let retriedTotal = 0;
    let expiredByLatenessTotal = 0;
    let failedTotal = 0;
    let deduplicatedTotal = 0;
    let externalRequestsTotal = 0;
    let budgetExhaustionTicks = 0;
    let totalProcessingMs = 0;
    let lastDeliveryTickIdx = 0;
    let ticksSimulated = 0;
    let finalPendingQueueSize = 0;

    for (let t = 0; t < 10; t += 1) {
      const tickDate = new Date(startMs + t * 5 * 60_000);
      const stats = await runNotificationCron(env, tickDate);
      ticksSimulated += 1;
      eligibleTotal += stats.eligible ?? 0;
      attemptedTotal += stats.attempted;
      providerAcceptedTotal += stats.sent;
      if (t === 0) deferredAfterTick1 = stats.pendingQueueSize ?? 0;
      retriedTotal += stats.retried ?? 0;
      expiredByLatenessTotal += stats.expiredByLateness ?? 0;
      failedTotal += stats.failed;
      deduplicatedTotal += stats.deduplicated;
      externalRequestsTotal += stats.externalRequests ?? 0;
      if ((stats.externalRequests ?? 0) >= budgetPerTick) budgetExhaustionTicks += 1;
      totalProcessingMs += stats.latency.processingMs;
      if (stats.sent > 0) lastDeliveryTickIdx = t;
      finalPendingQueueSize = stats.pendingQueueSize ?? 0;
      if (t >= 1 && finalPendingQueueSize === 0 && (stats.expiredByLateness ?? 0) === 0 && stats.sent === 0) {
        break;
      }
    }

    return {
      subscribers,
      budgetPerTick,
      planTier,
      ticksSimulated,
      eligibleTotal,
      attemptedTotal,
      providerAcceptedTotal,
      deferredAfterTick1,
      retriedTotal,
      expiredByLatenessTotal,
      failedTotal,
      deduplicatedTotal,
      finalPendingQueueSize,
      externalRequestsTotal,
      dbStatementsTotal: db.metrics.statementsExecuted,
      dbBatchesTotal: db.metrics.batchesExecuted,
      budgetExhaustionTicks,
      totalProcessingMs,
      deliveryCompletionPct: subscribers > 0 ? Number(((providerAcceptedTotal / subscribers) * 100).toFixed(2)) : 100,
      maxDeliveryLatencyMinutes: lastDeliveryTickIdx * 5,
    };
  } finally {
    globalThis.fetch = origFetch;
    db.close();
  }
}

async function main() {
  const keys = await generateVapidKeys();
  const scales = [10, 40, 41, 50, 100, 500, 1000, 2500, 5000];
  const freeTierResults: WorkloadSummary[] = [];
  const paidTierResults: WorkloadSummary[] = [];

  for (const n of scales) {
    freeTierResults.push(await runScenario(n, 40, 'free_40', keys));
    paidTierResults.push(await runScenario(n, 900, 'paid_900', keys));
  }

  const report = {
    generatedAt: new Date().toISOString(),
    environment: 'Local Node.js v22.23.5 + node:sqlite (SQLite 3) — NOT live Cloudflare D1/APNs/FCM',
    cronSchedule: '*/5 * * * *',
    morningMaxLatenessMinutes: 45,
    beforeLessonMaxLatenessMinutes: 15,
    caveats: [
      'Local SQLite 3 executes in-memory without Cloudflare D1 network RTT or edge CPU limits.',
      'Mock fetch HTTP 201 represents mock provider acceptance, NOT real APNs/FCM device delivery.',
      'SQL statement counts are NOT equivalent to Cloudflare D1 billable row reads/writes.',
    ],
    freeTier40PerTick: freeTierResults,
    paidTier900PerTick: paidTierResults,
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(`Saved Wave 5B.2 multi-tick benchmark to ${OUT_FILE}`);
  console.table(
    freeTierResults.map((r) => ({
      tier: r.planTier,
      subs: r.subscribers,
      sent: r.providerAcceptedTotal,
      expired: r.expiredByLatenessTotal,
      pct: `${r.deliveryCompletionPct}%`,
      maxLagMin: r.maxDeliveryLatencyMinutes,
      ticks: r.ticksSimulated,
      fetches: r.externalRequestsTotal,
      ms: r.totalProcessingMs,
    }))
  );
  console.table(
    paidTierResults.map((r) => ({
      tier: r.planTier,
      subs: r.subscribers,
      sent: r.providerAcceptedTotal,
      expired: r.expiredByLatenessTotal,
      pct: `${r.deliveryCompletionPct}%`,
      maxLagMin: r.maxDeliveryLatencyMinutes,
      ticks: r.ticksSimulated,
      fetches: r.externalRequestsTotal,
      ms: r.totalProcessingMs,
    }))
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
