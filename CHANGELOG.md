# Changelog — Uni Schedule

Усі суттєві зміни проєкту фіксуються в цьому файлі.
*Designed & Engineered by K96 Labs · © 2026 K96 Labs. All rights reserved.*

---

## [5.2.0-rc.1] — Staging candidate

- Validate boot resources, retry failed offline launches and reuse verified cached assets.
- Reduce group lookup work and batch notification bookkeeping.
- [Нотатки до кандидата](docs/releases/v5.2.0-rc.1.md)

## [5.1.0] — Release preparation

- Attendance sync follows commit order. Offline academic updates use bounded batches.
- Public requests share in-flight work. Notification scheduling uses bounded queries and queue leases.
- Searchable sheets follow the visual viewport.
- SW46 uses a separate content revision. D1 migrations 0014–0016 are required.
- [Нотатки до випуску](docs/releases/v5.1.0.md)

## [5.0.0] — 2026-12-15 (Final Architecture & Quality Release — STABLE)

> **Статус:** Стабільний production-реліз (`v5.0.0`, `SW43`). Designed & Engineered by K96 Labs · © 2026 K96 Labs. All rights reserved.

### Product & Governance Finalization
- **V5-037 (Option C — Split Clear Actions):** розмежовано локальне очищення даних на пристрої («Очистити дані лише на цьому пристрої», без відправлення серверних tombstones) та глобальне очищення синхронізованих даних акаунта (`POST /api/account/clear-synced-data` із підтвердженням `ВИДАЛИТИ`, рекомендацією backup та монотонними серверними tombstones проти воскресіння застарілих офлайн-даних).
- **V5-063 (Device Management):** затверджено ліміт `MAX_ACTIVE_DEVICES_PER_USER = 10`, додано атомарну заміну пристрою (`replaceDeviceId`) на бекенді та компактний інтерфейс керування підключеними пристроями (`DevicesSection`) у Налаштуваннях.
- **V5-001 (Option B — Archived Releases):** відновлено історичні релізи `4.4.0` та `4.4.0.1` як архівні опубліковані записи (`publishedAt: 2026-12-03` за верифікованими Git-тегами) без повторних push-сповіщень.
- **V5-005 (Option A):** залишковий ризик warm-start frontend performance regression офіційно зафіксовано зі статусом `ACCEPTED_RISK`.
- **Service Worker Cutover (`SW40`):** ізольовано кеш-простір `v40-<sha256>` від production `v39` із підтримкою контрольованого `OLD → NEW → ROLLBACK`.
- **Legal, IP & Branding (`K96 Labs`):** додано `LICENSE` (Proprietary / All Rights Reserved), `COPYRIGHT.md`, `PRIVACY.md`, `TERMS.md`, `SECURITY.md`, `CONTRIBUTING.md`, оновлено `THIRD_PARTY_NOTICES.md`, `README.md` та компактну секцію «Про застосунок» (`AboutLegalSection`) у Налаштуваннях.

### Security & Hardening
- Hardened CSP in `vercel.json` with deterministic SHA-256 `script-src` hashes (`0` `'unsafe-inline'`), pinned `connect-src`, HSTS preload, `X-Frame-Options: DENY`, `Permissions-Policy`.
- Enforced fail-closed `TOKEN_PEPPER` (`REQUIRE_TOKEN_PEPPER=true`), Web Push endpoint allowlist & key length validation, admin `503` oracle elimination, and atomic `MAX_ACTIVE_DEVICES_PER_USER = 10`.
- Added strict cross-faculty academic isolation (`academicScope`), scoped `uni_schedule_academic_v2` client cache, and legacy `v1` cache quarantine.

### Performance & Free Tier Capacity (`$0/month`)
- Hybrid rate limiting: bounded in-isolate rate limiting for read-only `GET`s while preserving global D1 rate limiting on all non-GET (`POST`/`PUT`/`DELETE`), admin, and `force=1` routes + `503 DATABASE_UNAVAILABLE` fail-closed degradation.
- Bounded in-isolate public GET cache (`WeakMap<D1Database, Map>`) + complete public `Cache-Control` headers.
- Live staging verification confirmed Worker V8 `cpuTimeP50 = 1.807–1.825 ms` (vs production `v4.4.2` `11.244 ms`).
- Pinned `MAX_PUSH_SUBREQUESTS_PER_TICK = "40"` in `wrangler.toml` for Workers Free 50-subrequest safety.

### Database, Cron & Academic Integrity
- Migration `0012`: composite indexes for attendance pulls, active push scans, TTL retention pruning, and `group_name_norm`.
- Migration `0013`: durable time-bounded `notification_delivery_queue` (`*/5 * * * *`) and shallow 3-UPDATE `group_name_norm` backfill (SQLite/D1 stack-safe).
- Offline operator-only Word97 `.doc` academic importer validated (`423` confirmed events ready for authorized production backfill; 2 course-only `.doc` files and 105 ambiguous cells quarantined).
- Academic calendar 2027 rollover protection (`V5-016` / `V5-017`).

### Architecture, Toolchain & Quality
- Upgraded frontend/backend toolchain to Vite 8 (Rolldown), TypeScript 5.9.3, Wrangler 4, pinned Node `22.23.5` (`.nvmrc`) and `tsx@4.23.15`; `0` dependency advisories.
- Decomposed `App.tsx`, added `static-quality-gate.mjs`, full test/script typechecking (`tsconfig.test.json`), and Safe Migration (`Backup v3` + `RecoverySafeMode`, pending physical iPhone acceptance).

---

## [4.4.2] — 2026-12-07 (Current Production — Final Winter Polish)
- Production SHA: `a07777d79de0237aa612c121e30f8ec1362fe118`, Service Worker `v39`.
- Interactive native-like direct-manipulation bottom sheet swipe-to-dismiss gestures (physical iPhone accepted).
- Winter splash top decorations, bottom landscape alignment, and adaptive splash composition finalized.

## [4.4.1] — 2026-12-05
- Rollback baseline (`a256c52`, `SW36`) with Winter theme polish and schedule stability fixes.

## [4.4.0.1] — 2026-12-03 (Archived)
- Stabilization hotfix for Christmas Signature Edition (`4cc295d`).

## [4.4.0] — 2026-12-03 (Archived)
- Christmas Signature Edition (`0a1eaf5`) — seasonal theme engine & UI.

## [4.3.x] — 2026-11-29
- Academic Calendar & Winter Session (`0011_academic_calendar_session.sql`), release communication catalog (`0010`), parallel groups & electives support.

## [3.0.0] — 2026-11-19
- Initial Cloudflare Workers + D1 backend, multi-device sync, attendance sync, and Web Push infrastructure.
