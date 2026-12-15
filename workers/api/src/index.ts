import {
  handleGetAcademicCalendar,
  handleGetAcademicCompletions,
  handleGetAcademicSources,
  handleUpsertAcademicCompletions,
} from './routes/academic';
import { handleClearSyncedAccountData } from './routes/accountData';
import { handleGetAttendance, handleSyncAttendance } from './routes/attendance';
import {
  handleLinkDevice,
  handleListDevices,
  handleRegisterUser,
  handleRevokeDevice,
  handleRotateToken,
} from './routes/authDevices';
import { handleGetProfile, handleUpdateProfile } from './routes/profile';
import {
  handleDeletePushSubscription,
  handleGetNotificationPreferences,
  handleGetVapidPublicKey,
  handleListPushSubscriptions,
  handleUpdateNotificationPreferences,
  handleUpsertPushSubscription,
} from './routes/push';
import {
  handleAdminDispatchReleasePush,
  handleAdminPublishRelease,
  handleGetLatestRelease,
  handleGetReleaseByVersion,
  handleListReleases,
} from './routes/releases';
import {
  handleGetFaculties,
  handleGetGroups,
  handleGetSchedule,
  handleGetScheduleHistory,
  handleListUniversities,
} from './routes/universities';
import { INSTALLED_APP_VERSION } from '../../../src/data/releases';
import { runNotificationCron } from './push/scheduler';
import {
  authenticateRequest,
  checkInIsolateRateLimit,
  checkRateLimit,
  errorResponse,
  getClientIdentifier,
  isOriginAllowed,
  jsonResponse,
  resolveCorsHeaders,
} from './security';
import type { Env } from './types';

interface CachedPublicEntry {
  body: string;
  status: number;
  contentType: string;
  cacheControl: string;
  expiresAtMs: number;
}

interface InFlightPublicPayload {
  body: string;
  status: number;
  contentType: string;
  cacheControl: string | null;
}

interface InFlightPublicEntry {
  generation: number;
  promise: Promise<InFlightPublicPayload>;
}

const PUBLIC_CACHE_MAX_ENTRIES = 128;
const PUBLIC_CACHE_MAX_TTL_MS = 300_000;
const PUBLIC_INFLIGHT_MAX_ENTRIES = 64;
const publicResponseCacheByDb = new WeakMap<D1Database, Map<string, CachedPublicEntry>>();
const publicCacheGenerationByDb = new WeakMap<D1Database, number>();
const publicInFlightByDb = new WeakMap<D1Database, Map<string, InFlightPublicEntry>>();

function getDbCacheGeneration(db: D1Database): number {
  return publicCacheGenerationByDb.get(db) ?? 0;
}

function getDbInFlightMap(db: D1Database): Map<string, InFlightPublicEntry> {
  let map = publicInFlightByDb.get(db);
  if (!map) {
    map = new Map<string, InFlightPublicEntry>();
    publicInFlightByDb.set(db, map);
  }
  return map;
}

/** Clears the in-isolate public response cache and invalidates in-flight coalescing generation. */
export function clearPublicResponseCache(db?: D1Database): void {
  if (db) {
    publicResponseCacheByDb.delete(db);
    publicInFlightByDb.delete(db);
    publicCacheGenerationByDb.set(db, getDbCacheGeneration(db) + 1);
  }
}

function parsePublicMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 0;
  const lower = cacheControl.toLowerCase();
  if (!lower.includes('public') || lower.includes('no-store') || lower.includes('private')) {
    return 0;
  }
  const match = /max-age=(\d+)/i.exec(cacheControl);
  if (!match) return 0;
  const seconds = Number(match[1]);
  return Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
}

