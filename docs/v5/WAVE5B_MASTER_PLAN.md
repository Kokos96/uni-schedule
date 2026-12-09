# Uni Schedule v5.0.0 — Wave 5B Remediation Master Plan

- **Updated:** 2026-12-09
- **Baseline:** Wave 5 Independent Re-Audit (`v5/wave5-independent-reaudit` @ `82145a00fb90a11b0516b85cdf201042d6c7f01a`)
- **Programmatic Integrity Check:** `64` total findings | `28/28 VERIFIED_FIXED_LOCAL` preserved | `36/36` unresolved findings mapped | `0` duplicate IDs | `0` missing IDs.
- **Authorization Notice:** **ONLY `Wave 5B.1` is authorized.** `Wave 5B.2`–`Wave 5B.6`, staging, and production deployments are **NOT authorized**.

## Inter-Package Dependencies & Preserved Risks
- **Wave 5B.1 -> Wave 5B.6:** Safe Migration (`V5-052`, `V5-045`, `V5-048`, `V5-044`, `V5-037`, `V5-046`) and Attendance single-flight (`V5-055`) must pass independent verification before physical iPhone acceptance.
- **Wave 5B.2 (Preserved):** Real 5-minute `*/5 * * * *` Cron tail starvation, retry fetch subrequest budget, failed notification dedup (`V5-026`), `group_name_norm` backfill & writers (`V5-030`), D1 snapshot concurrency (`V5-025`), correct staging D1 identifier (`wrangler.toml`), unwired academic freshness monitor (`V5-032`), device registration TOCTOU (`V5-063`), and silent `200 []` D1 catches (`V5-058`).
- **Wave 5B.3 (Priority Watch — Academic Continuity):** Frontend 2027 backfill & empty-slice cache (`V5-016`, `V5-017`) ahead of `2026-12-22` / `2026-12-27` / `2027-01-01` milestones, `lnuParser` leading spans (`V5-022`), lazy `releases` deep-link race (`V5-054`), SW `handleNavigation` HTML overwrite (`V5-042`), `ChristmasMagicSplash` resize (`V5-059`), draft `4.4.0`/`4.4.0.1` (`V5-001`), minor hygiene (`V5-051`).
- **Wave 5B.4 (Preserved):** Reproducible pinned `tsx` (`V5-053`), `engines.node >=22.13` (`V5-056`), `V5-014` toolchain decision (`wrangler@4.171.1` vs `vite@8` Rolldown `manualChunks`), `V5-010` 503 oracle, `V5-057` static-quality-gate, `V5-061` CSP wildcard, `V5-064` config hygiene.
- **Wave 5B.5 (Preserved):** `App.tsx` 1,219-LOC decomposition (`V5-060`), unmemoized hooks/updaters (`V5-038`), `LazyMotion` `m` migration (`V5-005`), remaining dead code (`V5-049`), brittle regex tests (`V5-050`), warm-reload perf & Owner infrastructure cleanup execution.

## Wave 5B.1 — Data Integrity & Safe Migration (7 findings) — **AUTHORIZED (ACTIVE)**

| ID | Sev | Status | Domain | Title |
| :--- | :---: | :---: | :--- | :--- |
| `V5-037` | P2 | **PARTIALLY_FIXED** | Frontend / Data Integrity / Sync | 'Clear All Data on Device' omits academicCompletions and fails to clear/tombstone attendance sync (data resurrects) |
| `V5-044` | P2 | **REOPENED** | Backup / Data Integrity | Legacy v1 undated backup records overwrite newer dated local attendance records during Merge |
| `V5-045` | P1 | **PARTIALLY_FIXED** | Safe Migration / Data Integrity | Safe Migration crash recovery runs AFTER React hydration without rehydrating state — corrupted state overwrites recovered localStorage |
| `V5-046` | P1 | **PARTIALLY_FIXED** | Safe Migration / iOS UX | ViewportMigrationCard self-unmounts on tap/focus and never recovers due to spanMs < 500ms without follow-up timer |
| `V5-048` | P2 | **PARTIALLY_FIXED** | Safe Migration / Data Integrity | Safe Migration P2 edge cases: QuotaExceeded rollback in-place failure, Replace leaks old optional settings, stale seenReleaseIds React state |
| `V5-052` | P1 | **OPEN** | Safe Migration / Data Integrity | Failed startup crash-recovery rollback boots app on partially wiped localStorage, allows sync/writes, and drops recovery errors |
| `V5-055` | P2 | **OPEN** | Frontend / Sync | Concurrent `syncAttendanceWithServer()` calls while sync is in flight launch parallel `runAttendanceSync()` executions |

