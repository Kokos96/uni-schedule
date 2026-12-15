#!/usr/bin/env node
/**
 * Uni Schedule v5.0.0 — Reproducible Free Tier Capacity Calculator ($0/month)
 *
 * Official Free Tier Limits (verified 2026-12-15):
 * - Cloudflare Workers Free: 100,000 requests/day; 10 ms CPU/invocation (NOT MEASURED locally);
 *   50 external subrequests/invocation; 1,000 Cloudflare service subrequests/invocation; 128 MB memory.
 * - Cloudflare D1 Free: 5,000,000 rows read/day; 100,000 rows written/day; 500 MB max DB size;
 *   5 GB total storage; 50 queries/invocation.
 * - Vercel Hobby (NON-COMMERCIAL ONLY): 100 GB/month Fast Data Transfer; 1,000,000 Edge/CDN requests/month;
 *   1,000,000 Function invocations/month; 100 deployments/day.
 *
 * Usage:
 *   node scripts/free-tier-capacity-calculator.mjs [--json] [--out path]
 *   node scripts/free-tier-capacity-calculator.mjs --dau 5000 --req-per-user 6 --cache-hit-ratio 0.5 --push-pct 0.1 --reserve 0.3
 */

import fs from 'node:fs';
import path from 'node:path';

export const FREE_TIER_LIMITS = {
  verifiedDate: '2026-12-15',
  cloudflareWorkersFree: {
    requestsPerDay: 100_000,
    cpuTimeMsPerInvocation: 10,
    externalSubrequestsPerInvocation: 50,
    cloudflareServiceSubrequestsPerInvocation: 1_000,
    memoryMb: 128,
    cronTriggersPerAccount: 5,
    sourceUrl: 'https://developers.cloudflare.com/workers/platform/limits/',
  },
  cloudflareD1Free: {
    rowsReadPerDay: 5_000_000,
    rowsWrittenPerDay: 100_000,
    maxDatabaseSizeMb: 500,
    maxAccountStorageGb: 5,
    maxQueriesPerInvocation: 50,
    sourceUrl: 'https://developers.cloudflare.com/d1/platform/limits/',
  },
  vercelHobby: {
    fastDataTransferGbPerMonth: 100,
    edgeRequestsPerMonth: 1_000_000,
    functionInvocationsPerMonth: 1_000_000,
    deploymentsPerDay: 100,
    commercialUseAllowed: false,
    sourceUrl: 'https://vercel.com/docs/plans/hobby',
  },
};

// Baseline Cron overhead on */5 * * * * (288 ticks/day) with 0 active push bursts
// plus modest daily maintenance + 3 freshness checks/day.
export const BASELINE_CRON_DAILY = {
  workerRequests: 288,
  // 288 ticks * ~5 metadata/queue/sub checks when light, plus retention + freshness
  d1RowsRead: 45_000,
  // 288 ticks * ~2 queue/prune ops (mostly 0 changes when idle) + ~500 writes/day
  d1RowsWritten: 2_000,
};

/**
 * Calibrated synthetic user profiles grounded in local AFTER measurements
 * (free-tier-after.json + dist/ gzip asset sizes).
 *
 * Asset sizes (measured from dist/):
 * - Full precache (first install, gzipped): ~560 kB (JS 339 kB + CSS 16 kB + HTML/JSON/WebP ~205 kB)
 * - Warm returning visit (SW cache hit + 1 SW update check /sw.js ~6 kB gz): ~12 kB/day, ~2 Vercel Edge requests/day
 * - API payloads (gzipped): /api/releases 7.2 kB, /api/schedule 0.8 kB, /api/academic/calendar 0.5 kB,
 *   /api/profile 0.24 kB, /api/attendance/sync 0.25 kB, /api/academic/completions 0.04 kB.
 */
