# UNI SCHEDULE v5.0.0 — WAVE 5B.4 ACCEPTANCE & WAVE 5B.5 — FINAL ARCHITECTURE REFACTORING, PERFORMANCE, CLEANUP & TOOLCHAIN INTEGRATION

## 0. OWNER DECISION

Умовно приймаємо локальні результати Wave 5B.4.

Актуальний baseline:

- Total findings: 64.
- VERIFIED_FIXED_LOCAL: 54.
- PARTIALLY_FIXED: 9.
- OPEN: 1.
- REOPENED: 0.
- FIXED_LOCAL_AWAITING_REVERIFICATION: 0.
- Total unresolved: 10.
- P0: 0.
- P1: 1.
- P2: 5.
- P3: 4.
- Frontend tests: 300/300 PASS.
- Backend tests: 88/88 PASS.
- Total tests: 388/388 PASS.
- Main JS: 401.63 kB raw / 117.30 kB gzip.

Production readiness: NOT READY.

Safe Migration: BLOCKED FOR PRODUCTION.

Дозволяю:

1. Wave 5B.5 — Architecture, Performance & Cleanup.
2. Контрольовану локальну інтеграцію обох перевірених toolchain-кандидатів.
3. Завершення V5-014 та V5-064.
4. Локальні regression fixes у межах авторизованого scope.

Не дозволяю production/staging deployment, remote migrations, інфраструктурні видалення або автоматичний початок наступного пакета.

## 1. SESSION RECOVERY & FROZEN CHECKPOINTS

Production:

- v4.4.2 / SW39.
- a07777d79de0237aa612c121e30f8ec1362fe118.

Wave 5:

- 82145a00fb90a11b0516b85cdf201042d6c7f01a.

Wave 5B.1:

- 5d639e150cc3eb5406b079efb0a4cbfffedd94fb.

Wave 5B.3:

- 8bfb14a790c56a1801088a5144f2ec3df0fd6d49.

Wave 5B.2:

- 320382c825470c44af976360f5780829e8311d20.

Wave 5B.4:

- Branch: v5/wave5b4-security-ci-toolchain.
- HEAD: eafee081e94b2b2af34f129be1d631aef0157352.
- Audited implementation: da8c8534dd1d91e3cea16d636794f5157c283112.

Backend toolchain candidate:

- v5/toolchain-backend-wrangler.
- 9bb532d7147c8091c8ab28c2f50130e5565bdf94.

Frontend toolchain candidate:

- v5/toolchain-frontend-vite8.
- 29a4eee63f0126b519f7cb7aad9ef713150333ea.

Original isolated toolchain candidate:

- cff096ac6915c18e6c29803548697cd9d254e390.
- Зберегти історично; не інтегрувати стару гілку цілком.

Contingency hotfix:

- hotfix/v4.4.3-academic-2027.
- b25c37c96575b677b0d26c6544d71150af0c3436.
- Previous checkpoint 4808683.

Прочитай docs/v5/:

- MASTER_PLAN.md.
- WAVE5B_MASTER_PLAN.md.
- V500_PROGRESS.md.
- SESSION_CHECKPOINT.md.
- WAVE5B4_REPORT.md.
- WAVE5B4_TEST_RESULTS.md.
- TOOLCHAIN_UPGRADE_DECISION.md.
- TOOLCHAIN_REPRODUCIBILITY_REPORT.md.
- DEPENDENCY_AUDIT.md.
- INDEPENDENT_ARCHITECTURE_REPORT.md.
- INDEPENDENT_PERFORMANCE_REPORT.md.
- DEAD_CODE_REAUDIT.md.
- REFACTORING_REPORT.md.
- CLEANUP_INVENTORY.md.
- OWNER_CLEANUP_APPROVAL_LIST.md.
- RISK_REGISTER.md.
- defect-registry.json.

Перевір Git refs, ancestry, working tree, frozen checkpoints, untracked files та worktrees.

Створи локальну гілку:

v5/wave5b5-architecture-performance-cleanup

База:

eafee081e94b2b2af34f129be1d631aef0157352.

Не втрачати виправлення попередніх пакетів.

## 2. BASELINE VERIFICATION

Перед змінами підтвердити:

- Node v22.23.5.
- Pinned tsx v4.23.15.
- Clean npm ci у root та workers/api.
- 300 frontend tests.
- 88 backend tests.
- 388 total tests.
- Frontend/backend typecheck.
- Test typecheck.
- Static quality gate.
- Build.
- Git diff check.