## Wave 5B.2 — Backend, D1, Cron & Device Integrity (8 findings) — **NOT AUTHORIZED (PLANNED ONLY)**

| ID | Sev | Status | Domain | Title |
| :--- | :---: | :---: | :--- | :--- |
| `V5-025` | P1 | **PARTIALLY_FIXED** | Backend / Database | Concurrent GET /api/schedule refreshes can wipe or 2x duplicate schedule_entries in D1 |
| `V5-026` | P1 | **PARTIALLY_FIXED** | Backend / Cron / Scalability | Cron runNotificationCron exceeds Worker subrequest limits, loses pushes permanently on failure, and runs N+1 D1 queries |
| `V5-030` | P2 | **PARTIALLY_FIXED** | Database / Abuse Resistance | Full-table scan of university_groups (up to 5,000 rows) on group search & unknown group lookups + no per-user device cap |
| `V5-031` | P2 | **PARTIALLY_FIXED** | Backend / Concurrency | Backend sync/concurrency gaps: academic completions lack clock-skew clamp; push subscription & prefs TOCTOU races; release cutoff freeze & dispatch batch overflow |
| `V5-032` | P2 | **PARTIALLY_FIXED** | Backend / Observability / Cost | Every authenticated GET triggers 2 synchronous D1 writes; silent catch{} hides 500s/Cron errors; unwired academic freshness monitor |
| `V5-058` | P2 | **OPEN** | Backend / Reliability | Broad `catch {}` blocks in `workers/api/src/routes/academic.ts` swallow genuine D1 outages as `200 OK []` |
| `V5-062` | P3 | **OPEN** | Security / Defense-in-Depth | Unvalidated `row.source_url` outbound `HEAD` fetch with redirects enabled in `checkAcademicSourcesFreshness()` |
| `V5-063` | P3 | **OPEN** | Security / Backend | Non-atomic TOCTOU on `MAX_ACTIVE_DEVICES_PER_USER` (`10`) and revoked-device subscriptions visible in `GET /api/push/subscriptions` |

## Wave 5B.3 — Academic Calendar, Parser, PWA & Functional Integrity (8 findings) — **NOT AUTHORIZED (PLANNED ONLY)**