export const USER_PROFILES = {
  light: {
    label: 'Light user (offline-first / 1 online check every 1-2 days)',
    workerReqsPerDay: 3.0,
    d1RowsReadPerReq: 10,
    d1RowsWrittenPerDay: 1.0,
    inIsolateCacheHitRatio: 0.6,
    vercelEdgeReqsPerDay: 2,
    vercelTransferKbPerDay: 35,
    storageKbPerUser: 2,
  },
  typical: {
    label: 'Typical student (2 opens/day: schedule + session + releases + startup GET /api/profile, GET /api/academic/completions, POST /api/attendance/sync)',
    workerReqsPerDay: 8.0,
    d1RowsReadPerReq: 16,
    d1RowsWrittenPerDay: 3.0,
    inIsolateCacheHitRatio: 0.5,
    vercelEdgeReqsPerDay: 3,
    vercelTransferKbPerDay: 65,
    storageKbPerUser: 6,
  },
  heavy: {
    label: 'Heavy user (5+ opens/day, frequent attendance/session updates, group switches)',
    workerReqsPerDay: 18.0,
    d1RowsReadPerReq: 24,
    d1RowsWrittenPerDay: 11.0,
    inIsolateCacheHitRatio: 0.4,
    vercelEdgeReqsPerDay: 6,
    vercelTransferKbPerDay: 140,
    storageKbPerUser: 15,
  },
  multiDevice: {
    label: 'Multi-device student (phone + laptop = 2 active devices)',
    workerReqsPerDay: 14.0,
    d1RowsReadPerReq: 18,
    d1RowsWrittenPerDay: 6.0,
    inIsolateCacheHitRatio: 0.5,
    vercelEdgeReqsPerDay: 5,
    vercelTransferKbPerDay: 110,
    storageKbPerUser: 10,
  },
  offlineFirst: {
    label: 'Returning offline-first student (mostly SW cache, syncs once/day)',
    workerReqsPerDay: 2.5,
    d1RowsReadPerReq: 12,
    d1RowsWrittenPerDay: 1.0,
    inIsolateCacheHitRatio: 0.6,
    vercelEdgeReqsPerDay: 1.5,
    vercelTransferKbPerDay: 25,
    storageKbPerUser: 4,
  },
  firstInstall: {
    label: 'First-time installation day (full precache + onboarding + group discovery + startup sync)',
    workerReqsPerDay: 8.0,
    // Accounts for cold GET /api/universities/lnu/groups scanning ~1,752 catalog rows across 8 install-day requests
    d1RowsReadPerReq: 250,
    d1RowsWrittenPerDay: 6.0,
    inIsolateCacheHitRatio: 0.4,
    vercelEdgeReqsPerDay: 42,
    vercelTransferKbPerDay: 620,
    storageKbPerUser: 6,
  },
};

/**
 * @typedef {{
 *   workerReqsPerDay: number;
 *   d1RowsReadPerReq: number;
 *   d1RowsWrittenPerDay: number;
 *   inIsolateCacheHitRatio?: number;
 *   vercelEdgeReqsPerDay?: number;
 *   vercelTransferKbPerDay?: number;
 *   storageKbPerUser?: number;
 *   pushSubscriptionPct?: number;
 *   cronWorkerReqs?: number;
 *   cronD1RowsRead?: number;
 *   cronD1RowsWritten?: number;
 *   baseDbSizeMb?: number;
 *   reserveRatio?: number;
 *   mauToDauRatio?: number;
 * }} CapacityInput
 *
 * @typedef {{
 *   label: string;
 *   workerReqsPerDay: number;
 *   d1RowsReadPerReq: number;
 *   d1RowsWrittenPerDay: number;
 *   inIsolateCacheHitRatio: number;
 *   vercelEdgeReqsPerDay: number;
 *   vercelTransferKbPerDay: number;
 *   storageKbPerUser: number;
 * }} UserProfile
 */