Зберегти фактичні exit codes та raw logs.

Перевірити, що docs-only commit eafee081 не змінив audited implementation da8c853.

Не приховувати baseline failures.

## 3. W5B5-A — CONTROLLED TOOLCHAIN INTEGRATION (V5-014)

Інтеграцію обох кандидатів дозволено виключно локально.

Не виконувати blind merge.

Спочатку перевірити ancestry обох кандидатів, усі dependency changes, lockfiles, source/config changes та можливі конфлікти з актуальним checkpoint.

### A1. Backend integration

Candidate:

9bb532d7147c8091c8ab28c2f50130e5565bdf94.

За Wave 5B.4:

- Wrangler ^4.172.1.
- Cloudflare Workers types ^5.20261208.1.
- 0 npm audit advisories.
- 88/88 backend tests PASS.
- Wrangler deploy --dry-run PASS.

Перенести тільки перевірені необхідні зміни.

Зберегти compatibility_date, production/staging bindings, D1 identifiers та existing API contracts.

Перевірити:

- Clean npm ci.
- Backend typecheck.
- Full backend tests.
- Local Workers runtime, якщо доступно.
- Wrangler dry-run.
- D1 migrations 0001–0013.
- Populated database upgrade.
- Durable Cron delivery queue.
- Web Push.
- API error semantics.
- Device registration concurrency.
- Authentication and ownership isolation.

Створити окремий локальний commit та checkpoint.

У разі regression зупинити інтеграцію або безпечно ізолювати невдалий кандидат. Не виконувати destructive reset.

### A2. Frontend integration

Candidate:

29a4eee63f0126b519f7cb7aad9ef713150333ea.

За Wave 5B.4:

- Vite ^8.4.2.
- React plugin ^6.3.1.
- esbuild ^0.28.2.
- Rolldown-compatible manualChunks.
- 0 npm audit advisories.
- 300/300 frontend tests PASS.
- Build 389.22 kB raw / 106.82 kB gzip.

Перенести лише необхідні перевірені зміни.

Особливо перевірити diff h01UpdateBannerLifecycle.test.ts, який змінювався під час адаптації Vite 8.

Не приймати test alignment як автоматично правильний.

Переконатися, що assertion відповідає behavioral contract та не приховує PWA regression.

Перевірити:

- Clean npm ci.
- Typecheck.
- Production build.
- Lazy imports.
- SW precache manifest.
- CSP hashes у всіх релевантних build artifacts.
- Offline fallback.
- First installation.
- Update and rollback.
- Multiple tabs.
- RecoverySafeMode.
- Backup Merge/Replace.
- Release deep links.
- Christmas splash.
- Mobile/desktop UI.

Створити окремий commit.

### A3. Combined integration acceptance

Після інтеграції обох кандидатів виконати повну regression matrix на одному точному інтегрованому SHA.

Не об'єднувати PASS із різних гілок як доказ combined compatibility.

Повторити:

- Root npm audit --json.
- API npm audit --json.
- Production runtime audit.
- Full unit/backend tests.
- All typechecks.
- Static gate.
- Build.
- Wrangler dry-run.
- Local browser E2E.
- Local migration verification.
- CSP artifact verification.
- Git diff check.

Зафіксувати raw evidence.

V5-014 може бути VERIFIED_FIXED_LOCAL лише якщо виправлення інтегровано в актуальний кандидат і незалежно перевірено.

Не обіцяти відсутність усіх можливих вразливостей на основі npm audit.

## 4. AUTHORIZED REMEDIATION SCOPE

Основні findings:

- V5-005 — frontend performance.
- V5-038 — architecture and component responsibilities.
- V5-049 — remaining dead code.
- V5-050 — test/documentation hygiene.
- V5-060 — App.tsx God component.

Додатково:

- V5-014 — approved local toolchain integration.
- V5-064 — complete test/config typechecking.

Також перевірити дві reviewer notes:

- Зайвий sql-safe-clause comment у push.ts.
- Short-circuit при hits.length > 1 у universities.ts.

Не видаляти security annotation, доки не підтверджено, що вона справді зайва.

Не змінювати неоднозначні group resolution semantics лише заради оптимізації.

Для кожного finding:

