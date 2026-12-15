# UNI SCHEDULE v5.0.0 — FINAL PRODUCTION RELEASE PLAN

**Status:** `PREPARED — NOT AUTHORIZED FOR EXECUTION`  
**Prepared:** `2026-12-15`  
**Candidate:** `v5.0.0-rc.1` (`v5/release-candidate`, `SW42`)  
**Frozen Production Baseline:** `v4.4.2` (`a07777d79de0237aa612c121e30f8ec1362fe118`, `SW39`, `https://uni-schedule-opal.vercel.app`)  
**Contingency Hotfix:** `hotfix/v4.4.3-academic-2027` (`b25c37c96575b677b0d26c6544d71150af0c3436`)

> **Жорстке правило:** жоден крок цього плану НЕ виконується без окремої явної авторизації власника (Go/No-Go) після проходження фізичного тестування на iPhone (`PHYSICAL_IPHONE_STAGING_CHECKLIST.md`) та підтвердження прав на графічні асети.

---

## 1. Послідовність Production Cutover (12 етапів)

| Етап | Дія | Перевірка успішності (Gate) |
| --- | --- | --- |
| **1. Preflight квот та інфраструктури** | Перевірити залишок денних квот Cloudflare D1 (`rowsRead` < 60% від 5M, `rowsWritten` < 50% від 100k), Workers Free (`< 50%` від 100k req/day), Vercel Hobby, наявність секретів `TOKEN_PEPPER`, `VAPID_*`, `ADMIN_SECRET` (без розкриття значень). | Усі квоти у зеленій зоні; `main` == `a07777d`. |
| **2. Production D1 Backup** | Виконати `wrangler d1 export uni-schedule-db --remote --output=backups/prod-pre-v500-<ts>.sql` і перевірити ненульовий розмір та валідність SQL-дампу. | Локальний SQL-дамп збережено й перевірено. |
| **3. D1 Time Travel Bookmark** | Зафіксувати точний `wrangler d1 time-travel info uni-schedule-db` bookmark перед міграціями. | Bookmark ID записано в release log. |
| **4. Міграції `0012` та `0013`** | Застосувати адитивні міграції `wrangler d1 migrations apply uni-schedule-db --remote` (індекси, `group_name_norm`, `notification_delivery_queue`, shallow 3-UPDATE backfill). | Exit 0; `0` дублікатів `group_name_norm`; старий Worker `v4.4.2` продовжує працювати без помилок. |
| **5. Сумісний деплой Worker (`uni-schedule-api`)** | `wrangler deploy` із `workers/api` (`REQUIRE_TOKEN_PEPPER=true`, `MAX_PUSH_SUBREQUESTS_PER_TICK=40`, `ALLOWED_ORIGINS=https://uni-schedule-opal.vercel.app`, `crons=["*/5 * * * *"]`). | `GET /api/health` → `200`; `GET /api/releases` → `200`; `0` 5xx; старий Frontend `v4.4.2` працює сумісно. |
| **6. Імпорт 423 валідованих академічних подій (`U59`)** | Виконати офлайн-підготовлений idempotent SQL-пакет (`423` підтверджені події `1007`/`1006`; `2` `.doc` та `105` неоднозначних комірок залишаються в карантині). | `ІНА-35с` (`1007`) → 10 подій; `ФЕП-33с` (`1005`) → 14 подій; cross-faculty `1005`+`ІНА-35с` → 0 подій. |
| **7. Підготовка стабільної версії `v5.0.0`** | Підняти версію `5.0.0-rc.1` → `5.0.0` у `package.json`, `workers/api/package.json`, `releaseMeta.ts`, `releases.ts` (`published`), `CHANGELOG.md`; змерджити у `main` без force push; дочекатись зеленого GitHub Actions CI. | Green CI на `main`; `406/406`+ PASS. |
| **8. Frontend Production Deployment (`Vercel`)** | Деплой `main` у production (`https://uni-schedule-opal.vercel.app`). | HTTP 200; CSP із SHA-256 (`0` `'unsafe-inline'`); HSTS; `X-Frame-Options: DENY`. |
| **9. Service Worker Cutover (`SW39 → SW40`)** | Перевірити `/sw.js` (`CACHE_VERSION = 'v40-<sha256>'`) та `/precache-manifest.json`. | Активні вкладки `SW39` отримують банер оновлення, оновлюються після кліку (0 reload loops), дані збережено. |
| **10. Публікація GitHub Release `v5.0.0`** | Створити тег `v5.0.0` на фінальному `main` SHA та опублікувати GitHub Release `v5.0.0 — Final Architecture & Quality Release` (`Designed & Engineered by K96 Labs`). | Тег і Release відповідають production SHA. |
| **11. Post-Deployment Smoke & Monitoring** | Перевірити live `GET /api/health`, `/api/academic/calendar`, `/api/releases`, auth/devices, `X-Uni-Cache: HIT`, Worker `cpuTimeP50`, 5xx rate, D1 `rowsRead`/`rowsWritten` протягом перших 24 годин. | `0` 5xx, `cpuTimeP50 < 5 ms`, D1 reads/writes у межах Free Tier. |
| **12. Emergency Rollback Ready** | Тримати готовим rollback-артефакт `a07777d` UI + сумісний `SW41` (зібраний через `packageWorker.ts` із `CACHE_VERSION = 'v41'`; ніколи не повертати сирий `SW39`), попередню версію Worker (`wrangler rollback`) та D1 Time Travel bookmark. | Rollback виконується за < 5 хв без втрати даних користувачів. |

---

## 2. Матриця сумісності проміжних станів

| Проміжний стан | Сумісність | Обґрунтування |
| --- | --- | --- |
| **Old Worker (`v4.4.2`) + New D1 (`0012`+`0013`)** | **COMPATIBLE** | Міграції `0012` та `0013` строго адитивні (нові індекси, `notification_delivery_queue`, backfill `group_name_norm`); жодних `DROP`/`RENAME` колонок. |
| **New Worker (`v5.0.0`) + Old Frontend (`v4.4.2`)** | **COMPATIBLE** | Усі існуючі API-контракти (`/api/health`, `/api/schedule`, `/api/attendance/sync`, `/api/academic/calendar`, `/api/devices`, `/api/releases`) зворотно сумісні; нові маршрути (`/api/account/clear-synced-data`, `replaceDeviceId`) є адитивними. |
| **Rollback Frontend (`v4.4.2` UI + `SW41`) + New Worker (`v5.0.0`) + New D1** | **COMPATIBLE** | Rollback UI коректно працює з новим Worker/D1; `SW41` чисто замінює кеші `v40-*` без втрати `localStorage`. |

---

## 3. Умови негайного STOP та Rollback

Негайно зупинити cutover і виконати rollback, якщо виявлено будь-що з переліченого:
1. Будь-яка помилка під час `wrangler d1 migrations apply` або зростання 5xx > 1% на `uni-schedule-api`.
2. Перевищення D1 `rowsRead` > 85% або `rowsWritten` > 80% денного ліміту Free Tier.
3. Поломка завантаження розкладу або крос-факультетний витік академічних подій.
4. Reload loop Service Worker, білий екран при офлайн-запуску або втрата локальних даних користувача.
5. Помилка CSP, що блокує виконання застосунку в Safari / iOS PWA або Chrome.