/** @param {CapacityInput} params */
export function calculateCapacity(params) {
  const {
    workerReqsPerDay,
    d1RowsReadPerReq,
    d1RowsWrittenPerDay,
    inIsolateCacheHitRatio = 0.5,
    vercelEdgeReqsPerDay = 3,
    vercelTransferKbPerDay = 65,
    storageKbPerUser = 6,
    pushSubscriptionPct = 0.15,
    cronWorkerReqs = BASELINE_CRON_DAILY.workerRequests,
    cronD1RowsRead = BASELINE_CRON_DAILY.d1RowsRead,
    cronD1RowsWritten = BASELINE_CRON_DAILY.d1RowsWritten,
    baseDbSizeMb = 2.92,
    reserveRatio = 0,
    mauToDauRatio = 2.2,
  } = params;

  const usableFactor = 1 - reserveRatio;

  const workerAvail = Math.max(0, FREE_TIER_LIMITS.cloudflareWorkersFree.requestsPerDay * usableFactor - cronWorkerReqs);
  const workerDau = Math.floor(workerAvail / Math.max(workerReqsPerDay, 0.001));

  // Public in-isolate cache reduces D1 reads on cacheable portion; conservatively apply hit ratio
  const effectiveReadsPerUserDay = workerReqsPerDay * d1RowsReadPerReq * (1 - inIsolateCacheHitRatio * 0.65);
  const d1ReadAvail = Math.max(0, FREE_TIER_LIMITS.cloudflareD1Free.rowsReadPerDay * usableFactor - cronD1RowsRead);
  const d1ReadDau = Math.floor(d1ReadAvail / Math.max(effectiveReadsPerUserDay, 0.1));

  // Include ~4 D1 writes/day per active push subscriber (queue enqueue + update + log)
  const effectiveWritesPerUserDay = d1RowsWrittenPerDay + pushSubscriptionPct * 4;
  const d1WriteAvail = Math.max(0, FREE_TIER_LIMITS.cloudflareD1Free.rowsWrittenPerDay * usableFactor - cronD1RowsWritten);
  const d1WriteDau = Math.floor(d1WriteAvail / Math.max(effectiveWritesPerUserDay, 0.1));

  const storageAvailKb = Math.max(0, (FREE_TIER_LIMITS.cloudflareD1Free.maxDatabaseSizeMb * usableFactor - baseDbSizeMb) * 1024);
  const storageTotalUsers = Math.floor(storageAvailKb / Math.max(storageKbPerUser, 0.5));
  const storageDau = Math.floor(storageTotalUsers / mauToDauRatio);

  const bandwidthAvailKbMonth = FREE_TIER_LIMITS.vercelHobby.fastDataTransferGbPerMonth * 1024 * 1024 * usableFactor;
  const bandwidthDau = Math.floor(bandwidthAvailKbMonth / Math.max(vercelTransferKbPerDay * 30, 1));

  const edgeReqsAvailMonth = FREE_TIER_LIMITS.vercelHobby.edgeRequestsPerMonth * usableFactor;
  const vercelEdgeDau = Math.floor(edgeReqsAvailMonth / Math.max(vercelEdgeReqsPerDay * 30, 1));

  // Independent Push Notification Free Tier ceiling (40 pushes/tick * window ticks)
  const pushMaxMorningSimultaneous = Math.floor(360 * usableFactor + 1e-9);
  const pushMaxBeforeLessonSimultaneous = Math.floor(120 * usableFactor + 1e-9);
  const pushImpliedDauMorning = pushSubscriptionPct > 0
    ? Math.floor(pushMaxMorningSimultaneous / pushSubscriptionPct)
    : Infinity;

  const coreCapacities = {
    workerRequests: workerDau,
    d1RowsRead: d1ReadDau,
    d1RowsWritten: d1WriteDau,
    d1Storage: storageDau,
    vercelBandwidth: bandwidthDau,
    vercelEdgeRequests: vercelEdgeDau,
  };

  const sortedCore = Object.entries(coreCapacities).sort((a, b) => a[1] - b[1]);
  const [governingResource, maxCoreDau] = sortedCore[0];

  return {
    reservePct: Math.round(reserveRatio * 100),
    governingCoreResource: governingResource,
    maxCoreDau,
    estimatedMau: Math.floor(maxCoreDau * mauToDauRatio),
    perResourceDau: coreCapacities,
    pushFreeTierCeiling: {
      simultaneousMorningSubscribers: pushMaxMorningSimultaneous,
      simultaneousBeforeLessonSubscribers: pushMaxBeforeLessonSimultaneous,
      impliedDauAtPushPct: pushImpliedDauMorning,
      note: 'Governed by Workers Free 50 external subrequests/invocation (40 push/tick safety cap).',
    },
    cpuConstraint: {
      limitMsPerInvocation: 10,
      status: 'NOT_MEASURED_LOCALLY',
      note: 'Wall-clock Node 22 latency is not Cloudflare Worker V8 isolate CPU time; validate on staging.',
    },
  };
}

