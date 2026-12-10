# Wave5B.5 architecture BEFORE/AFTER — implementation candidate, 2026-12-10

Baseline eafee081; prior extracted runtime097612b; final boundary corrections in commit containing this report. Final exact-SHA matrix/review pending. Historical Wave4 architecture report retained in Git history.

| Responsibility | Baseline ownership | Current ownership / direction |
|---|---|---|
| UI shell, selected date, route/modal composition | App | App remains composition root; atomic navigation state returns activeTab+direction in one pure update; no nested state update |
| Release catalog, deep links, seen/modal lifecycle | App inline | useReleaseCommunication → releaseStateCore/API/catalog. Event listener cleanup; boot hydration cancelled; manual async fallback now ignores completion after unmount |
| Backup transformation | App inline | Pure backupWritePlan receives explicit snapshots/defaults → portable writes. App invokes planner, commits recovery journal BEFORE state/sync effects; no schema/key changes |
| Academic scheduling/visible-day derivation | App + hooks | App derives route presentation from memoized schedule/calendar results; domain hooks own fetch generation/abort/profile-scoped caches |
| Persisted settings/profile sync | useSettings | Same ownership, stable callbacks/result; queue owns retries/disposal; no relocation of whole App controller |
| Attendance | useAttendance + attendanceSync | Same persisted recordsRef/queues/single-flight lifecycle; stable result object; App supplies lesson identity adapters |
| Academic completions | useAcademicCalendar | completion ref owns latest serialized mutation snapshot; domain/storage transaction runs once outside React updater, then publishes React state; stable callbacks/deps; sync remains hook-owned |
| Recovery | main before mount | unchanged synchronous startup journal recovery; failed restore enters RecoverySafeMode before App mount |
| Notifications, notes, deadlines, historical backfill | Existing cohesive hooks/services + App adapters | public contracts unchanged; no speculative backend decomposition |

App baseline1253LOC, extraction941LOC; current LOC in final metrics. Pure planner135LOC, release lifecycle initially229LOC plus mounted guard. Source module counts baseline147/current149 before final testdrivers (production module count excludes tests); runtime relative import cycles0→0 from independent emitted-JS scan, unchanged type-only AppSplash/ChristmasMagicSplash syntactic SCC. Final metrics refresh pending. Largest source modules remain scheduler1852,universities1337,backup1223,ScheduleView913,schedule-source779 (earlier scan); backend preserved except redundant comment/type-only buffer annotations.

Dependency direction: UI→domain hooks→services/pure utilities; planner depends on portable types/defaults, never React/window. Domain hook return identities now memoized in all four originally cited hooks. No new global mutable state; existing attendance single-flight remains module-owned and tested. Pure computation and lifecycle are separable for targeted testing; no Godhook relocation.

Render boundaries: custom hook state still rerenders App. This change reduces unnecessary derived invalidation/callback churn, NOT proof of fewer whole-App renders. Existing lazy views/modals/seasonal layers retained; no added memo wrappers without evidence. Motion full imports retained where layout/pointer/tween/AnimatePresence features are used; a mechanical m/domAnimation swap would lose behavior. No design/animation removal.

Evidence: hook-identity.json (derived invalidation3→0); live_cache_parity.json (nonempty profile/date/subgroup parity); Backup/Recovery browserPASS; release_behavior.json; release_unmount.json with negative control1before/0after; domain_hooks.json React developmentStrictMode two rapid toggles→4 expected storage writes; attendance_browser.json100calls→2HTTPwaves per isolated identity; ui_gestures.json CDPtouch/ReducedMotion/Escape. Initial fixture key/role errors corrected, no assertion weakening. Calendar transaction test currently local noAPI; full regression and enabled calendar network suites remain final acceptance.

Residual: not every lifecycle/module has exhaustive dynamic leak proof. Conservative SW leases can hold multiple revisions for long-lived documents, collected at next activation; no bounded-storage claim. No physical iPhone/WebKit claim. V5-038/060 final acceptance requires final review/matrix, not LOC alone.