1. Відновити original evidence.
2. Визначити фактичний стан після інтеграції toolchain.
3. Обґрунтувати remediation.
4. Створити behavioral regression tests, якщо можливо.
5. Реалізувати зміни.
6. Перевірити суміжні сценарії.
7. Зафіксувати local commit.
8. Отримати незалежне review.
9. Оновити canonical registry.

## 5. W5B5-B — ARCHITECTURAL REFACTORING (V5-038 / V5-060)

Wave 5 встановив:

- App.tsx: 1219 LOC.
- Надмірну концентрацію responsibilities.
- Чотири немемоїзовані результати hooks.
- Складний Backup import orchestration.
- Надмірний зв'язок між UI, state та synchronization.

Спочатку побудуй актуальну architecture map.

Визнач:

- State ownership.
- Domain logic.
- UI composition.
- Lifecycle orchestration.
- Data fetching.
- Synchronization.
- Recovery.
- Backup.
- Release tracking.
- Navigation.
- Settings.
- Academic calendar.
- Attendance.
- Notifications.

Розділяти responsibilities за функціональним призначенням.

Особливо перевірити App.tsx, великі hooks та Worker modules.

За необхідності винести:

- Backup import/export orchestration.
- Navigation and modal controllers.
- Release/deep-link lifecycle.
- Academic coordination.
- Synchronization orchestration.
- Pure domain utilities.
- Error and recovery boundaries.

Не створювати зайві abstraction layers.

Не переносити God component в інший файл без зміни responsibilities.

Не ділити файли виключно за кількістю рядків.

Зберегти:

- Public API contracts.
- Data schemas.
- LocalStorage keys.
- Backup compatibility.
- PWA identity.
- Sync semantics.
- User preferences.
- Visual design.
- Graphite Glass.
- Desktop B.
- Christmas Signature Edition.
- Native gestures.

Не перетворювати рефакторинг на повний rewrite.

Не змінювати стек застосунку.

## 6. ARCHITECTURE ACCEPTANCE CRITERIA

Надати BEFORE/AFTER:

- App.tsx LOC.
- Production source LOC.
- Module responsibilities.
- Largest modules.
- State ownership map.
- Dependency direction.
- Circular dependencies.
- Duplicate logic.
- Hook dependencies.
- Render boundaries.
- Testability.

Не використовувати зменшення LOC як єдиний доказ поліпшення архітектури.

Перевірити відсутність:

- Hidden side effects.
- Stale closures.
- State updates after unmount.
- Duplicate network requests.
- Timer leaks.
- Event listener leaks.
- Uncontrolled global state.
- Unnecessary rerenders.
- Circular imports.

Критичні механізми RecoverySafeMode та pre-mount startup recovery повинні залишатися безпечними й доступними без мережі.

## 7. W5B5-C — FRONTEND PERFORMANCE (V5-005)

Повторний аудит виявив:

- 12 компонентів із повним імпортом Framer Motion.
- Залишкові re-render hotspots.
- Warm reload regression.

Перевірити актуальний стан після Vite 8 integration.

Дослідити:

- LazyMotion/m compatibility.
- Animation feature loading.
- Component memoization.
- Stable callback identities.
- Stable hook results.
- Context subscription boundaries.
- Expensive derived calculations.
- List rendering.
- DOM updates.
- Startup initialization.
- Lazy route loading.
- Offline precache.

Не застосовувати memoization механічно до всіх компонентів.

Оптимізувати лише підтверджені hotspots.

Не прибирати затверджені анімації або функціонал заради зменшення бандла.

## 8. PERFORMANCE MEASUREMENT

Порівняти щонайменше:

A. Production source v4.4.2.

B. Wave 5B.4 baseline.

C. Integrated toolchain checkpoint.

D. Final Wave 5B.5.

Історичні метрики:

Production:

- Entry JS 527.65 kB / 157.41 kB gzip.

Wave 5B.4:

- Entry JS 401.63 kB / 117.30 kB gzip.

Isolated Vite 8:

- Entry JS 389.22 kB / 106.82 kB gzip.

Wave 5 browser measurements:

- Production cold usable startup: 1370.4 ms.
- Wave 4 cold usable startup: 1114.6 ms.
- Production warm reload: 846.2 ms.
- Wave 4 warm reload: 1069.7 ms.

Повторити вимірювання за однакових умов.

Обов'язково:

