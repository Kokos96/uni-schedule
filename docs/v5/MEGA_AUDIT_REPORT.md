# UNI SCHEDULE v5.0.0 — EXECUTIVE MEGA AUDIT REPORT (`V5.01–V5.05`)

- **Audit Date:** `2026-12-07`
- **Audit Mode:** Strictly Read-Only (`AUDIT FREEZE` enforced — zero edits to source, tests, `main`, GitHub, Vercel, or Cloudflare)
- **Production Baseline:** `v4.4.2 — Final Winter Polish` (`a07777d79de0237aa612c121e30f8ec1362fe118`, `SW v39`)
- **Safe Migration Candidate (Audited Separately):** `v5/phase0-safe-migration-candidate` (`8999fbc` / `4686545`, original `4239f02`)
- **Orchestration:** Lead Orchestrator + 6 parallel read-only domain subagents (`Frontend & UX`, `Academic Integrity & Parsers`, `Backend & D1`, `Cybersecurity & Privacy`, `PWA/Sync & Safe Migration`, `Tests/Perf & Cleanup`) + automated static/dependency scans + strictly read-only live Vercel/Cloudflare/GitHub metadata inspection.

---

## 1. Executive Verdict

Uni Schedule `v4.4.2` is a **well-disciplined, live-stable PWA** (`0` `dangerouslySetInnerHTML`/`innerHTML`/`eval`/`@ts-ignore`/explicit `any`/SQL template interpolations, clean ES256/RFC 8291 Web Push crypto, strict parameterized D1 queries, and 211/211 passing frontend unit tests on Node 22). **Zero P0 production outages or active unauthenticated exploits were found.**

However, deep file-by-file auditing uncovered **51 deduplicated, high-confidence engineering findings** (`22 P1`, `23 P2`, `6 P3`), including:
1. **Imminent `2027-01-01` Date-Bomb (`V5-016`, P1):** Hardcoded single-semester bounds (`2026-09-01..2026-12-31`) will break `/api/schedule/history`, `loadFullSemesterHistory`, and builtin mode in **24 days**.
2. **High-Impact Data & Sync Bugs:** Concurrent schedule refresh wipe/duplication (`V5-025`), Winter Session empty-window cache stampede (`V5-017`), cancelled LNU lessons rendered as active (`V5-018`), parallel-subgroup/Friday Push drift (`V5-019`), missing homoglyph canonicalization in profile/calendar/Cron (`V5-020`), unchunked attendance sync queue poisoning >500 mutations (`V5-040`), stale `recordsRef` sync wipe (`V5-041`), and Update Banner deadlock on first-visit sessions (`V5-039`).
3. **High-Impact Security & Reliability Risks:** Denylist-only Web Push SSRF + VAPID JWT leakage + missing timeouts (`V5-007`, `V5-027`), complete absence of frontend CSP/security headers in `vercel.json` (`V5-008`), Cron subrequest/N+1/permanent-loss failure mode (`V5-026`), and unbounded growth across 4 D1 tables (`V5-028`, live DB already `7.45 MB`).
4. **Confirmed Frontend UX/a11y Bugs:** Settings Reset modal wiping `universityProfile` despite promising to preserve it (`V5-033`), `DeadlinesView` hardcoding ФЕП-33с subjects (`V5-034`), `W01-B` swipe phantom ~400ms exit & touch block (`V5-035`), and nested `Escape`/focus-trap failure (`V5-036`).
5. **Safe Migration Candidate (`8999fbc`) Blockers (`6` isolated findings, `3 P1`):** Crash recovery runs after React hydration without rehydrating state (`V5-045`), `ViewportMigrationCard` self-unmounts on tap/focus and never recovers (`V5-046`), and false-positive "Restored from Backup" Push banner flashes on every Settings visit (`V5-047`). **Safe Migration MUST NOT be merged or deployed until `V5-045..V5-048`, `V5-013`, and `V5-006` are resolved and physically verified on iOS.**

---

## 2. Actual Audit Coverage (Honest Accounting)

Full file-by-file matrix: [COVERAGE_MATRIX.md](./COVERAGE_MATRIX.md)

| Scope | Files | Manually `REVIEWED` | `PARTIALLY REVIEWED` | `AUTOMATED SCAN ONLY` | `EXCLUDED WITH REASON` |
|---|---:|---:|---:|---:|---:|
| **All Tracked Files (`a07777d`)** | 312 | 134 (42.9%) | 7 (2.2%) | 161 (51.6%) | 10 binaries (3.2%) |
| **Production App Code & Migrations** | 157 | 120 (76.4%) | 6 (3.8%) | 31 (19.7%) | 0 |
| **Backend (`workers/api/src` + `migrations`)** | 23 | **23 (100%)** | 0 | 0 | 0 |
| **Safe Migration Diff (`8999fbc`)** | 12 | **11 (91.7%)** | 1 (`h01SafeMigration.test.ts`) | 0 | 0 |

Manually inspected production code LOC: **84.8%** (`~31k / 36.6k` non-test, non-doc LOC).

---

## 3. Findings Distribution (`51` Total — Full Details in `DEFECT_REGISTRY.md` & `defect-registry.json`)

- **By Severity:** `P0`: **0** | `P1`: **22** | `P2`: **23** | `P3`: **6**
- **By Confidence:** `High`: **51** | `Medium`: **0** | `Low`: **0**
- **By Affected Baseline:**
  - `both` (`v4.4.2` + candidate): **44**
  - `safe-migration-candidate (8999fbc)` only: **6** (`V5-006`, `V5-013`, `V5-045`, `V5-046`, `V5-047`, `V5-048`)
  - `production (v4.4.2)` only: **1** (`V5-012` — fixed in `8999fbc`)

---

## 4. Deliverable Index (`docs/v5/`)

- [COVERAGE_MATRIX.md](./COVERAGE_MATRIX.md) — Exact 312-file + candidate coverage matrix
- [DEFECT_REGISTRY.md](./DEFECT_REGISTRY.md) & [defect-registry.json](./defect-registry.json) — Unified 51-finding registry
- [ARCHITECTURE_REPORT.md](./ARCHITECTURE_REPORT.md) — Repo/dependency map, architectural debt & parity drift
- [SECURITY_FINDINGS.md](./SECURITY_FINDINGS.md) — Defensive cybersecurity, privacy & supply-chain report
- [DATABASE_REPORT.md](./DATABASE_REPORT.md) — D1 schema, migrations, indexing, concurrency & retention
- [INFRASTRUCTURE_REPORT.md](./INFRASTRUCTURE_REPORT.md) — Vercel, Cloudflare Workers/D1, GitHub & live vs local state
- [PERFORMANCE_BASELINE.md](./PERFORMANCE_BASELINE.md) — Bundle breakdown, `LazyMotion`, Cron/D1 scaling
- [CLEANUP_INVENTORY.md](./CLEANUP_INVENTORY.md) — Dead code, unused deps, 22 untracked files, stale docs/branches
- [RISK_REGISTER.md](./RISK_REGISTER.md) — Prioritized operational, date-bomb, migration & regression risks
- [REMEDIATION_PLAN.md](./REMEDIATION_PLAN.md) — Phased execution roadmap (`V5.06–V5.13`), branch plan & acceptance gates
- [TEST_MATRIX.md](./TEST_MATRIX.md) — Current test health, gaps, brittle tests & v5 verification matrix
- [V500_PROGRESS.md](./V500_PROGRESS.md) — Updated program checkpoint (`READY FOR OWNER GATE G1`)
