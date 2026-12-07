# UNI SCHEDULE v5.0.0 — PRIORITIZED REMEDIATION PLAN (`V5.05`)

> **Execution Status:** Planned for Owner Gate G1 approval. **Zero implementation starts before G1 sign-off.**

## 1. Phased Implementation Sequence & Proposed Branch Strategy

All work executes on isolated feature branches off `main` (or sequential integration branch `v5/integration`), verified by automated tests + staging before any `main` merge:

### Wave 1 (`V5.06`) — Critical Date-Bomb, Data Integrity, Sync & CI Foundation
- **Branch:** `v5/wave1-data-sync-ci`
- **Findings Resolved (`12`):** `V5-001`, `V5-002`, `V5-004`, `V5-016` (2027-01-01 date-bomb!), `V5-017` (Winter Session empty-window stampede), `V5-018` (cancelled lessons), `V5-019` (parallel/Friday Push parity), `V5-020` (homoglyph canonicalization), `V5-025` (concurrent schedule wipe/dup), `V5-039` (Update Banner deadlock), `V5-040` (chunked attendance sync), `V5-041` (stale `recordsRef` fix).
- **Acceptance Criteria:** 100% frontend + backend tests PASS on Node 22 via GitHub Actions CI; 2027-01-01 & Winter Session tests PASS; concurrent schedule & 1,200-record chunked sync tests PASS.

### Wave 2 (`V5.07`) — Cybersecurity Hardening, Backend Reliability & D1 Hygiene
- **Branch:** `v5/wave2-security-d1-cron`
- **Findings Resolved (`12`):** `V5-007` (Web Push allowlist + `redirect: 'error'` + timeout), `V5-008` (Vercel CSP & 6 security headers + externalize inline SW script), `V5-009` (`Cache-Control: no-store` default), `V5-010` (native `timingSafeEqual` + admin rate limit), `V5-011` (`normalizeExternalUrl` on all 5 components), `V5-014` (`workers/api/package-lock.json` + dev dep audit), `V5-015`, `V5-021` (block untrusted `facultyId` write), `V5-026` (Cron VAPID cache, batched queries, subrequest budget, `res.body.cancel`), `V5-027` (`AbortSignal.timeout` on all 5 fetches), `V5-028` (4-table D1 TTL pruning), `V5-029` (migration `0012` indexes + `scope_type='group'`), `V5-030` (`group_name_norm` + device cap), `V5-031` (TOCTOU & LWW clock-skew fixes), `V5-032` (`last_seen_at` throttle + sanitized error logging).
- **Acceptance Criteria:** Zero CSP violations on Vercel Preview; SSRF/redirect/timeout tests PASS; staging D1 migration `0012` succeeds; 500-user Cron simulation `< 2s`.

### Wave 3 (`V5.08`) — Frontend UX/a11y Fixes, Parser Hardening & Safe Migration Stabilization
- **Branch:** `v5/wave3-ux-parser-safe-migration`
- **Findings Resolved (`15`):** `V5-012`, `V5-013`, `V5-022` (LNU HTML parser edges), `V5-023` (Kyiv midnight & `23:56-23:59`), `V5-024` (multi-day `endDate`), `V5-033` (Settings Reset preserves `universityProfile`), `V5-034` (`DeadlinesView` active schedule), `V5-035` (`W01-B` `AnimatePresence` exit fix), `V5-036` (overlay stack + `PremiumSelect` focus trap), `V5-037` (Clear All clears completions & sync), `V5-038` (SidebarNav, Arrow keys, hook memos, pure updaters, >=44px targets), `V5-042` (SW cache bucket + atomic HTML), `V5-043` (iOS deferred `revokeObjectURL`), `V5-044` (v1 undated merge fix), `V5-045` (pre-hydration crash recovery in `main.tsx`), `V5-046` (`ViewportMigrationCard` tap/focus stability), `V5-047` (Push restored banner false positive), `V5-048` (quota-swap rollback, clean Replace, `setSeenReleaseIds`).
- **Acceptance Criteria:** All Safe Migration unit + E2E tests PASS; zero `W01-B` phantom touch block; Settings Reset & Deadlines tests PASS.

### Wave 4 (`V5.09–V5.10`) — Performance Optimization, Dead-Code Cleanup & Test Modernization
- **Branch:** `v5/wave4-perf-cleanup-qa`
- **Findings Resolved (`6`):** `V5-003` (single version source), `V5-005` (`index-*.js < 400 kB`, `LazyMotion strict`, lazy modals/onboarding/seasonal), `V5-006` (Safe Migration `<= 3 kB` entry delta), `V5-049` (dead code & unused deps), `V5-050` (behavioral tests + `docs/TESTING.md`), `V5-051` (minor PWA/API hygiene + `offline.html`).
- **Acceptance Criteria:** `index-*.js < 400 kB` raw / `< 125 kB` gzip; 0 unused deps; full CI green.

### Gate G4 (`V5.11`) — Independent Read-Only Re-Audit & Adversarial QA
- Fresh read-only verification of all 51 findings (`CLOSED` / `VERIFIED` / `WAIVED`), confirming zero regressions and zero weakened test assertions.

### Gate G5 (`V5.12`) — Staging Deployment, D1 Backup/Restore Drill & Physical iOS Acceptance
- Deploy Worker + D1 `0012` to `uni-schedule-staging` + Frontend to Vercel Preview.
- Execute physical iOS Safari & Standalone PWA verification (including Backup v3 Share Sheet -> fresh icon -> offline import -> `ViewportMigrationCard` + `W01-B` swipe + Update Banner).

### Gate G6 (`V5.13`) — Production Release `v5.0.0`
- Pre-deploy `wrangler d1 export uni-schedule-db`, deploy Worker, merge `main`, tag `v5.0.0`, publish GitHub Release, deploy Vercel Production (`SW v40+`), live smoke verification.