- Entry JS raw/gzip.
- Total JS.
- Initial transferred bytes.
- CSS.
- Precache size.
- Number of startup requests.
- Cold startup.
- Warm reload.
- Offline startup.
- Time to usable application.
- FCP.
- Long tasks.
- JS evaluation.
- First-use latency lazy components.
- Render counts.
- Memory usage, якщо доступно.
- Build time.

Використовувати кілька повторів, а не одиничний випадковий запуск.

Зберігати median, dispersion та raw results.

Цілі:

- Entry JS нижче 400 kB raw / 125 kB gzip.
- За можливості зберегти або покращити результат isolated Vite 8.
- Усунути підтверджену warm reload regression.
- Не погіршити offline startup.
- Не збільшувати загальний трафік непомітно через надмірний code splitting.

Цілі не виправдовують видалення функціоналу або послаблення безпеки.

## 9. W5B5-D — GLOBAL DEAD CODE & CLEANUP (V5-049)

Повторно перевірити весь актуальний first-party код.

Зокрема:

- Unused imports.
- Unused exports.
- Dead functions.
- Dead branches.
- Unused components.
- Unused hooks.
- Duplicate utilities.
- Obsolete scripts.
- Unused styles.
- Unused assets.
- Legacy configuration.
- Unused dependencies.
- Obsolete test fixtures.

Звірити попередні candidates:

- SegmentedControl.tsx layoutId.
- useTheme.ts _isChristmas.
- hybrid25-dome-reveal CSS.
- releaseTracking.ts.
- public/favicon.ico duplicate.

Не вважати попередній список автоматично актуальним.

Перевірити runtime references, lazy imports, dynamic lookup, CSS usage, PWA manifests, build dependencies та tests.

Видаляти лише підтверджені непотрібні елементи.

Не видаляти активно використовувані cn.ts, clsx або tailwind-merge.

Для кожного видалення:

- Exact path/symbol.
- Evidence of non-use.
- Dependency analysis.
- Reason.
- Regression verification.
- Commit SHA.
- Rollback strategy.

Створити актуальний REMOVED_FILES_MANIFEST.md.

Не видаляти historical progress files, diagnostics, untracked archives, old branches, tags або rollback checkpoints.

Інфраструктурну чистку залишити до окремого owner approval.

## 10. W5B5-E — TEST & DOCUMENTATION HYGIENE (V5-050 / V5-064)

За Wave 5B.4 reviewer:

- tsconfig.test.json охоплює лише 5 із 60 тестових файлів.
- check:all не запускає typecheck:tests.

Відновити фактичний актуальний denominator.

Включити всі релевантні first-party tests і scripts до відповідної typecheck configuration.

Не припускати, що кількість тестових файлів досі дорівнює 60.

Виправити фактичні type errors.

Не використовувати:

- Масові any casts.
- ts-ignore без технічного обґрунтування.
- Відключення strictness.
- Виключення failing files.
- Послаблення test assertions.

Додати typecheck:tests до check:all та відповідного CI workflow.

Перевірити:

- Clean installation.
- Local pinned executables.
- Reproducibility.
- Full frontend tests.
- Full backend tests.
- Static quality gate.
- Documentation consistency.
- TESTING.md.
- CI scripts.
- Benchmark scripts.

Remote GitHub Actions залишається NOT TESTED до авторизованого push.

## 11. BACKEND ARCHITECTURE PRESERVATION

Не втратити результати Wave 5B.2.

Перевірити:

- D1 snapshot consistency.
- Migration 0013.
- Group normalization.
- Durable notification queue.
- Cron retry budget.
- Queue expiration.
- Academic API error semantics.
- Source freshness monitor.
- Device ownership.
- Security URL allowlist.

Зберегти residual risks:

- Free-tier push capacity.
- At-least-once delivery duplicates.
- Live D1 concurrency.
- Queue retention.
- Physical iPhone acceptance.

Не проводити неконтрольовану перебудову backend architecture під час frontend refactoring.

Підтверджені нові backend findings заносити до registry.

## 12. PRODUCT DECISIONS — DO NOT ASSUME APPROVAL

### V5-037 — Clear All

Account-wide synchronized deletion не погоджено.

Рекомендований варіант: device-local wipe.

Не реалізовувати або публікувати новий destructive contract без окремого рішення власника.

Зберегти як unresolved release gate.

### V5-063 — Device limit