/**
 * @param {UserProfile} profile
 * @param {number[]} [dauLevels]
 * @param {number} [pushPct]
 */
export function evaluateScaleTable(profile, dauLevels = [100, 500, 1000, 2500, 5000, 10000, 20000, 50000], pushPct = 0.15) {
  return dauLevels.map((dau) => {
    const workerReqsDay = Math.round(dau * profile.workerReqsPerDay + BASELINE_CRON_DAILY.workerRequests);
    const d1ReadsDay = Math.round(
      dau * profile.workerReqsPerDay * profile.d1RowsReadPerReq * (1 - profile.inIsolateCacheHitRatio * 0.65) +
        BASELINE_CRON_DAILY.d1RowsRead
    );
    const d1WritesDay = Math.round(
      dau * (profile.d1RowsWrittenPerDay + pushPct * 4) + BASELINE_CRON_DAILY.d1RowsWritten
    );
    const vercelBandwidthGbMonth = Number(((dau * profile.vercelTransferKbPerDay * 30) / (1024 * 1024)).toFixed(2));
    const vercelEdgeReqsMonth = Math.round(dau * profile.vercelEdgeReqsPerDay * 30);
    const storageMb = Number((2.92 + (dau * 2.2 * profile.storageKbPerUser) / 1024).toFixed(2));
    const pushSubscribers = Math.round(dau * pushPct);

    const pct = {
      worker: Number(((workerReqsDay / FREE_TIER_LIMITS.cloudflareWorkersFree.requestsPerDay) * 100).toFixed(1)),
      d1Read: Number(((d1ReadsDay / FREE_TIER_LIMITS.cloudflareD1Free.rowsReadPerDay) * 100).toFixed(1)),
      d1Write: Number(((d1WritesDay / FREE_TIER_LIMITS.cloudflareD1Free.rowsWrittenPerDay) * 100).toFixed(1)),
      vercelBandwidth: Number(((vercelBandwidthGbMonth / FREE_TIER_LIMITS.vercelHobby.fastDataTransferGbPerMonth) * 100).toFixed(1)),
      vercelEdge: Number(((vercelEdgeReqsMonth / FREE_TIER_LIMITS.vercelHobby.edgeRequestsPerMonth) * 100).toFixed(1)),
      storage: Number(((storageMb / FREE_TIER_LIMITS.cloudflareD1Free.maxDatabaseSizeMb) * 100).toFixed(1)),
    };

    const fitsCoreFree = Object.values(pct).every((v) => v <= 100);
    const fitsPushMorningFree = pushSubscribers <= 360;
    const fitsPushLessonFree = pushSubscribers <= 120;

    return {
      dau,
      workerReqsDay,
      d1ReadsDay,
      d1WritesDay,
      vercelBandwidthGbMonth,
      vercelEdgeReqsMonth,
      storageMb,
      pushSubscribers,
      quotaUsagePct: pct,
      fitsCoreFree,
      fitsPushMorningFree,
      fitsPushLessonFree,
    };
  });
}

/**
 * Evaluates Vercel Hobby Edge Request (1M/mo) & Fast Data Transfer (100 GB/mo)
 * across 28-, 30-, and 31-day months, explicitly accounting for:
 * - Daily repeat opens / reloads (`vercelEdgeReqsPerDay` * `daysInMonth`)
 * - Monthly new installs (`newInstallMauPct` * MAU * 42 Edge reqs & 620 kB gz)
 * - Monthly SW releases (`swReleasesPerMonth` * MAU * `swChangedAssets` Edge reqs & 360 kB gz)
 *
 * @param {{
 *   daysInMonth: number;
 *   vercelEdgeReqsPerDay: number;
 *   vercelTransferKbPerDay: number;
 *   mauToDauRatio?: number;
 *   newInstallMauPct?: number;
 *   swReleasesPerMonth?: number;
 *   swChangedAssetsPerRelease?: number;
 *   reserveRatio?: number;
 * }} opts
 */
