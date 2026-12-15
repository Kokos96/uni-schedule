# UNI SCHEDULE v5.0.0 — MASTER PLAN & MEGA AUDIT ARCHITECTURE

- **Program:** `Uni Schedule v5.0.0 — Final Architecture & Quality Release`
- **Owner Gate Status:** `Awaiting Gate G0 Approval`
- **Frozen Production Baseline:** `v4.4.2 — Final Winter Polish` (`a07777d79de0237aa612c121e30f8ec1362fe118`)

---

## 1. End-to-End Governance Roadmap (Gates G0–G6)

| Gate | Phases Covered | Exit Condition |
|---|---|---|
| **G0 (CURRENT)** | `V5.00` Foundation, Baseline & Safe Migration | Baseline verified, test baseline + discrepancies logged, Safe Migration candidate verified locally, DR plan & MEGA AUDIT structure approved. |
| **G1** | `V5.01–V5.05` Comprehensive MEGA AUDIT (Read-Only) | 100% file-by-file Coverage Matrix, unified Defect Registry (`P0–P3`), Risk Matrix, Architecture/Security/UX/Performance/Infra audit reports approved. |
| **G2** | `V5.06–V5.08` P0/P1 Remediation, Architecture Refactor & Security Hardening | All P0/P1 findings resolved, clean modular boundaries, strict validation/headers/sync hardening verified by automated tests. |
| **G3** | `V5.09–V5.10` Performance Optimization & Full Quality/CI/CD Automation | Bundle splitting (`< 500 kB` main chunk), Lighthouse/CWV targets, GitHub Actions CI (`typecheck`, `lint`, `test:unit`, `workers/api`, `build`). |
| **G4** | `V5.11` Independent Re-Audit & Adversarial QA | Fresh read-only re-audit by independent reviewers verifying zero unaddressed P0/P1 regressions and no weakened assertions. |
| **G5** | `V5.12` Staging Acceptance & Physical iOS Verification | Staging deploy (`uni-schedule-staging` + Vercel Preview), physical iOS Safari & Standalone PWA acceptance (including Backup v3 OLD→NEW migration). |
| **G6** | `V5.13` Production Release v5.0.0 & Post-Release Closure | Final release notes, `main` merge, tag `v5.0.0`, GitHub Release, production Vercel + Cloudflare verification, rollback checkpoint archived. |

---

## 2. Proposed MEGA AUDIT Structure (Phases V5.01–V5.05 — Starts ONLY After Gate G0)

> **Rule:** `V5.01–V5.05` are strictly **READ-ONLY**. Zero production code edits during audit phases. Every repository file is audited and recorded in `docs/v5/audit/COVERAGE_MATRIX.md`.

### Phase V5.01 — Codebase Inventory, Coverage Matrix & Architecture Audit
- Build complete file inventory across `src/`, `workers/api/`, `public/`, `tests/`, `scripts/`, `docs/`, and root configs.
- Audit module boundaries, state ownership (`App.tsx` god-component risk, hook coupling, storage key contracts), TypeScript strictness, dead code, and frontend/backend contract drift (including `workers/api/tests/releases.test.ts:384` and `4.4.0.1` vs `4.4.2` version drift).
- Output: `docs/v5/audit/COVERAGE_MATRIX.md`, `docs/v5/audit/V501_ARCHITECTURE_AUDIT.md`.

### Phase V5.02 — Security, Privacy & Data Integrity Audit
- Frontend: XSS/DOM sinks, URL sanitization, `localStorage` integrity, Backup v3 threat model, CSP/headers in `vercel.json`, SW cache poisoning risks.
- Backend (`workers/api`): auth/token hashing (`TOKEN_PEPPER`), IDOR isolation, CORS allowlist, D1 SQL parameterization, rate limiting, Web Push VAPID/RFC 8291 crypto & SSRF endpoint validation, admin endpoints & release dispatch safety.
- Secrets hygiene scan (confirm zero secrets in git history/configs).
- Output: `docs/v5/audit/V502_SECURITY_AUDIT.md`.

### Phase V5.03 — Reliability, Sync, Offline/PWA & Edge-Case Audit
- Attendance LWW sync & tombstone convergence, offline queue recovery, Service Worker lifecycle (`v39`, `H01-UPDATE-01/02`, precache integrity), Safari/iOS standalone PWA quirks (`H01` known limitation), DST (`Europe/Kyiv`) & exact-date vs recurring schedule edge cases, cron/push dedup & retry semantics.
- Output: `docs/v5/audit/V503_RELIABILITY_PWA_AUDIT.md`.

### Phase V5.04 — UX, Accessibility (a11y), Responsive & Performance Audit
- Bundle composition (`index-*.js` 527 kB / 570 kB), lazy-loading opportunities, render waterfalls, Framer Motion GPU/animation performance (`W01-B` gestures, winter snowfall/garlands), keyboard/focus/ARIA/contrast audit, mobile portrait/landscape & desktop week/day parity.
- Output: `docs/v5/audit/V504_UX_PERF_AUDIT.md`.

### Phase V5.05 — Test Quality, CI/CD, Observability & Consolidated Defect Registry
- Audit existing test suites (`211` frontend + `18` Safe Migration + `34` backend) for flaky/weak assertions, Node version pinning (`v22.x`), missing E2E coverage, CI/CD gap (`.github/workflows/`), logging/metrics/alerting readiness.
- Consolidate all findings into a single prioritized `docs/v5/audit/DEFECT_REGISTRY.md` (`P0` Critical, `P1` High, `P2` Medium, `P3` Low) + `docs/v5/audit/REMEDIATION_PLAN.md` for Gate G1 approval.

### Multi-Agent Read-Only Orchestration Plan (Post-G0)
- Parallel read-only `research` subagents partitioned by non-overlapping domains (Frontend Architecture, Backend/D1/Push Security, Reliability/PWA/Sync, UX/a11y/Performance, Tests/Infra/Docs), followed by coordinator cross-verification and deduplication into `DEFECT_REGISTRY.md`.

---

## 3. Safe Migration / Backup v3 Acceptance Plan

1. **Automated Gate (Completed Locally on `v5/phase0-safe-migration-candidate`):**
   - 18/18 unit tests in `tests/unit/h01SafeMigration.test.ts` (v1/v2/v3, prototype pollution, secret rejection, URL validation, 2 MiB limit, QuotaExceededError rollback, crash-recovery journal, viewport capability).
   - 229/229 full frontend unit suite PASS + `tsc --noEmit` PASS + `vite build` PASS.
   - Isolated Chromium Playwright E2E OLD→NEW (v3 export, secret exclusion, offline Replace + offline idempotent Merge, journal cleanup) PASS.
2. **Pre-Integration Optimization (Phase V5.09):**
   - Lazy-load `backup.ts` / `backupRecovery.ts` import helpers out of the eager `index-*.js` chunk so main bundle does not grow by `+42.46 kB`.
3. **Physical iOS Acceptance Gate (Before Production Rollout in Gate G5):**
   - Verify on physical iPhone (iOS standalone PWA): Export via iOS Share Sheet ("Зберегти у Файли"), install fresh icon from Safari, import offline from Files, verify all attendance/notes/deadlines/settings/academic completions restored, verify push notifications re-enabled cleanly, verify `ViewportMigrationCard` only appears on genuinely restricted legacy viewports and dismisses persistently.