Технічне виправлення atomic registration підтверджено.

Числовий ліміт 10 active devices per user потребує окремого owner approval.

Не змінювати cap або відкликати пристрої.

### V5-001 — Historical drafts

Зберегти 4.4.0 та 4.4.0.1 без змін до рішення власника.

Не видаляти й не публікувати їх автоматично.

### V5-042 — Service Worker cutover

Зберегти локальні виправлення.

Live SW39 не змінювати.

Контрольований cache version bump виконувати під час RC.

Не закривати release-dependent частину достроково.

## 13. CONTINGENCY HOTFIX PRESERVATION

Зберегти:

hotfix/v4.4.3-academic-2027

b25c37c96575b677b0d26c6544d71150af0c3436.

Контрольні дати:

- 2026-12-22.
- 2026-12-27.
- 2027-01-01.

Не переносити Vite 8, Wrangler upgrades, Backup v3 або D1 migrations до ізольованого hotfix без технічної необхідності та окремого погодження.

Не публікувати hotfix автоматично.

## 14. WAVE 5C / U59 — DEFERRED

Зберегти окрему проблему:

- Іспити та заліки відображаються на факультеті електроніки та комп'ютерних технологій.
- На факультеті іноземних мов відсутні.
- Інші факультети ще не перевірені.
- Root cause невідомий.

Порядок:

Wave 5B.5 → Wave 5B.6 → Wave 5C → фінальне QA.

Wave 5C включає:

1. Повну міжфакультетську діагностику.
2. Встановлення першопричини.
3. Окремо погоджене виправлення.
4. Наскрізну перевірку всіх підтримуваних факультетів.

Не починати Wave 5C зараз.

Не вважати проблему автоматично виправленою попередніми parser/API changes.

## 15. INDEPENDENT ARCHITECTURE & PERFORMANCE REVIEW

Залучити окремого read-only reviewer.

Reviewer повинен перевіряти фінальний implementation SHA.

Напрями:

- Combined toolchain integration.
- Dependency security.
- Structural refactoring.
- App.tsx responsibilities.
- State ownership.
- Backup/recovery safety.
- Sync lifecycle.
- Dead code removal.
- Performance methodology.
- Test integrity.
- Typecheck completeness.
- PWA behavior.
- Visual compatibility.

Перевірити, чи не створили нові abstraction layers додаткового technical debt.

Не вважати рефакторинг якісним лише через зменшення LOC.

Якщо після review внесено додаткові fixes, провести follow-up review або встановити FIXED_LOCAL_AWAITING_REVERIFICATION.

## 16. FULL REGRESSION MATRIX

Виконати на одному інтегрованому SHA:

- Clean npm ci.
- npm audit root/API.
- Frontend typecheck.
- Backend typecheck.
- Full test/script typecheck.
- Static quality gate.
- Full frontend unit tests.
- Full backend tests.
- Production build.
- Wrangler dry-run.
- Git diff check.
- D1 migrations.
- Cron queue regression.
- API authorization.
- CSP artifact verification.
- CSP browser E2E.
- Academic year boundaries.
- Schedule parser.
- Release deep links.
- Backup v1/v2/v3.
- Merge/Replace.
- RecoverySafeMode.
- Fault injection.
- Attendance single-flight.
- Academic completions.
- Clear All current behavior.
- Multi-device isolation.
- PWA installation/update/rollback.
- Offline cold startup.
- Multiple tabs.
- Lazy chunks.
- Native gestures.
- Accessibility.
- Mobile/desktop visual regression.
- Theme switching.
- Christmas splash.
- Reduced motion.

Baseline: 388 tests.

Не приховувати FAIL або NOT TESTED.

Не послаблювати тести.

Не називати Chromium/WebKit emulation фізичним iPhone acceptance.

## 17. RESOURCE MANAGEMENT

Виконувати пакет послідовно:

1. Preflight.
2. Backend toolchain integration.
3. Frontend toolchain integration.
4. Combined verification.
5. Architecture mapping.
6. Structural refactoring.
7. Performance optimization.
8. Evidence-backed cleanup.
9. Test/config hygiene.
10. Integrated regression matrix.
11. Independent review.
12. Owner Gate.

Після кожного логічного пакета:

- Local commit.
- SESSION_CHECKPOINT.md.
- V500_PROGRESS.md.
- Actual test evidence.
- Completed/pending scope.
- Next exact action.