function getDbPublicCache(db: D1Database): Map<string, CachedPublicEntry> {
  let cache = publicResponseCacheByDb.get(db);
  if (!cache) {
    cache = new Map<string, CachedPublicEntry>();
    publicResponseCacheByDb.set(db, cache);
  }
  return cache;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const corsHeaders = resolveCorsHeaders(request, env);

    if (!isOriginAllowed(request, env)) {
      return errorResponse(
        'FORBIDDEN_ORIGIN',
        'Origin не дозволено політикою CORS',
        403,
        corsHeaders
      );
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (path === '/api/health') {
        if (request.method !== 'GET') {
          return jsonResponse(
            {
              error: {
                code: 'METHOD_NOT_ALLOWED',
                message: 'Метод не підтримується для цього маршруту.',
              },
            },
            405,
            corsHeaders,
            { Allow: 'GET' }
          );
        }
        try {
          const ping = await env.DB.prepare('SELECT 1 AS ok').first<{ ok: number }>();
          if (ping?.ok !== 1) {
            return errorResponse('DB_UNAVAILABLE', 'База даних недоступна', 503, corsHeaders);
          }
        } catch {
          return errorResponse('DB_UNAVAILABLE', 'База даних недоступна', 503, corsHeaders);
        }
        return jsonResponse(
          { ok: true, db: 'ok', service: 'uni-schedule-api', stage: 3, version: INSTALLED_APP_VERSION },
          200,
          corsHeaders
        );
      }

      const clientIp = getClientIdentifier(request);
      const isAdminRoute = path.startsWith('/api/admin/');
      const isWriteOrAuth =
        request.method !== 'GET' ||
        (path === '/api/schedule' && url.searchParams.get('force') === '1');
      const limitBucket = isAdminRoute
        ? `admin:${clientIp}`
        : `${isWriteOrAuth ? 'w' : 'r'}:${clientIp}`;

      let limit: { allowed: boolean; remaining: number; resetAt: number };
      if (isAdminRoute || isWriteOrAuth) {
        try {
          limit = await checkRateLimit(
            env.DB,
            limitBucket,
            isAdminRoute ? 10 : 20,
            isAdminRoute ? 900 : 60
          );
        } catch {
          return errorResponse(
            'DATABASE_UNAVAILABLE',
            'База даних тимчасово недоступна. Спробуйте пізніше.',
            503,
            corsHeaders
          );
        }
      } else {
        limit = checkInIsolateRateLimit(limitBucket, 60, 60);
      }

      if (!limit.allowed) {
        return jsonResponse(
          {
            error: {
              code: 'RATE_LIMITED',
              message: 'Забагато запитів. Спробуйте за хвилину.',
            },
          },
          429,
          corsHeaders,
          { 'Retry-After': String(Math.max(1, limit.resetAt - Math.floor(Date.now() / 1000))) }
        );
      }

      type RouteContext = {
        request: Request;
        url: URL;
        env: Env;
        corsHeaders: Record<string, string>;
        params: string[];
        auth?: Awaited<ReturnType<typeof authenticateRequest>>;
      };

      interface RouteDef {
        pattern: string | RegExp;
        methods: ReadonlyArray<'GET' | 'POST' | 'PUT' | 'DELETE'>;
        authRequired: boolean;
        handler: (ctx: RouteContext) => Promise<Response> | Response;
      }

      const routes: RouteDef[] = [
        {
          pattern: '/api/push/vapid-public-key',
          methods: ['GET'],
          authRequired: false,
          handler: ({ env: e, corsHeaders: ch }) => handleGetVapidPublicKey(e, ch),
        },
        {
          pattern: '/api/releases',
          methods: ['GET'],
          authRequired: false,
          handler: ({ env: e, corsHeaders: ch }) => handleListReleases(e, ch),
        },
        {
          pattern: '/api/releases/latest',
          methods: ['GET'],
          authRequired: false,
          handler: ({ env: e, corsHeaders: ch }) => handleGetLatestRelease(e, ch),
        },
        {
          pattern: /^\/api\/releases\/([a-z0-9._-]+)$/i,
          methods: ['GET'],
          authRequired: false,
          handler: ({ params, env: e, corsHeaders: ch }) =>
            handleGetReleaseByVersion(params[0]!, e, ch),
        },
        {
          pattern: '/api/admin/releases/publish',
          methods: ['POST'],
          authRequired: false,
          handler: ({ request: req, env: e, corsHeaders: ch }) =>
            handleAdminPublishRelease(req, e, ch),
        },
        {
          pattern: '/api/admin/releases/dispatch',
          methods: ['POST'],
          authRequired: false,
          handler: ({ request: req, env: e, corsHeaders: ch }) =>
            handleAdminDispatchReleasePush(req, e, ch),
        },
        {
          pattern: '/api/universities',
          methods: ['GET'],
          authRequired: false,
          handler: ({ env: e, corsHeaders: ch }) => handleListUniversities(e, ch),
        },
        {
          pattern: /^\/api\/universities\/([a-z0-9_-]+)\/faculties$/i,
          methods: ['GET'],
          authRequired: false,
          handler: ({ params, corsHeaders: ch }) => handleGetFaculties(params[0]!, ch),
        },
        {
          pattern: /^\/api\/universities\/([a-z0-9_-]+)\/groups$/i,
          methods: ['GET'],
          authRequired: false,
          handler: ({ params, url: u, env: e, corsHeaders: ch }) =>
            handleGetGroups(params[0]!, u, e, ch),
        },
        {
          pattern: '/api/schedule',
          methods: ['GET'],
          authRequired: false,
          handler: ({ url: u, env: e, corsHeaders: ch }) => handleGetSchedule(u, e, ch),
        },
        {
          pattern: '/api/schedule/history',
          methods: ['GET'],
          authRequired: false,
          handler: ({ url: u, env: e, corsHeaders: ch }) => handleGetScheduleHistory(u, e, ch),
        },
        {
          pattern: '/api/academic/calendar',
          methods: ['GET'],
          authRequired: false,
          handler: ({ url: u, env: e, corsHeaders: ch }) => handleGetAcademicCalendar(u, e, ch),
        },
        {
          pattern: '/api/academic/sources',
          methods: ['GET'],
          authRequired: false,
          handler: ({ url: u, env: e, corsHeaders: ch }) => handleGetAcademicSources(u, e, ch),
        },
        {
          pattern: '/api/academic/completions',
          methods: ['GET', 'PUT'],
          authRequired: true,
          handler: ({ request: req, auth, env: e, corsHeaders: ch }) =>
            req.method === 'GET'
              ? handleGetAcademicCompletions(auth!, e, ch)
              : handleUpsertAcademicCompletions(req, auth!, e, ch),
        },
        {
          pattern: '/api/account/clear-synced-data',
          methods: ['POST'],
          authRequired: true,
          handler: ({ request: req, auth, env: e, corsHeaders: ch }) =>
            handleClearSyncedAccountData(req, auth!, e, ch),
        },
        {
          pattern: '/api/auth/register',
          methods: ['POST'],
          authRequired: false,
          handler: ({ request: req, env: e, corsHeaders: ch }) =>
            handleRegisterUser(req, e, ch),
        },
        {
          pattern: '/api/devices',
          methods: ['GET'],
          authRequired: true,
          handler: ({ auth, env: e, corsHeaders: ch }) => handleListDevices(auth!, e, ch),
        },
        // Static /api/devices/link & /api/devices/rotate MUST precede /api/devices/:deviceId
        {
          pattern: '/api/devices/link',
          methods: ['POST'],
          authRequired: true,
          handler: ({ request: req, auth, env: e, corsHeaders: ch }) =>
            handleLinkDevice(req, auth!, e, ch),
        },
        {
          pattern: '/api/devices/rotate',
          methods: ['POST'],
          authRequired: true,
          handler: ({ auth, env: e, corsHeaders: ch }) => handleRotateToken(auth!, e, ch),
        },
        {
          pattern: /^\/api\/devices\/([a-zA-Z0-9-]+)$/,
          methods: ['DELETE'],
          authRequired: true,
          handler: ({ params, auth, env: e, corsHeaders: ch }) =>
            handleRevokeDevice(params[0]!, auth!, e, ch),
        },
        {
          pattern: '/api/profile',
          methods: ['GET', 'PUT'],
          authRequired: true,
          handler: ({ request: req, auth, env: e, corsHeaders: ch }) =>
            req.method === 'GET'
              ? handleGetProfile(auth!, e, ch)
              : handleUpdateProfile(req, auth!, e, ch),
        },
        {
          pattern: '/api/push/subscriptions',
          methods: ['GET', 'POST'],
          authRequired: true,
          handler: ({ request: req, auth, env: e, corsHeaders: ch }) =>
            req.method === 'GET'
              ? handleListPushSubscriptions(auth!, e, ch)
              : handleUpsertPushSubscription(req, auth!, e, ch),
        },
        {
          pattern: /^\/api\/push\/subscriptions\/([a-zA-Z0-9-]+)$/,
          methods: ['DELETE'],
          authRequired: true,
          handler: ({ params, auth, env: e, corsHeaders: ch }) =>
            handleDeletePushSubscription(params[0]!, auth!, e, ch),
        },
        {
          pattern: '/api/notifications/preferences',
          methods: ['GET', 'PUT'],
          authRequired: true,
          handler: ({ request: req, auth, env: e, corsHeaders: ch }) =>
            req.method === 'GET'
              ? handleGetNotificationPreferences(auth!, e, ch)
              : handleUpdateNotificationPreferences(req, auth!, e, ch),
        },
        {
          pattern: '/api/attendance',
          methods: ['GET'],
          authRequired: true,
          handler: ({ url: u, auth, env: e, corsHeaders: ch }) =>
            handleGetAttendance(u, auth!, e, ch),
        },
        {
          pattern: '/api/attendance/sync',
          methods: ['POST'],
          authRequired: true,
          handler: ({ request: req, auth, env: e, corsHeaders: ch }) =>
            handleSyncAttendance(req, auth!, e, ch),
        },
      ];

      let matchedRoute: RouteDef | null = null;
      let matchedParams: string[] = [];
      for (const route of routes) {
        if (typeof route.pattern === 'string') {
          if (path === route.pattern) {
            matchedRoute = route;
            break;
          }
        } else {
          const m = path.match(route.pattern);
          if (m) {
            matchedRoute = route;
            matchedParams = m.slice(1);
            break;
          }
        }
      }

      if (!matchedRoute) {
        return errorResponse('NOT_FOUND', 'Маршрут не знайдено', 404, corsHeaders);
      }

      if (!matchedRoute.methods.includes(request.method as 'GET' | 'POST' | 'PUT' | 'DELETE')) {
        return errorResponse(
          'METHOD_NOT_ALLOWED',
          `Метод ${request.method} не підтримується для ${path}`,
          405,
          corsHeaders,
          { Allow: matchedRoute.methods.join(', ') }
        );
      }

      let auth: Awaited<ReturnType<typeof authenticateRequest>> = null;
      if (matchedRoute.authRequired) {
        auth = await authenticateRequest(request, env);
        if (!auth) {
          return errorResponse(
            'UNAUTHORIZED',
            'Потрібен дійсний syncToken у заголовку Authorization: Bearer',
            401,
            corsHeaders
          );
        }
      }

      // Bounded in-isolate cache for strictly public, non-authenticated, non-force GET routes.
      // Only admin mutations or explicit schedule force-refresh invalidate public cached entries;
      // user-scoped writes (attendance, profile, register, push) must NOT flush shared public cache.
      if (
        (isAdminRoute && request.method !== 'GET') ||
        (path === '/api/schedule' && url.searchParams.get('force') === '1')
      ) {
        clearPublicResponseCache(env.DB);
      }

      const groupsTtlSec = Number(env.GROUPS_CACHE_TTL_SECONDS ?? '86400');
      const skipShortTtlGroups =
        path.endsWith('/groups') && Number.isFinite(groupsTtlSec) && groupsTtlSec <= 5;
      const isPublicCacheCandidate =
        request.method === 'GET' &&
        !matchedRoute.authRequired &&
        !isAdminRoute &&
        !skipShortTtlGroups &&
        !request.headers.get('Authorization') &&
        url.searchParams.get('force') !== '1';
      const cacheKey = isPublicCacheCandidate ? `${path}${url.search}` : null;

      if (cacheKey) {
        const dbCache = getDbPublicCache(env.DB);
        const cached = dbCache.get(cacheKey);
        if (cached && cached.expiresAtMs > Date.now()) {
          return new Response(cached.body, {
            status: cached.status,
            headers: {
              'Content-Type': cached.contentType,
              'X-Content-Type-Options': 'nosniff',
              'Referrer-Policy': 'no-referrer',
              'Cache-Control': cached.cacheControl,
              'X-Uni-Cache': 'HIT',
              ...corsHeaders,
            },
          });
        }
        if (cached) {
          dbCache.delete(cacheKey);
        }

        // OMEGA-003: In-isolate singleflight coalescing for identical public GET requests.
        // Preserves per-request CORS, never coalesces authenticated/admin/force requests,
        // never caches non-200 responses, and guards against mid-flight cache invalidation.
        const inFlightMap = getDbInFlightMap(env.DB);
        const currentGen = getDbCacheGeneration(env.DB);
        const existingInFlight = inFlightMap.get(cacheKey);
        if (existingInFlight && existingInFlight.generation === currentGen) {
          const payload = await existingInFlight.promise;
          return new Response(payload.body, {
            status: payload.status,
            headers: {
              'Content-Type': payload.contentType,
              'X-Content-Type-Options': 'nosniff',
              'Referrer-Policy': 'no-referrer',
              ...(payload.cacheControl ? { 'Cache-Control': payload.cacheControl } : {}),
              'X-Uni-Cache': 'COALESCE',
              ...corsHeaders,
            },
          });
        }

        if (inFlightMap.size < PUBLIC_INFLIGHT_MAX_ENTRIES) {
          const leaderPromise: Promise<InFlightPublicPayload> = (async () => {
            const leaderRes = await matchedRoute.handler({
              request,
              url,
              env,
              corsHeaders,
              params: matchedParams,
              auth,
            });
            const bodyText = await leaderRes.text();
            const cc = leaderRes.headers.get('Cache-Control');
            const contentType =
              leaderRes.headers.get('Content-Type') ?? 'application/json; charset=utf-8';

            if (leaderRes.status === 200 && getDbCacheGeneration(env.DB) === currentGen) {
              const maxAgeSec = parsePublicMaxAgeSeconds(cc);
              if (maxAgeSec > 0 && cc) {
                const skipFreshScheduleWrite =
                  path === '/api/schedule' && bodyText.includes('"cacheHit":false');
                if (!skipFreshScheduleWrite) {
                  const targetCache = getDbPublicCache(env.DB);
                  if (targetCache.size >= PUBLIC_CACHE_MAX_ENTRIES) {
                    const nowMs = Date.now();
                    for (const [k, v] of targetCache.entries()) {
                      if (v.expiresAtMs <= nowMs) targetCache.delete(k);
                    }
                    if (targetCache.size >= PUBLIC_CACHE_MAX_ENTRIES) {
                      const oldestKey = targetCache.keys().next().value;
                      if (oldestKey !== undefined) targetCache.delete(oldestKey);
                    }
                  }
                  const ttlMs = Math.min(maxAgeSec * 1000, PUBLIC_CACHE_MAX_TTL_MS);
                  targetCache.set(cacheKey, {
                    body: bodyText,
                    status: leaderRes.status,
                    contentType,
                    cacheControl: cc,
                    expiresAtMs: Date.now() + ttlMs,
                  });
                }
              }
            }

            return {
              body: bodyText,
              status: leaderRes.status,
              contentType,
              cacheControl: cc,
            };
          })();

          const entry: InFlightPublicEntry = { generation: currentGen, promise: leaderPromise };
          inFlightMap.set(cacheKey, entry);

          try {
            const payload = await leaderPromise;
            return new Response(payload.body, {
              status: payload.status,
              headers: {
                'Content-Type': payload.contentType,
                'X-Content-Type-Options': 'nosniff',
                'Referrer-Policy': 'no-referrer',
                ...(payload.cacheControl ? { 'Cache-Control': payload.cacheControl } : {}),
                'X-Uni-Cache': 'MISS',
                ...corsHeaders,
              },
            });
          } finally {
            if (inFlightMap.get(cacheKey) === entry) {
              inFlightMap.delete(cacheKey);
            }
          }
        }
      }

      const response = await matchedRoute.handler({
        request,
        url,
        env,
        corsHeaders,
        params: matchedParams,
        auth,
      });

      return response;
    } catch (err) {
      // V5-032: Emit sanitized structured error log without leaking internal SQL/stack to clients
      console.error(
        JSON.stringify({
          event: 'api_unhandled_error',
          method: request.method,
          path,
          error:
            err instanceof Error
              ? `${err.name}: ${err.message.slice(0, 160)}`
              : 'Unknown error',
        })
      );
      return errorResponse(
        'INTERNAL_ERROR',
        'Внутрішня помилка сервера',
        500,
        corsHeaders
      );
    }
  },

  async scheduled(
    event: ScheduledEvent,
    env: Env,
    ctx: ExecutionContext
  ): Promise<void> {
    const nowUtc = new Date(event.scheduledTime || Date.now());
    ctx.waitUntil(runNotificationCron(env, nowUtc));
  },
};