| ID | Sev | Status | Domain | Title |
| :--- | :---: | :---: | :--- | :--- |
| `V5-001` | P1 | **PARTIALLY_FIXED** | Backend / QA | Backend releases.test.ts fails due to unisolated production RELEASES_CATALOG + 4.4.0/4.4.0.1 left as draft |
| `V5-016` | P1 | **PARTIALLY_FIXED** | Academic Integrity | DATE BOMB (2027-01-01): Hardcoded single-semester bounds (2026-09-01..2026-12-31) break history backfill & builtin mode |
| `V5-017` | P1 | **PARTIALLY_FIXED** | Academic Integrity / Caching | Empty active window during Winter Session/Vacation causes D1 cache-miss stampede & infinite frontend refresh loop |
| `V5-022` | P2 | **PARTIALLY_FIXED** | Parsers / Academic Integrity | LNU HTML parser silently corrupts/drops lessons on literal '<', leading spans, mixed wish_gr_2, 'Підгрупа 1', and '8:30' |
| `V5-042` | P2 | **PARTIALLY_FIXED** | PWA / Offline | SW cache bucket mismatch (/manifest.json & /icons/* precached in SHELL_CACHE, fetched from ASSET_CACHE) & network-first HTML split-brain |
| `V5-051` | P3 | **PARTIALLY_FIXED** | PWA / Backend / Domain | Minor PWA/API/domain hygiene: CHECK_OFFLINE_READY asset count, offline.html 'ФЕП-33с', BackupSection error hidden behind modal + Share MIME charset, minor Worker/attendance edges |
| `V5-054` | P2 | **OPEN** | Frontend / UX | Lazy `releases` chunk race breaks early manual 'What's New' click and permanently swallows cold-start `?view=release` deep links |
| `V5-059` | P3 | **OPEN** | Frontend / Seasonal UX | `ChristmasMagicSplash.tsx` non-reactive `window.innerWidth >= 1024` check breaks resize and blocks 700..1023px tablets |

## Wave 5B.4 — Security, CI & Toolchain (8 findings) — **NOT AUTHORIZED (PLANNED ONLY)**

| ID | Sev | Status | Domain | Title |
| :--- | :---: | :---: | :--- | :--- |
| `V5-004` | P2 | **PARTIALLY_FIXED** | Toolchain / Reproducibility | Node.js toolchain inconsistency (WSL v18.19.1 vs nvm v22.23.5, no engines/.nvmrc) & undeclared tsx devDependency |
| `V5-010` | P2 | **PARTIALLY_FIXED** | Cybersecurity / Backend | Admin auth uses non-native JS comparison with length leak, 503 config oracle, and no dedicated admin rate-limit |
| `V5-014` | P2 | **PARTIALLY_FIXED** | Supply Chain / Dependencies | Missing workers/api/package-lock.json & 4 dev-dependency npm audit advisories in root lockfile |
| `V5-053` | P1 | **OPEN** | CI / Supply Chain | Unpinned, undeclared `tsx` invoked via `npx tsx --test` in package scripts and GitHub Actions CI |
| `V5-056` | P2 | **OPEN** | Build / QA | `engines.node` (`>=20.0.0 <23.0.0`) contradicts `node:sqlite` requirement (Node >= 22.13+ unflagged) |
| `V5-057` | P2 | **OPEN** | Build / Security QA | `scripts/static-quality-gate.mjs` excludes `public/sw.js` and misses multi-line SQL template interpolation |
| `V5-061` | P3 | **OPEN** | Security / CSP | Broad `connect-src https://*.workers.dev` wildcard in `vercel.json` CSP |
| `V5-064` | P3 | **OPEN** | Build / Configuration Hygiene | Build/config hygiene: `tsconfig.json` excludes tests/scripts, stale test-build meta tag, legacy staging preview URLs, `.dev.vars.example` drift |

## Wave 5B.5 — Architecture, Performance & Cleanup (5 findings) — **NOT AUTHORIZED (PLANNED ONLY)**

| ID | Sev | Status | Domain | Title |
| :--- | :---: | :---: | :--- | :--- |
| `V5-005` | P2 | **PARTIALLY_FIXED** | Performance / Frontend | Main frontend bundle bloat (527.65 kB on prod) & LazyMotion bypass across 12 components |
| `V5-038` | P2 | **PARTIALLY_FIXED** | Frontend / UX / Architecture | Frontend UX/a11y/arch P2 issues: SidebarNav hardcoded ФЕП-33с badge, ArrowKey leak behind modals, unmemoized hook returns, impure state updaters, <44px touch targets |
| `V5-049` | P3 | **PARTIALLY_FIXED** | Architecture / Cleanup | Dead code & unused dependencies: clsx, tailwind-merge, cn.ts, SessionOverviewCard.tsx, useScrollCompact, duplicate /api/health, unused props/CSS |
| `V5-050` | P3 | **PARTIALLY_FIXED** | QA / Testing | Brittle source-regex unit tests (8 files) & untested hooks/services + outdated docs/TESTING.md |
| `V5-060` | P3 | **OPEN** | Architecture / Maintainability | `src/App.tsx` remains a 1,219-LOC God Component with unmemoized hook return objects |

## Wave 5B.6 — Independent Re-Verification — **NOT AUTHORIZED (PLANNED ONLY)**
Full independent re-verification of all `64` findings (plus any newly discovered findings) before Gate G5 / Wave 6 staging authorization.