При наближенні до вичерпання лімітів зберегти безпечний checkpoint.

OWNER COMMAND: PAUSE EXECUTION → PAUSED_SAFE.

Не вигадувати інформацію про доступні ліміти.

## 18. STRICT SAFETY

Заборонено:

- Git push.
- Merge у main.
- Production deployment.
- Staging deployment.
- Remote D1 writes.
- Remote migrations.
- Cloudflare Worker deployment.
- Production load testing.
- Active production security exploitation.
- Secret rotation.
- Force push.
- History rewriting.
- Branch/tag deletion.
- Infrastructure deletion.
- Видалення історичних архівів.
- Видалення реальних користувацьких даних.
- Paid plan changes.
- H01 experiments.
- PWA identity changes.
- Примусове перевстановлення.
- Непогоджений редизайн.
- Повний rewrite.
- Автоматичний початок Wave 5B.6 або Wave 5C.

Production frozen:

v4.4.2 / SW39 / a07777d.

STRUM не чіпати.

## 19. REQUIRED DELIVERABLES

Створи або актуалізуй:

- WAVE5B5_REPORT.md.
- WAVE5B5_TEST_RESULTS.md.
- TOOLCHAIN_INTEGRATION_REPORT.md.
- DEPENDENCY_AUDIT.md.
- ARCHITECTURE_BEFORE_AFTER.md.
- REFACTORING_REPORT.md.
- FRONTEND_OPTIMIZATION_REPORT.md.
- PERFORMANCE_BEFORE_AFTER.md.
- BUNDLE_ANALYSIS.md.
- DEAD_CODE_REPORT.md.
- REMOVED_FILES_MANIFEST.md.
- TEST_COVERAGE_AND_TYPECHECK_REPORT.md.
- CLEANUP_INVENTORY.md.
- OWNER_CLEANUP_APPROVAL_LIST.md.
- DEFECT_REGISTRY.md.
- defect-registry.json.
- FINDINGS_TRACEABILITY.md.
- FINDINGS_REVERIFICATION_MATRIX.md.
- WAVE5B_MASTER_PLAN.md.
- RISK_REGISTER.md.
- REMEDIATION_PLAN.md.
- SESSION_CHECKPOINT.md.
- V500_PROGRESS.md.

Не дублювати існуючі документи без необхідності.

Зберегти raw benchmark results, test logs, npm audit JSON, commit SHAs та independent review evidence.

## 20. OWNER GATE — WAVE 5B.5

Надати:

1. Executive summary.
2. Verified baseline.
3. Backend integration commit.
4. Frontend integration commit.
5. Combined toolchain compatibility.
6. npm audit BEFORE/AFTER.
7. Статус V5-014.
8. Статус усіх п'яти architecture/cleanup findings.
9. Статус V5-064.
10. Architecture BEFORE/AFTER.
11. App.tsx BEFORE/AFTER responsibilities та LOC.
12. Performance BEFORE/AFTER.
13. Warm reload regression status.
14. Actual deleted files/symbols/dependencies.
15. Test typecheck coverage.
16. Full test summary.
17. Independent review.
18. Updated defect registry.
19. New findings.
20. Residual risks.
21. Deferred product decisions.
22. Deferred Wave 5C/U59.
23. Git state.
24. Exact final checkpoint SHA.
25. Production unchanged.
26. Recommended Wave 5B.6 scope.
27. Saved SESSION_CHECKPOINT.md.

Зупинитися на Owner Gate.

WAVE 5B.4: CONDITIONALLY ACCEPTED.

WAVE 5B.5: AUTHORIZED.

LOCAL BACKEND TOOLCHAIN INTEGRATION: AUTHORIZED.

LOCAL FRONTEND TOOLCHAIN INTEGRATION: AUTHORIZED.

ACCOUNT-WIDE DELETION: NOT APPROVED.

DEVICE LIMIT POLICY: OWNER DECISION PENDING.

INFRASTRUCTURE DELETION: NOT AUTHORIZED.

WAVE 5B.6: NOT AUTHORIZED.

WAVE 5C: DEFERRED.

SAFE MIGRATION PRODUCTION: BLOCKED.

STAGING: NOT AUTHORIZED.

PRODUCTION: FROZEN AT v4.4.2 / SW39.

Починай із перевірки checkpoint та контрольованої інтеграції toolchain.