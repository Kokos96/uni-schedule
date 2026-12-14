# UNI SCHEDULE v5.0.0 — FREE TIER OPTIMIZATION BEFORE / AFTER (`FREE_TIER_OPTIMIZATION_BEFORE_AFTER.md`)

- **Date:** `2026-12-15`
- **Branch:** `v5/free-tier-capacity-optimization`
- **BEFORE Baseline SHA:** `3cc5beed4ef2d6fc11f73285a54b3022069146e0` (`free-tier-before.json`)
- **AFTER Runtime SHA:** `0e078fc` (post-review fix on `df99213f420bec87c0cfd4b34d78d10a4ff3bcd3`, `free-tier-after.json`)

---

## 1. Summary of Confirmed Bottlenecks Fixed (Cycle 1 — Single Minimal Cycle)

| # | Bottleneck | Root Cause | Minimal Safe Fix | Files Changed |
|---|---|---|---|---|
| **OPT-1** | **D1 Write Amplification on Read-Only GETs** | `workers/api/src/index.ts` executed `checkRateLimit(env.DB, ...)` (`INSERT ... ON CONFLICT DO UPDATE` into `rate_limit_buckets`) on every `GET` request — burning 1–2 D1 rows written per read against the 100k/day Free cap AND causing D1 outage to throw `500` before route `503` handlers ran. | Added bounded in-isolate fixed-window rate limiter (`checkInIsolateRateLimit`, max 4,096 keys, 60 req/60s, `429` + `Retry-After`) for read-only `GET`s. Kept **100% global D1 rate limiting** on all non-GET (`POST`/`PUT`/`DELETE`), `/api/admin/*`, and `GET /api/schedule?force=1` routes (failing closed with `503 DATABASE_UNAVAILABLE` if D1 throws). | `workers/api/src/security.ts`, `workers/api/src/index.ts` |
| **OPT-2** | **Shared Group Cache Stampede on D1** | All students in the same group (`ФЕП-33с`, `ІНА-35с`) executed redundant D1 queries for identical public payloads during morning rush (`caches.default` is a no-op on `*.workers.dev`). | Added strictly-scoped bounded in-isolate public GET cache (`WeakMap<D1Database, Map>`, max 128 entries, TTL ≤ 300s) ONLY for unauthenticated, non-`force=1`, non-admin `GET` `200` responses with explicit `Cache-Control: public, max-age=N`. Never caches `Authorization`, `no-store`, `private`, `invalid_scope`, or fresh `cacheHit: false` schedule writes. Auto-invalidated ONLY on admin mutations or `GET /api/schedule?force=1` (user-scoped writes never flush public cache). | `workers/api/src/index.ts` |
| **OPT-3** | **Missing Public `Cache-Control` on Static/Shared Endpoints** | `/api/universities`, `/api/universities/:id/faculties`, `/api/push/vapid-public-key`, and fresh non-`force` `/api/schedule` defaulted to `Cache-Control: no-store`. | Added `public, max-age=3600` on static catalog/VAPID public key endpoints and `public, max-age=300` on fresh non-`force` `/api/schedule`. Stale/error/`force=1` responses remain `no-store`. | `workers/api/src/routes/universities.ts`, `workers/api/src/routes/push.ts` |
| **OPT-4** | **Free Tier Push Subrequest Crash Risk** | `MAX_PUSH_SUBREQUESTS_PER_TICK` was unset in `wrangler.toml`, defaulting to `900` vs Workers Free hard limit of `50` external subrequests/invocation. | Pinned `MAX_PUSH_SUBREQUESTS_PER_TICK = "40"` in `[vars]` and `[env.staging.vars]` (40 push + 10 headroom). | `workers/api/wrangler.toml` |

---

## 2. Matched BEFORE vs AFTER Measurements

### Per-Endpoint D1 & Cache Impact

