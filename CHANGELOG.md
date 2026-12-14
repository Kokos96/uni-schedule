# Changelog — Uni Schedule

Усі суттєві зміни проєкту фіксуються в цьому файлі.

## [5.0.0] — Unreleased (Final Architecture & Quality Release — Pre-Release Preparation)

### Security & Hardening
- Hardened CSP in `vercel.json` with deterministic SHA-256 `script-src` hashes (`0` `'unsafe-inline'`), pinned `connect-src`, HSTS preload, `X-Frame-Options: DENY`, `Permissions-Policy`.
- Enforced fail-closed `TOKEN_PEPPER` (`REQUIRE_TOKEN_PEPPER=true`), Web Push endpoint allowlist & key length validation, admin `503` oracle elimination, and atomic `MAX_ACTIVE_DEVICES_PER_USER = 10`.
- Added strict cross-faculty academic isolation (`academicScope`), scoped `uni_schedule_academic_v2` client cache, and legacy `v1` cache quarantine.

### Performance & Free Tier Capacity (`$0/month`)
- Hybrid rate limiting: bounded in-isolate rate limiting for read-only `GET`s (`-100%` D1 writes on read traffic) while preserving global D1 rate limiting on all non-GET (`POST`/`PUT`/`DELETE`), admin, and `force=1` routes + `503 DATABASE_UNAVAILABLE` fail-closed degradation.
- Bounded in-isolate public GET cache (`WeakMap<D1Database, Map>`) + complete public `Cache-Control` headers (`-100%` warm D1 reads on shared group stampedes; preserved across user writes).
- Live staging verification confirmed Worker V8 `cpuTimeP50 = 1.825 ms` (**−83.8%** vs production `v4.4.2` `11.244 ms`).
- Pinned `MAX_PUSH_SUBREQUESTS_PER_TICK = "40"` in `wrangler.toml` for Workers Free 50-subrequest safety.

### Database, Cron & Academic Integrity
- Migration `0012`: composite indexes for attendance pulls, active push scans, TTL retention pruning, and `group_name_norm`.
- Migration `0013`: durable time-bounded `notification_delivery_queue` (`*/5 * * * *` zero starvation + max-lateness expiration) and shallow 3-UPDATE `group_name_norm` backfill (SQLite/D1 stack-safe).
- Offline operator-only Word97 `.doc` academic importer validated (`423` new events across `1007`/`1006`; 2 course-only `.doc` files and 105 ambiguous cells safely quarantined).
- Academic calendar 2027 rollover protection (`V5-016` / `V5-017`).

### Architecture, Toolchain & Quality
- Upgraded frontend/backend toolchain to Vite 8 (Rolldown), TypeScript 5.9.3, Wrangler 4, pinned Node `22.23.5` (`.nvmrc`) and `tsx@4.23.15`; `0` dependency advisories.
- Decomposed `App.tsx`, added `static-quality-gate.mjs` (`152` files, `0` violations), full test/script typechecking (`tsconfig.test.json`), and `400/400` automated tests + `4/4` Python importer tests.
- Service Worker `public/sw.js` enhanced with `SHA-256` precache verification and live-tab asset cache leases (`ASSET_CLIENTS_URL`).
- Safe Migration (Backup v3 + `RecoverySafeMode`) integrated locally (**PENDING physical iPhone acceptance**).

---

## [4.4.2] — 2026-12-07 (Current Production — Final Winter Polish)
- Production SHA: `a07777d79de0237aa612c121e30f8ec1362fe118`, Service Worker `v39`.
- Interactive native-like direct-manipulation bottom sheet swipe-to-dismiss gestures (physical iPhone accepted).
- Winter splash top decorations, bottom landscape alignment, and adaptive splash composition finalized.

## [4.4.1] — 2026-12-05
- Rollback baseline (`a256c52`, `SW36`) with Winter theme polish and schedule stability fixes.

## [4.3.x] — 2026-11-29
- Academic Calendar & Winter Session (`0011_academic_calendar_session.sql`), release communication catalog (`0010`), parallel groups & electives support.

## [3.0.0] — 2026-11-19
- Initial Cloudflare Workers + D1 backend, multi-device sync, attendance sync, and Web Push infrastructure.
