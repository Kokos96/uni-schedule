# Wave 5B.5 — Owner Gate, 13.12.2026

Шість findings підтверджено як **VERIFIED_FIXED_LOCAL**, V5-005 залишається **PARTIALLY_FIXED**. Умов для беззастережного закриття Wave 5B.5 немає. Роботу зупинено на Owner Gate; production не змінювався.

## SHA та походження доказів

- Runtime implementation: `96c58c75a9f5f88b2a419fdf8f4858736dc4c416`.
- Acceptance/configuration checkpoint: `fef0c3a3c6c1c1a0ae5205eefaf7a18463bda501`.
- Гілка: `v5/wave5b5-architecture-performance-cleanup`.
- Фінальний checkpoint — commit із цим звітом; точний SHA наведено у відповіді власнику та доступний через `git rev-parse HEAD`. Commit не може містити власний SHA.

Core-матрицю виконано саме на `96c58c7`. Подальший `fef0c3a` не змінює runtime: додає два API benchmark-скрипти до test typecheck та прибирає одне невикористане оголошення `gId`. Конфігураційне виправлення окремо пройшло повний `typecheck:tests`. Не стверджуємо, що вся core-матриця повторно запускалась на `fef0c3a`.

## Статуси семи findings

| Finding | Статус | Зміни та докази |
|---|---|---|
| V5-005 | PARTIALLY_FIXED | Entry нижче 400 kB raw / 125 kB gzip; стабільні результати hooks. Причинне усунення історичної warm reload regression не доведене. |
| V5-014 | VERIFIED_FIXED_LOCAL | Backend `48ac987`, frontend `e0cb1ec`; lockfiles, clean installs, чотири audits без advisories, core та browser acceptance. |
| V5-038 | VERIFIED_FIXED_LOCAL | Чотири memoized hook results; calendar-транзакції поза replayable updater, атомарна навігація, перевірені lifecycle guards. `097612b`, `e38b95e`. |
| V5-049 | VERIFIED_FIXED_LOCAL | Підтверджена чистка props/CSS та 16 runtime exports; compatibility aliases збережено. `097612b`, `96c58c7`; точний manifest. |
| V5-050 | VERIFIED_FIXED_LOCAL | Актуальний TESTING.md, поведінкові browser drivers, незалежна перевірка assertions; вузькі source guards збережено для packaging/security контрактів. |
| V5-060 | VERIFIED_FIXED_LOCAL | Pure backup planner `de39dcf`, release lifecycle boundary `097612b`, корекції state ownership `e38b95e`; App 1253 → 939 LOC. |
| V5-064 | VERIFIED_FIXED_LOCAL | `bb40fb8` + `fef0c3a`: 108 релевантних tracked tests/scripts/configs, missing 0; check:all та CI запускають typecheck:tests. |

Original evidence, acceptance criteria й історичні remediation залишені у `defect-registry.json`. Незалежний read-only reviewer `/root/wave5b5_final_review` підтвердив шість локальних закриттів і partial для V5-005; blocking introduced defects не виявлено. Повний вердикт: [INDEPENDENT_WAVE5B5_REVIEW.md](INDEPENDENT_WAVE5B5_REVIEW.md).

## Regression та browser acceptance

Baseline `eafee081`: 388/388 PASS. Інтегрована core-матриця toolchain: 388/388 PASS. Фінальна core-матриця `96c58c7`: **305 frontend + 88 backend = 393/393 PASS**. Окремо **5/5** сценаріїв actual local Wrangler/D1/API/Cron: endpoint matrix та чотири runtime cases. Усі exit codes збережено у `benchmarks/w5b5/final-96/results.json`.

На цьому самому runtime пройшли clean root/API `npm ci`, frontend/API/test/script/config typechecks, static gate, production build, Wrangler dry-run і diff-check. Static gate перевірив **150 production source files, 0 violations**. Чотири dependency audits — root/API, full/runtime — **0 advisories**; це результати виконання 10.12, а не новий remote scan 13.12 чи гарантія від усіх уразливостей.

Фінальний збережений dist скопійовано побайтово; entry `index-DZ6O23qO.js` збігається з raw build log. Перевірено SHA256 файлів, CSP inline hashes, наявність усіх JS/CSS у precache та всіх додаткових illustration assets. SW revision залишається v39.

