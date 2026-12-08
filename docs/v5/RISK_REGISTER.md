# Uni Schedule v5.0.0 — Risk Register (Updated Post-Wave 4)

- **Updated:** 2026-12-08

| Risk ID | Severity | Status | Description & Mitigation / Contingency |
| :--- | :---: | :---: | :--- |
| `RISK-SAFE-MIGRATION` | High | **BLOCKED FOR PRODUCTION** | Safe Migration / Backup v3 is `LOCAL INTEGRATION VERIFIED / PHYSICAL ACCEPTANCE PENDING`. Must pass physical iOS Safari, Android Chrome, and Desktop acceptance before any production rollout. |
| `RISK-ACADEMIC-DATES` (`V5-016` / `V5-017`) | Medium | **MONITORED** | Hardcoded verified LNU session/vacation contingency milestones: **`2026-12-22`** (winter session start), **`2026-12-27`** (holiday/exam transition), **`2027-01-01`** (winter vacation / new-year boundary). Re-verify against official LNU announcements prior to those dates. |
| `RISK-TOOLCHAIN-MAJORS` (`V5-014`) | Low/Med | **DEFERRED TO OWNER** | `2` root dev advisories (`vite@5`/`esbuild`) and `6` backend dev-CLI advisories (`wrangler@4`). `0` production runtime advisories. Major upgrade proposals in `TOOLCHAIN_UPGRADE_REPORT.md`. |
| `RISK-CSP-DRIFT` (`V5-008`) | Low | **MITIGATED** | Hash-pinned CSP `script-src` could break if `src/themeBootstrap.ts` or `index.html` inline script changes without updating `vercel.json`. Mitigated by automated `tests/unit/w4CspScriptHashGuard.test.ts` inside `npm run check:all`. |