export function evaluateVercelMonthlyScenario(opts) {
  const {
    daysInMonth,
    vercelEdgeReqsPerDay,
    vercelTransferKbPerDay,
    mauToDauRatio = 2.2,
    newInstallMauPct = 0.05,
    swReleasesPerMonth = 2,
    swChangedAssetsPerRelease = 20,
    reserveRatio = 0,
  } = opts;
  const usable = 1 - reserveRatio;
  const edgeReqsPerDauMonth =
    vercelEdgeReqsPerDay * daysInMonth +
    mauToDauRatio * newInstallMauPct * 42 +
    mauToDauRatio * swReleasesPerMonth * swChangedAssetsPerRelease;
  const transferKbPerDauMonth =
    vercelTransferKbPerDay * daysInMonth +
    mauToDauRatio * newInstallMauPct * 620 +
    mauToDauRatio * swReleasesPerMonth * 360;
  const maxDauByEdge = Math.floor((FREE_TIER_LIMITS.vercelHobby.edgeRequestsPerMonth * usable) / edgeReqsPerDauMonth);
  const maxDauByBandwidth = Math.floor(
    (FREE_TIER_LIMITS.vercelHobby.fastDataTransferGbPerMonth * 1024 * 1024 * usable) / transferKbPerDauMonth
  );
  return {
    daysInMonth,
    reservePct: Math.round(reserveRatio * 100),
    swReleasesPerMonth,
    newInstallMauPct,
    edgeReqsPerDauMonth: Number(edgeReqsPerDauMonth.toFixed(1)),
    transferKbPerDauMonth: Number(transferKbPerDauMonth.toFixed(1)),
    maxDauByEdge,
    maxDauByBandwidth,
  };
}

/**
 * @param {string[]} argv
 * @returns {Record<string, string | boolean>}
 */