Усі сім browser runners для артефакту 96 мають PASS:

- Backup v3 export, offline Merge, idempotency, Replace, відсутність optional-settings leakage, offline reload.
- RecoverySafeMode до mount App: quota fault, retry, відновлення snapshot та очищення journal.
- Release deep links, seen state, SW messages, offline modal, CSP на mobile/desktop.
- PWA offline/lazy routes; synthetic update → repaired rollback → наступна активація; старі вкладки не перезавантажуються самовільно, старі lazy chunks доступні offline; settings, notes, deadlines, attendance збережено.
- Attendance: дві ізольовані synthetic identities, offline queue, acknowledgement; 100 конкурентних викликів → дві послідовні HTTP-хвилі.
- StrictMode calendar: дві швидкі мутації → чотири очікувані storage writes; Replace/Merge, стабільність hooks. Manual release unmount: 0 продовжень проти 1 у negative control без guard.
- Mobile 390/320, desktop 1366, touch snap-back/dismiss, Reduced Motion, Escape, День/Тиждень, theme cycling та відсутність горизонтального overflow.

Raw evidence: `benchmarks/w5b5/browser-96/`. Дані синтетичні, зовнішні API/provider requests заблоковано. Native iPhone/WebKit acceptance **NOT TESTED**; CDP touch — емуляція.

Harness failures (toast hover/race, reseeding, неправильна роль/ключ) відділено від дефектів застосунку; assertions не послаблювались. Реальний multi-tab SW дефект виправлено локально: старі assets зберігаються за live document leases. Rollback перевірено з **виправленим worker + історичним UI/manifest**, а не з незміненим історичним worker/deployment. Додатковий rollback waiting/reload сценарій мав intermittency; його усунення не заявляється.

## Architecture BEFORE/AFTER

| Метрика | Baseline | Final runtime |
|---|---:|---:|
| App.tsx LOC | 1253 | 939 |
| Production modules | 147 | 149 |
| Production source LOC | 40482 | 40357 |
| Runtime import cycles | 0 | 0 |

Pure `backupWritePlan` відділяє domain transformation від App journal/state/sync effects; journal записується перед змінами стану. `useReleaseCommunication` володіє catalog/deep-link/modal lifecycle. Domain hooks зберігають ownership persisted state і synchronization queues. Calendar використовує синхронний ref-backed transaction перед публікацією React state; navigation updater тепер чистий і атомарний.

App залишається composition root та координатором academic presentation/attendance adapters, а не переноситься цілком у God hook. Custom hook extraction не створює окремої render boundary: менше derived invalidations не означає доведене зменшення всіх App renders. Типовий syntactic AppSplash cycle є type-only; наступна cleanup delta не додала runtime import edges. Докладна responsibility/state/dependency map: [ARCHITECTURE_BEFORE_AFTER.md](ARCHITECTURE_BEFORE_AFTER.md).

## Видалення та coverage

У Wave 5B.5 не видалено файлів або dependencies. Прибрано невикористаний prop і 10 ignored inputs, аргумент, keyframes, 16 внутрішніх runtime exports, пов'язані type declarations/imports та невикористані test declarations. Тільки зайвий literal-SQL comment прибрано; annotation для реальної interpolation збережено. Short-circuit `hits.length > 1` не змінювали, бо він змінював би legacy fallback semantics.

Незалежний export scan: 251 tracked code files, 523 runtime bindings, 19 candidates; один dynamic false positive та два compatibility aliases збережено. Також збережено cn/clsx/tailwind-merge, release facade та favicon. Exact paths, commits, причини й rollback: [REMOVED_FILES_MANIFEST.md](REMOVED_FILES_MANIFEST.md).

**108 eligible tracked tests/scripts/configs, missing 0**; 62 frontend unit files і 5 browser drivers. Reviewer і coordinator знайшли два пропущені API benchmark-скрипти; `fef0c3a` включив їх і виправив unused binding. Strictness/assertions не послаблено. H01 lifecycle test незмінний baseline → 96; planner source checks переміщено разом з invariant без його видалення. Remote GitHub Actions **NOT TESTED**. Raw CLI logs мають вузький whitespace exception; source/config/test whitespace залишається enforced.