| Endpoint | BEFORE `Cache-Control` | AFTER `Cache-Control` | BEFORE D1 (R / W) | AFTER D1 (R / W) | Delta |
|---|---|---|---|---|---|
| `GET /api/releases` (cold) | `public, max-age=300` | `public, max-age=300` | `1 / 1` | **`1 / 0`** | **−100% writes** |
| `GET /api/releases` (warm) | `public, max-age=300` | `public, max-age=300` | `1 / 1` | **`0 / 0`** | **−100% R & W** |
| `GET /api/universities` | `no-store` | **`public, max-age=3600`** | `1 / 1` | **`1 / 0`** (0/0 warm) | **−100% writes** |
| `GET /api/universities/lnu/faculties` | `no-store` | **`public, max-age=3600`** | `0 / 1` | **`0 / 0`** | **−100% writes** |
| `GET /api/push/vapid-public-key` | `no-store` | **`public, max-age=3600`** | `0 / 1` | **`0 / 0`** | **−100% writes** |
| `GET /api/schedule` (cold) | `no-store` | **`public, max-age=300`** | `2 / 1` | **`2 / 0`** | **−100% writes** |
| `GET /api/schedule` (warm) | `no-store` | **`public, max-age=300`** | `2 / 1` | **`0 / 0`** | **−100% R & W** |
| `GET /api/academic/calendar` (cold) | `public, max-age=300` | `public, max-age=300` | `4 / 1` | **`4 / 0`** | **−100% writes** |
| `GET /api/academic/calendar` (warm) | `public, max-age=300` | `public, max-age=300` | `4 / 1` | **`0 / 0`** | **−100% R & W** |
| `GET /api/profile` (throttled) | `no-store` | `no-store` | `2 / 1` | **`2 / 0`** | **−100% writes** |
| `POST /api/attendance/sync` (write) | `no-store` | `no-store` | `2 / 1..4` | `2 / 1..4` | Unchanged (D1 RL kept) |

### 500-Concurrent Stampede Impact

| Scenario | BEFORE D1 Reads | AFTER D1 Reads | BEFORE D1 Writes | AFTER D1 Writes | BEFORE P95 | AFTER P95 |
|---|---:|---:|---:|---:|---:|---:|
| `morningScheduleStampede (c=500)` | `1,000` | **`0` (−100%)** | `500` | **`0` (−100%)** | `272.38 ms` | **`98.23 ms` (−64%)** |
| `massSessionSwitch (c=500)` | `2,000` | **`0` (−100%)** | `500` | **`0` (−100%)** | `184.87 ms` | **`49.58 ms` (−73%)** |

---

## 3. Security & Data Integrity Verification
- **Authentication / Authorization / IDOR:** Unchanged. Any request with `Authorization` header bypasses public cache completely (`freeTierOptimization.test.ts`).
- **Faculty Isolation (U59):** Cache key includes full `pathname + search` (`universityId`, `facultyId`, `group`, `scopeVersion`); `invalid_scope` returns `Cache-Control: no-store` and is NEVER cached (`freeTierOptimization.test.ts`).
- **CORS:** Per-request `corsHeaders` (`Access-Control-Allow-Origin`, `Vary: Origin`) are re-applied on every cache HIT.
- **Rate Limiting Trade-off (Honest Disclosure):** Read-only `GET` rate limiting (including authenticated `GET`s) is now per-Worker-isolate (`60 req/min/IP`) rather than globally coordinated across PoPs. All state-mutating (`POST`/`PUT`/`DELETE`), admin, and `force=1` upstream-refresh routes remain **100% globally D1 rate-limited**.
- **Regression Verification:** `npm run check:all` PASS (`307/307` frontend + `93/93` backend = **`400/400 PASS`**, `152` static gate files `0` violations, `typecheck` + `typecheck:tests` + `typecheck:api` PASS, Vite build PASS `392.02 kB` raw / `107.91 kB` gzip) + Python importer **`4/4 PASS`** + `git diff --check` PASS.