function parseCliArgs(argv) {
  /** @type {Record<string, string | boolean>} */
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token && token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        args[key] = true;
      } else {
        args[key] = next;
        i += 1;
      }
    }
  }
  return args;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseCliArgs(process.argv.slice(2));

  /** @type {Record<string, { profile: UserProfile; theoreticalMax: ReturnType<typeof calculateCapacity>; reserve20: ReturnType<typeof calculateCapacity>; reserve30: ReturnType<typeof calculateCapacity>; reserve50: ReturnType<typeof calculateCapacity> }>} */
  const profileSummaries = {};
  for (const [key, prof] of Object.entries(USER_PROFILES)) {
    profileSummaries[key] = {
      profile: prof,
      theoreticalMax: calculateCapacity({ ...prof, reserveRatio: 0 }),
      reserve20: calculateCapacity({ ...prof, reserveRatio: 0.2 }),
      reserve30: calculateCapacity({ ...prof, reserveRatio: 0.3 }),
      reserve50: calculateCapacity({ ...prof, reserveRatio: 0.5 }),
    };
  }

  const output = {
    generatedAt: new Date().toISOString(),
    disclaimer:
      'Synthetic capacity model grounded in local SQLite D1 measurements and dist/ gzip sizes. NOT live Cloudflare/Vercel production telemetry or billing proof.',
    limits: FREE_TIER_LIMITS,
    baselineCronDaily: BASELINE_CRON_DAILY,
    profiles: profileSummaries,
    vercelMonthlySensitivity: {
      steadyState28d: evaluateVercelMonthlyScenario({ daysInMonth: 28, vercelEdgeReqsPerDay: 3, vercelTransferKbPerDay: 65, newInstallMauPct: 0, swReleasesPerMonth: 0, reserveRatio: 0 }),
      steadyState30d: evaluateVercelMonthlyScenario({ daysInMonth: 30, vercelEdgeReqsPerDay: 3, vercelTransferKbPerDay: 65, newInstallMauPct: 0, swReleasesPerMonth: 0, reserveRatio: 0 }),
      steadyState31d: evaluateVercelMonthlyScenario({ daysInMonth: 31, vercelEdgeReqsPerDay: 3, vercelTransferKbPerDay: 65, newInstallMauPct: 0, swReleasesPerMonth: 0, reserveRatio: 0 }),
      mixedMonth31d_0pctReserve: evaluateVercelMonthlyScenario({ daysInMonth: 31, vercelEdgeReqsPerDay: 3, vercelTransferKbPerDay: 65, newInstallMauPct: 0.05, swReleasesPerMonth: 2, reserveRatio: 0 }),
      mixedMonth31d_30pctReserve: evaluateVercelMonthlyScenario({ daysInMonth: 31, vercelEdgeReqsPerDay: 3, vercelTransferKbPerDay: 65, newInstallMauPct: 0.05, swReleasesPerMonth: 2, reserveRatio: 0.3 }),
      mixedMonth31d_50pctReserve: evaluateVercelMonthlyScenario({ daysInMonth: 31, vercelEdgeReqsPerDay: 3, vercelTransferKbPerDay: 65, newInstallMauPct: 0.05, swReleasesPerMonth: 2, reserveRatio: 0.5 }),
    },
    typicalStudentScaleTable: evaluateScaleTable(USER_PROFILES.typical),
    customScenario: args.dau
      ? {
          dau: Number(args.dau),
          capacity: calculateCapacity({
            workerReqsPerDay: Number(args['req-per-user'] ?? USER_PROFILES.typical.workerReqsPerDay),
            d1RowsReadPerReq: Number(args['rows-read-per-req'] ?? USER_PROFILES.typical.d1RowsReadPerReq),
            d1RowsWrittenPerDay: Number(args['rows-written-per-user'] ?? USER_PROFILES.typical.d1RowsWrittenPerDay),
            inIsolateCacheHitRatio: Number(args['cache-hit-ratio'] ?? USER_PROFILES.typical.inIsolateCacheHitRatio),
            pushSubscriptionPct: Number(args['push-pct'] ?? 0.15),
            vercelTransferKbPerDay: Number(args['bandwidth-kb-per-user'] ?? USER_PROFILES.typical.vercelTransferKbPerDay),
            reserveRatio: Number(args.reserve ?? 0.3),
          }),
          utilizationAtDau: evaluateScaleTable(
            {
              ...USER_PROFILES.typical,
              workerReqsPerDay: Number(args['req-per-user'] ?? USER_PROFILES.typical.workerReqsPerDay),
              d1RowsReadPerReq: Number(args['rows-read-per-req'] ?? USER_PROFILES.typical.d1RowsReadPerReq),
              d1RowsWrittenPerDay: Number(args['rows-written-per-user'] ?? USER_PROFILES.typical.d1RowsWrittenPerDay),
              inIsolateCacheHitRatio: Number(args['cache-hit-ratio'] ?? USER_PROFILES.typical.inIsolateCacheHitRatio),
              vercelTransferKbPerDay: Number(args['bandwidth-kb-per-user'] ?? USER_PROFILES.typical.vercelTransferKbPerDay),
            },
            [Number(args.dau)],
            Number(args['push-pct'] ?? 0.15)
          )[0],
        }
      : null,
  };

  if (args.out) {
    const outPath = path.resolve(String(args.out));
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(output, null, 2));
    console.log(`Wrote ${outPath}`);
  } else if (args.json) {
    console.log(JSON.stringify(output, null, 2));
  } else {
    console.log('=== UNI SCHEDULE v5.0.0 — FREE TIER CAPACITY SUMMARY ($0/month) ===');
    for (const [k, s] of Object.entries(profileSummaries)) {
      console.log(
        `${k.padEnd(14)} | max=${String(s.theoreticalMax.maxCoreDau).padStart(6)} DAU (${s.theoreticalMax.governingCoreResource}) | 30% res=${String(s.reserve30.maxCoreDau).padStart(6)} DAU | 50% res=${String(s.reserve50.maxCoreDau).padStart(6)} DAU`
      );
    }
    console.log('\n=== TYPICAL STUDENT SCALE TABLE (15% push opt-in) ===');
    for (const r of output.typicalStudentScaleTable) {
      console.log(
        `DAU=${String(r.dau).padStart(5)} | Worker=${String(r.quotaUsagePct.worker).padStart(5)}% | D1-R=${String(r.quotaUsagePct.d1Read).padStart(5)}% | D1-W=${String(r.quotaUsagePct.d1Write).padStart(5)}% | V-BW=${String(r.quotaUsagePct.vercelBandwidth).padStart(5)}% | V-Edge=${String(r.quotaUsagePct.vercelEdge).padStart(5)}% | Core=${r.fitsCoreFree ? 'OK' : 'OVER'} | PushMorning=${r.fitsPushMorningFree ? 'OK' : 'OVER'}`
      );
    }
  }
}
