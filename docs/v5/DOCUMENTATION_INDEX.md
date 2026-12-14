# UNI SCHEDULE v5.0.0 — CANONICAL DOCUMENTATION INDEX (`DOCUMENTATION_INDEX.md`)

- **Updated:** `2026-12-15`
- **Rule:** Historical v3/v4/v5 audit reports are preserved intact for provenance; the table below points to the **current authoritative document** for each domain.

| # | Area | Authoritative Document | Notes |
|---|---|---|---|
| 1 | **Project Overview & Quickstart** | [`README.md`](../../README.md) | Updated for v5.0.0 stack, Node `22.23.5`, `npm run check:all`, `$0/month` architecture. |
| 2 | **Architecture** | [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md) + [`docs/v5/ARCHITECTURE_BEFORE_AFTER.md`](./ARCHITECTURE_BEFORE_AFTER.md) | App decomposition, pure backup write planner, offline-first PWA + Workers/D1. |
| 3 | **API & Backend** | [`docs/BACKEND_CLOUDFLARE.md`](../BACKEND_CLOUDFLARE.md) + [`docs/v5/BACKEND_OPTIMIZATION_REPORT.md`](./BACKEND_OPTIMIZATION_REPORT.md) + [`docs/v5/FREE_TIER_OPTIMIZATION_BEFORE_AFTER.md`](./FREE_TIER_OPTIMIZATION_BEFORE_AFTER.md) | Endpoints, hybrid rate limiting, public isolate cache, `Cache-Control`, `503` fail-closed. |
| 4 | **Database Schema & Cutover** | `workers/api/migrations/0001..0013` + [`docs/v5/DATABASE_REPORT.md`](./DATABASE_REPORT.md) + [`docs/v5/PRODUCTION_DB_CUTOVER_PLAN.md`](./PRODUCTION_DB_CUTOVER_PLAN.md) | 13 additive migrations, shallow `0013` backfill, `0` prod `group_name_norm` duplicates verified. |
| 5 | **Deployment & RC Guide** | [`docs/v5/RC_DEPLOYMENT_PLAN.md`](./RC_DEPLOYMENT_PLAN.md) + [`docs/v5/STAGING_VERIFICATION_REPORT.md`](./STAGING_VERIFICATION_REPORT.md) | Isolated staging proof, Go/No-Go gates, exact production sequence. |
| 6 | **Rollback & SW Safety** | [`docs/v5/SW_RELEASE_SAFETY_PLAN.md`](./SW_RELEASE_SAFETY_PLAN.md) + [`docs/ROLLBACK.md`](../ROLLBACK.md) | Compatible Git-reproducible rollback, lease-retaining SW (`V5-042`), D1 Time Travel. |
| 7 | **Backup & Recovery** | [`docs/BACKUP_AND_RECOVERY.md`](../BACKUP_AND_RECOVERY.md) + [`docs/v5/SAFE_MIGRATION_INTEGRATION_REPORT.md`](./SAFE_MIGRATION_INTEGRATION_REPORT.md) | Backup v3 Merge/Replace, `RecoverySafeMode` (pending physical iPhone acceptance). |
| 8 | **Testing & QA** | [`docs/TESTING.md`](../TESTING.md) + [`docs/v5/PHYSICAL_IPHONE_STAGING_CHECKLIST.md`](./PHYSICAL_IPHONE_STAGING_CHECKLIST.md) | `400/400` unit tests, `4/4` importer tests, `13/13` Chromium academic scenarios, 10-step iPhone QA. |
| 9 | **Security** | [`docs/SECURITY.md`](../SECURITY.md) + [`docs/v5/INDEPENDENT_SECURITY_REPORT.md`](./INDEPENDENT_SECURITY_REPORT.md) + [`docs/v5/CSP_VERIFICATION_REPORT.md`](./CSP_VERIFICATION_REPORT.md) | Hash-pinned CSP, peppered tokens, Web Push allowlist, cross-faculty isolation. |
| 10 | **Operational Runbook & Monitoring** | [`docs/v5/FREE_TIER_CAPACITY_REPORT.md`](./FREE_TIER_CAPACITY_REPORT.md) (Section 4) + [`docs/v5/CONTINGENCY_HOTFIX_PLAN.md`](./CONTINGENCY_HOTFIX_PLAN.md) | `50%/70%/85%/95%` quota thresholds, daily/weekly checklists, Dec 22/27/Jan 1 calendar gates. |
| 11 | **Free Tier Capacity & Limits** | [`docs/v5/FREE_TIER_CAPACITY_REPORT.md`](./FREE_TIER_CAPACITY_REPORT.md) + [`docs/v5/INFRASTRUCTURE_LIMITS.md`](./INFRASTRUCTURE_LIMITS.md) + [`scripts/free-tier-capacity-calculator.mjs`](../../scripts/free-tier-capacity-calculator.mjs) | Verified `2026-12-15` quotas, 28–31d mixed model, live Cloudflare V8 CPU `1.825 ms` P50. |
| 12 | **Changelog & Known Limitations** | [`CHANGELOG.md`](../../CHANGELOG.md) + [`docs/KNOWN_ISSUES.md`](../KNOWN_ISSUES.md) | Updated through `v5.0.0` pre-release; stale `v3.0.0` issues retired. |
| 13 | **Authorship, Licensing, Privacy & Legal** | [`docs/v5/LEGAL_LICENSING_PRIVACY_REPORT.md`](./LEGAL_LICENSING_PRIVACY_REPORT.md) + [`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md) | Dependency & font licenses, LNU non-affiliation, Privacy/Terms readiness, Vercel Hobby non-commercial rule. |
| 14 | **Owner Decisions & Release Readiness** | [`docs/v5/OWNER_DECISION_CARDS.md`](./OWNER_DECISION_CARDS.md) + [`docs/v5/RELEASE_READINESS_MATRIX.md`](./RELEASE_READINESS_MATRIX.md) | 5 owner decision cards + final release blocker list. |