## Performance BEFORE/AFTER

| Збірка | Entry raw / gzip9, байти | Total JS, байти | CSS raw / gzip9, байти | Cold / warm / offline, ms |
|---|---:|---:|---:|---:|
| A | 555669 / 156145 | 1110921 | 81346 / 16027 | 610.5 / 496.7 / 501.8 |
| B | 413033 / 116462 | 1159812 | 81423 / 16320 | 604.0 / 480.3 / 475.2 |
| C | 389223 / 105289 | 1156143 | 78122 / 15929 | 599.3 / 496.7 / 461.1 |
| D | 390649 / 105745 | 1157137 | 78003 / 15891 | 673.3 / 528.9 / 510.0 |

| Збірка | Cold FCP, ms | HTTP GET / body bytes | Precache assets, байти |
|---|---:|---:|---:|
| A | 328 | 29 / 2461762 | 1405051 |
| B | 320 | 50 / 2394369 | 1454019 |
| C | 324 | 56 / 2379551 | 1447049 |
| D | 400 | 56 / 2383951 | 1447924 |

A/B/C — збережена primary counterbalanced серія 10.12, по три повтори. D — фінальний runtime 96, три повтори 13.12. Scripted fixture, HTTP1.1, viewport, Reduced Motion та API503 однакові, але це **різні execution batches**: статистичне або причинне покращення не заявляється. V5-005 залишається PARTIALLY_FIXED; warm reload regression не вважається доведено усуненою.

Entry target виконано. Gzip у таблиці — Python gzip9; Vite compressor дає інші числа. Історичний Vite5 raw display рахував UTF16 units, Vite8 — bytes; такі значення не порівнюються як однакова метрика. Initial body bytes включають SW install/precache, є uncompressed HTTP bodies, не CDN wire transfer. Final build: Vite **2.31 s**, повний npm/tsc/build wall **10.797 s**, один final build; попередні три build timings кожного A/B/C/D збережено окремо.

Median/min/max FCP, JS execution, heap, requests/bytes та precache: `performance-comparison-final.json`; raw містить long tasks, DOM mutations і first-use lazy latency. Heap без GC — не leak proof; ScriptDuration — execution, не isolated parse/eval чи CPU utilization. Hook driver показав derived recomputation 3 → 0, не full-App Profiler. Full motion imports збережено там, де механічний перехід міг би втратити layout/gesture features. Анімації/UX не прибирались заради benchmark.

## Registry, ризики та наступна дія

Canonical registry: **60 VERIFIED_FIXED_LOCAL / 4 PARTIALLY_FIXED / 0 OPEN із 64**. Усі summary aliases узгоджено з finding records. Залишаються V5-001 (historical drafts), V5-005 (performance), V5-037 (Clear All owner contract), V5-042 (RC SW cutover). Числовий cap10 лишається owner policy gate попри verified technical concurrency fix V5-063.

Нових canonical IDs не створено: multi-tab дефект належить V5-042, coverage gap — V5-064. Residuals: cache leases можуть утримувати кілька revisions, GC відбувається при наступній активації; repaired rollback/waiting reload limits; physical iOS/WebKit/remote CI/live D1 concurrency не перевірено; backend free-tier push capacity, at-least-once duplicates і queue retention збережено як ризики. Повного App memory/render profiling немає.

Production **v4.4.2 / SW39 / a07777d79de0237aa612c121e30f8ec1362fe118 — UNCHANGED**. Немає push, merge, deployment, remote migrations, повідомлень, видалення реальних даних, STRUM/H01/identity/version змін. Production readiness NOT READY; Safe Migration production BLOCKED.

Contingency `hotfix/v4.4.3-academic-2027` / `b25c37c96575b677b0d26c6544d71150af0c3436` збережено без публікації. Контрольні дати: 22.12 staging readiness review, 27.12 Go/No-Go, 01.01 date-bomb. Wave5C/U59 відкладено.

Рекомендована дія власника: розглянути шість локальних закриттів, зберегти V5-005 partial і визначити залишкове performance acceptance. Рекомендований майбутній scope Wave5B.6 — незалежна re-verification усіх 64 findings і release gates **лише після авторизації**. Wave5B.6/5C не розпочато. STOP на Owner Gate.
