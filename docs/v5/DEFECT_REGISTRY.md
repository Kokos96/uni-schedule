# Uni Schedule v5.0.0 — Defect Registry (Post-Wave 4)

- **Updated:** 2026-12-08
- **Active Branch:** `v5/wave4-perf-cleanup-qa`
- **Total Findings:** `51`
- **FIXED_LOCAL:** `50`
- **PARTIALLY_FIXED:** `1` (`V5-014` — P2 dev-only toolchain advisories; `0` runtime advisories)
- **OPEN:** `0`
- **Remaining Open/Partial by Severity:** `P0: 0 | P1: 0 | P2: 1 | P3: 0`

> [!IMPORTANT]
> `FIXED_LOCAL` means verified locally on `v5/wave4-perf-cleanup-qa`. Production remains untouched at `v4.4.2` (`a07777d`, SW39). Independent re-audit (Wave 5) and Owner physical acceptance are still required before any release.

| ID | Severity | Domain | Status | Title |
| :--- | :---: | :--- | :---: | :--- |
| `V5-001` | P1 | Backend / QA | **FIXED_LOCAL** | Backend releases.test.ts fails due to unisolated production RELEASES_CATALOG + 4.4.0/4.4.0.1 left as draft |
| `V5-002` | P2 | CI/CD / Governance | **FIXED_LOCAL** | Missing GitHub Actions CI workflows, root lint script, and workers/api test script |
| `V5-003` | P3 | Governance / Observability | **FIXED_LOCAL** | Frontend/backend package version drift (4.4.2 vs 4.4.0.1) and hardcoded /api/health version |
| `V5-004` | P2 | Toolchain / Reproducibility | **FIXED_LOCAL** | Node.js toolchain inconsistency (WSL v18.19.1 vs nvm v22.23.5, no engines/.nvmrc) & undeclared tsx devDependency |
| `V5-005` | P2 | Performance / Frontend | **FIXED_LOCAL** | Main frontend bundle bloat (527.65 kB on prod) & LazyMotion bypass across 12 components |
| `V5-006` | P2 | Performance / Safe Migration | **FIXED_LOCAL** | Safe Migration candidate adds +42.46 kB to eager entry chunk via static App.tsx imports |
| `V5-007` | P1 | Cybersecurity / Backend | **FIXED_LOCAL** | Blind SSRF, VAPID JWT exposure & cron starvation via denylist-only Web Push endpoint validation and unbounded fetch |
| `V5-008` | P1 | Cybersecurity / Infrastructure | **FIXED_LOCAL** | Missing HTTP security headers (CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy) on Vercel frontend |
| `V5-009` | P2 | Cybersecurity / Backend | **FIXED_LOCAL** | Missing Cache-Control: no-store on token-issuing and authenticated private Worker API endpoints |
| `V5-010` | P2 | Cybersecurity / Backend | **FIXED_LOCAL** | Admin auth uses non-native JS comparison with length leak, 503 config oracle, and no dedicated admin rate-limit |
| `V5-011` | P2 | Cybersecurity / Frontend | **FIXED_LOCAL** | Unvalidated external URLs rendered directly in <a href> across 5 components |
| `V5-012` | P2 | Cybersecurity / Backup | **FIXED_LOCAL** | Production v4.4.2 backup import lacks URL validation, prototype-pollution guard, secret exclusion & size/depth caps |
| `V5-013` | P3 | Cybersecurity / Safe Migration | **FIXED_LOCAL** | Backup v3 minor hardening gaps: eventId value-level prototype key injection & unfiltered recovery journal keys |
| `V5-014` | P2 | Supply Chain / Dependencies | **PARTIALLY_FIXED** | Missing workers/api/package-lock.json & 4 dev-dependency npm audit advisories in root lockfile |
| `V5-015` | P3 | Cybersecurity / Privacy | **FIXED_LOCAL** | Permissive localhost CORS fallback, workers_dev=true, and diagnostics 'no URLs' claim includes controllerScript origin |
| `V5-016` | P1 | Academic Integrity | **FIXED_LOCAL** | DATE BOMB (2027-01-01): Hardcoded single-semester bounds (2026-09-01..2026-12-31) break history backfill & builtin mode |
| `V5-017` | P1 | Academic Integrity / Caching | **FIXED_LOCAL** | Empty active window during Winter Session/Vacation causes D1 cache-miss stampede & infinite frontend refresh loop |
| `V5-018` | P1 | Academic Integrity | **FIXED_LOCAL** | Cancelled LNU lessons are suppressed in backend Push but silently rendered as active classes on frontend |
| `V5-019` | P1 | Academic Integrity / Push | **FIXED_LOCAL** | Frontend/Backend parity drift in parallel-subgroup & Friday weekly summary filtering |
| `V5-020` | P1 | Academic Integrity | **FIXED_LOCAL** | Missing homoglyph canonicalization in PUT /api/profile, GET /api/academic/calendar & Push Cron |
| `V5-021` | P2 | Academic Integrity / Security | **FIXED_LOCAL** | Untrusted facultyId in handleGetScheduleHistory can poison shared university_groups.faculty_id in D1 |
| `V5-022` | P2 | Parsers / Academic Integrity | **FIXED_LOCAL** | LNU HTML parser silently corrupts/drops lessons on literal '<', leading spans, mixed wish_gr_2, 'Підгрупа 1', and '8:30' |
| `V5-023` | P2 | Academic Integrity / Timezone | **FIXED_LOCAL** | UTC vs Europe/Kyiv midnight rollover drift in Worker schedule window & unreachable 23:56-23:59 Push times |
| `V5-024` | P2 | Academic Integrity | **FIXED_LOCAL** | Multi-day academic session events (endDate) truncated to start date in session interval & summary calculations |
| `V5-025` | P1 | Backend / Database | **FIXED_LOCAL** | Concurrent GET /api/schedule refreshes can wipe or 2x duplicate schedule_entries in D1 |
| `V5-026` | P1 | Backend / Cron / Scalability | **FIXED_LOCAL** | Cron runNotificationCron exceeds Worker subrequest limits, loses pushes permanently on failure, and runs N+1 D1 queries |
| `V5-027` | P1 | Backend / Reliability | **FIXED_LOCAL** | Zero AbortSignal.timeout() on all 5 server-side fetch() calls (LNU CGI, Web Push, Academic Monitor) |
| `V5-028` | P1 | Database / Cost / Security | **FIXED_LOCAL** | Unbounded D1 table growth with zero TTL/retention cleanup across 4 tables (live prod DB already 7.45 MB) |
| `V5-029` | P2 | Database / Performance | **FIXED_LOCAL** | Missing D1 indexes causing full/user-wide scans in attendance sync, academic Cron, and push Cron |
| `V5-030` | P2 | Database / Abuse Resistance | **FIXED_LOCAL** | Full-table scan of university_groups (up to 5,000 rows) on group search & unknown group lookups + no per-user device cap |
| `V5-031` | P2 | Backend / Concurrency | **FIXED_LOCAL** | Backend sync/concurrency gaps: academic completions lack clock-skew clamp; push subscription & prefs TOCTOU races; release cutoff freeze & dispatch batch overflow |
| `V5-032` | P2 | Backend / Observability / Cost | **FIXED_LOCAL** | Every authenticated GET triggers 2 synchronous D1 writes; silent catch{} hides 500s/Cron errors; unwired academic freshness monitor |
| `V5-033` | P1 | Frontend / UX Bug | **FIXED_LOCAL** | Settings Reset modal promises to keep selected group, but destroys universityProfile and forces builtin ФЕП-33с |
| `V5-034` | P1 | Frontend / Functional Bug | **FIXED_LOCAL** | DeadlinesView hardcodes static ФЕП-33с scheduleData instead of active group schedule |
| `V5-035` | P1 | Frontend / UX / Gestures | **FIXED_LOCAL** | W01-B swipe-to-dismiss wasDismissedBySwipeRef exit optimization is dead under AnimatePresence (~400ms phantom exit & touch block) |
| `V5-036` | P1 | Frontend / Accessibility | **FIXED_LOCAL** | Nested Escape closes outer ModalDrawer instead of inner PremiumSelect + missing focus trap in mobile PremiumSelect |
| `V5-037` | P2 | Frontend / Data Integrity / Sync | **FIXED_LOCAL** | 'Clear All Data on Device' omits academicCompletions and fails to clear/tombstone attendance sync (data resurrects) |
| `V5-038` | P2 | Frontend / UX / Architecture | **FIXED_LOCAL** | Frontend UX/a11y/arch P2 issues: SidebarNav hardcoded ФЕП-33с badge, ArrowKey leak behind modals, unmemoized hook returns, impure state updaters, <44px touch targets |
| `V5-039` | P1 | PWA / Service Worker | **FIXED_LOCAL** | Update Banner deadlock on first-visit sessions (hadControllerAtMount blocks user-confirmed reload) |
| `V5-040` | P1 | Sync / Offline / Backup | **FIXED_LOCAL** | Unchunked attendance sync permanently poisons queue when >500 mutations or lessonId >128 chars |
| `V5-041` | P1 | Sync / Data Integrity | **FIXED_LOCAL** | Stale recordsRef.current passed synchronously to syncAttendanceWithServer can wipe newly toggled/imported attendance |
| `V5-042` | P2 | PWA / Offline | **FIXED_LOCAL** | SW cache bucket mismatch (/manifest.json & /icons/* precached in SHELL_CACHE, fetched from ASSET_CACHE) & network-first HTML split-brain |
| `V5-043` | P2 | PWA / iOS / Backup | **FIXED_LOCAL** | Synchronous URL.revokeObjectURL() right after link.click() breaks JSON download on iOS Safari / WebKit |
| `V5-044` | P2 | Backup / Data Integrity | **FIXED_LOCAL** | Legacy v1 undated backup records overwrite newer dated local attendance records during Merge |
| `V5-045` | P1 | Safe Migration / Data Integrity | **FIXED_LOCAL** | Safe Migration crash recovery runs AFTER React hydration without rehydrating state — corrupted state overwrites recovered localStorage |
| `V5-046` | P1 | Safe Migration / iOS UX | **FIXED_LOCAL** | ViewportMigrationCard self-unmounts on tap/focus and never recovers due to spanMs < 500ms without follow-up timer |
| `V5-047` | P1 | Safe Migration / UX | **FIXED_LOCAL** | False-positive 'Restored from Backup' push banner flashes on every Settings visit & misattributes expired subscriptions |
| `V5-048` | P2 | Safe Migration / Data Integrity | **FIXED_LOCAL** | Safe Migration P2 edge cases: QuotaExceeded rollback in-place failure, Replace leaks old optional settings, stale seenReleaseIds React state |
| `V5-049` | P3 | Architecture / Cleanup | **FIXED_LOCAL** | Dead code & unused dependencies: clsx, tailwind-merge, cn.ts, SessionOverviewCard.tsx, useScrollCompact, duplicate /api/health, unused props/CSS |
| `V5-050` | P3 | QA / Testing | **FIXED_LOCAL** | Brittle source-regex unit tests (8 files) & untested hooks/services + outdated docs/TESTING.md |
| `V5-051` | P3 | PWA / Backend / Domain | **FIXED_LOCAL** | Minor PWA/API/domain hygiene: CHECK_OFFLINE_READY asset count, offline.html 'ФЕП-33с', BackupSection error hidden behind modal + Share MIME charset, minor Worker/attendance edges |
