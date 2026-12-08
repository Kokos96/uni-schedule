# UNI SCHEDULE v5.0.0 — FINDINGS TRACEABILITY MATRIX (ALL 51 IDs)

- **Reconciliation Check:** `51 / 51` findings (`V5-001`..`V5-051`) verified present and explicitly assigned to an implementation wave. Zero IDs omitted.
- **Explicitly Reconciled IDs (previously unmentioned in executive summary):**
  - **`V5-015` (P3, `both` -> `Wave 1B / V5.07 Security`):** Permissive localhost CORS fallback (`security.ts:3-7`), `workers_dev = true`, and diagnostics `'no URLs'` claim including full `controllerScript` origin (`viewportSnapshot.ts:109`).
  - **`V5-021` (P2, `both` -> `Wave 1B / V5.07 Security`):** Untrusted `facultyId` query param in `handleGetScheduleHistory` (`universities.ts:969,1051,1125`) can poison shared `university_groups.faculty_id` in D1.
  - **`V5-044` (P2, `both` -> `Wave 3 / V5.08 Safe Migration`):** Legacy v1 undated backup records overwrite newer dated local attendance records during Merge (`backup.ts:1164-1174`).

| ID | Sev | Conf | Baseline | Assigned Wave | Status | Dependencies | Acceptance Criteria (Summary) |
|---|---|---|---|---|---|---|---|
| **V5-001** | `P1` | High | `both` | Wave 1A (V5.06) | `FIXED_LOCAL` | V5-002 | All 34/34 backend tests PASS independent of future RELEASES_CATALOG version additions. |
| **V5-002** | `P2` | High | `both` | Wave 1A (V5.06) | `FIXED_LOCAL` | V5-001, V5-004 | PR CI workflow runs green on Node 22 covering frontend + backend tests and builds. |
| **V5-003** | `P3` | High | `both` | Wave 4 (V5.09-V5.10) | `OPEN` | None | Single source of truth for version verified by unit test; /api/health matches deployed Worker version. |
| **V5-004** | `P2` | High | `both` | Wave 1A (V5.06) | `FIXED_LOCAL` | None | `npm ci && npm run test:unit` succeeds offline deterministically on Node 22. |
| **V5-005** | `P2` | High | `both` | Wave 4 (V5.09-V5.10) | `OPEN` | V5-006 | Main entry chunk < 400 kB raw (< 125 kB gzip) with zero visual/motion regressions. |
| **V5-006** | `P2` | High | `safe-migration-candidate (8999fbc)` | Wave 4 (V5.09-V5.10) | `OPEN` | V5-005 | Safe Migration adds <= 3 kB to the eager entry chunk. |
| **V5-007** | `P1` | High | `both` | Wave 1B (V5.07 Security) | `FIXED_LOCAL` | V5-019 | Non-allowlisted push endpoints rejected with 400; redirects fail closed; unit tests cover FCM/Apple/Mozilla/WNS. |
| **V5-008** | `P1` | High | `both` | Wave 1B (V5.07 Security) | `FIXED_LOCAL` | None | All 6 security headers verified on live preview/prod; zero CSP console violations across all tabs, Google Fonts, Worker API, and SW registration. |
| **V5-009** | `P2` | High | `both` | Wave 1B (V5.07 Security) | `FIXED_LOCAL` | None | All auth/private API responses include `Cache-Control: no-store` verified by backend tests. |
| **V5-010** | `P2` | High | `both` | Wave 1B (V5.07 Security) | `FIXED_LOCAL` | None | Admin auth uses native timingSafeEqual and dedicated rate-limit bucket verified in releases.test.ts. |
| **V5-011** | `P2` | High | `both` | Wave 1B (V5.07 Security) | `FIXED_LOCAL` | None | All external `<a href>` bindings pass through normalizeExternalUrl(); unit test rejects javascript:/data: URLs. |
| **V5-012** | `P2` | High | `production (v4.4.2)` | Wave 3 (V5.08 Safe Migration) | `FIXED_LOCAL` | V5-032, V5-033, V5-034, V5-013 | 18/18 Backup v3 security unit tests PASS in production build. |
| **V5-013** | `P3` | High | `safe-migration-candidate (8999fbc)` | Wave 3 (V5.08 Safe Migration) | `FIXED_LOCAL` | V5-032 | Unit tests reject `__proto__` eventId and ignore non-portable keys in recovery journal. |
| **V5-014** | `P2` | High | `both` | Wave 1A (lockfile) + Wave 2 (dev deps) | `PARTIALLY_FIXED` | V5-002 | Both root and workers/api have committed lockfiles and 0 high/critical runtime advisories. |
| **V5-015** | `P3` | High | `both` | Wave 1B (V5.07 Security) | `FIXED_LOCAL` | None | controllerScript contains pathname only; Worker CORS fails closed without explicit ALLOWED_ORIGINS. |
| **V5-016** | `P1` | High | `both` | Wave 1A (V5.06) | `FIXED_LOCAL` | None | Unit + API tests pass for dates in Dec 2026, Jan 2027 (winter session), and Feb–Jun 2027 (Spring semester). |
| **V5-017** | `P1` | High | `both` | Wave 1A (V5.06) | `FIXED_LOCAL` | None | Empty valid LNU window caches cleanly, advances covered_to, shows 'free_day', and makes 0 repeat upstream requests within TTL. |
| **V5-018** | `P1` | High | `both` | Wave 1A (V5.06) | `FIXED_LOCAL` | None | Unit test verifies cancelled LNU lessons are excluded from active countdowns/attendance and match backend Push behavior. |
| **V5-019** | `P1` | High | `both` | Wave 1A (V5.06) | `FIXED_LOCAL` | None | Unit tests verify exact parity between frontend filterLessons and backend daily + Friday Push summaries. |
| **V5-020** | `P1` | High | `both` | Wave 1A (V5.06) | `FIXED_LOCAL` | None | Saving Latin-homoglyph groupId resolves to canonical group across schedule, academic calendar, and Push Cron. |
| **V5-021** | `P2` | High | `both` | Wave 1B (V5.07 Security) | `FIXED_LOCAL` | None | Untrusted facultyId query param never mutates university_groups.faculty_id (verified by backend test). |
| **V5-022** | `P2` | High | `both` | Wave 3 (V5.08 UX/Parser) | `FIXED_LOCAL` | None | New parser unit tests pass for all 4 edge cases alongside all existing LNU fixtures. |
| **V5-023** | `P2` | High | `both` | Wave 3 (V5.08 UX/Parser) | `FIXED_LOCAL` | None | Timezone unit tests verify 00:30 Kyiv window and 23:55/midnight boundary. |
| **V5-024** | `P2` | High | `both` | Wave 3 (V5.08 UX/Parser) | `FIXED_LOCAL` | None | Multi-day event on middle day is counted as upcoming/active and inside session interval. |
| **V5-025** | `P1` | High | `both` | Wave 1A (V5.06) | `FIXED_LOCAL` | None | Concurrent refresh integration test leaves exact 1x lesson set in D1. |
| **V5-026** | `P1` | High | `both` | Wave 2 (V5.07 Backend/D1) | `FIXED_LOCAL` | V5-007, V5-027 | Load simulation at 500 users runs in <2s with O(batches) D1 reads, cached VAPID key, and 0 lost deliveries under subrequest cap. |
| **V5-027** | `P1` | High | `both` | Wave 1B (V5.07 Security) | `FIXED_LOCAL` | None | Timeout unit tests confirm stale-cache fallback triggers within 8s and slow push aborts within 5s. |
| **V5-028** | `P1` | High | `both` | Wave 2 (V5.07 Backend/D1) | `FIXED_LOCAL` | V5-029 | Daily cleanup deletes expired rows without touching history_backfill markers; verified on local D1 test. |
| **V5-029** | `P2` | High | `both` | Wave 2 (V5.07 Backend/D1) | `FIXED_LOCAL` | None | EXPLAIN QUERY PLAN confirms index seeks on all 3 queries; staging D1 migration succeeds. |
| **V5-030** | `P2` | High | `both` | Wave 2 (V5.07 Backend/D1) | `FIXED_LOCAL` | V5-029 | Unknown group lookup is O(1) indexed; device link #11 returns 429/400. |
| **V5-031** | `P2` | High | `both` | Wave 2 (V5.07 Backend/D1) | `FIXED_LOCAL` | None | Backend unit tests cover future-timestamp clamping, atomic endpoint ownership, concurrent partial pref updates, and cutoff reset. |
| **V5-032** | `P2` | High | `both` | Wave 2 (V5.07 Backend/D1) | `FIXED_LOCAL` | None | Repeated GETs within 15 min perform 0 last_seen_at writes; unhandled errors emit sanitized structured logs. |
| **V5-033** | `P1` | High | `both` | Wave 3 (V5.08 UX/Parser) | `FIXED_LOCAL` | None | Unit test confirms resetSettings() preserves live universityProfile while resetting theme/subgroup/department defaults. |
| **V5-034** | `P1` | High | `both` | Wave 3 (V5.08 UX/Parser) | `FIXED_LOCAL` | None | Deadlines subject picker lists subjects from active live group; verified by unit test. |
| **V5-035** | `P1` | High | `both` | Wave 3 (V5.08 UX/Parser) | `FIXED_LOCAL` | None | Swipe-dismiss immediately releases pointer events and exits in <=16ms without replaying spring exit. |
| **V5-036** | `P1` | High | `both` | Wave 3 (V5.08 UX/Parser) | `FIXED_LOCAL` | None | Escape closes only inner PremiumSelect; Tab stays trapped inside mobile PremiumSelect dialog. |
| **V5-037** | `P2` | High | `both` | Wave 3 (V5.08 UX/Parser) | `FIXED_LOCAL` | None | After 'Clear All Data' + online reload, attendance, notes, deadlines, and academic completions remain empty. |
| **V5-038** | `P2` | High | `both` | Wave 3 (V5.08 UX/Parser) | `FIXED_LOCAL` | None | All 5 items verified via unit/component tests and Playwright mobile/desktop checks. |
| **V5-039** | `P1` | High | `both` | Wave 1A (V5.06) | `FIXED_LOCAL` | None | Unit test verifies user-confirmed applyUpdate() reloads even when `hadControllerAtMount === false`. |
| **V5-040** | `P1` | High | `both` | Wave 1A (V5.06) | `FIXED_LOCAL` | None | Syncing 1,200 queued attendance mutations succeeds in 5 chunks with 0 queue leftovers. |
| **V5-041** | `P1` | High | `both` | Wave 1A (V5.06) | `FIXED_LOCAL` | V5-040 | Unit test with concurrent toggles + mock async sync proves zero reverted records. |
| **V5-042** | `P2` | High | `both` | Wave 3 (V5.08 UX/Parser) | `FIXED_LOCAL` | None | Offline E2E verifies /manifest.json, /icons/icon-192.png, and all lazy tabs load 200 offline immediately after fresh install. |
| **V5-043** | `P2` | High | `both` | Wave 3 (V5.08 UX/Parser) | `FIXED_LOCAL` | None | JSON download succeeds reliably on physical iOS Safari & standalone PWA. |
| **V5-044** | `P2` | High | `both` | Wave 3 (V5.08 Safe Migration) | `FIXED_LOCAL` | None | Unit test confirms dated local record wins over undated incoming v1 record. |
| **V5-045** | `P1` | High | `safe-migration-candidate (8999fbc)` | Wave 3 (V5.08 Safe Migration) | `FIXED_LOCAL` | V5-013 | E2E test with pre-seeded recovery journal proves UI immediately renders pre-import snapshot and survives subsequent sync. |
| **V5-046** | `P1` | High | `safe-migration-candidate (8999fbc)` | Wave 3 (V5.08 Safe Migration) | `FIXED_LOCAL` | None | Unit + Playwright tests confirm card stays mounted across rapid taps/focus events and recovers after keyboard close. |
| **V5-047** | `P1` | High | `safe-migration-candidate (8999fbc)` | Wave 3 (V5.08 Safe Migration) | `FIXED_LOCAL` | None | Normal Push users see 0 flash of backup banner on Settings navigation; imported users see it until re-subscribed. |
| **V5-048** | `P2` | High | `safe-migration-candidate (8999fbc)` | Wave 3 (V5.08 Safe Migration) | `FIXED_LOCAL` | V5-045 | Unit tests cover quota-swap rollback, clean Replace without field leaks, and immediate seenReleaseIds state sync. |
| **V5-049** | `P3` | High | `both` | Wave 4 (V5.09-V5.10) | `OPEN` | None | Typecheck, all unit/API tests, and build pass after pruning. |
| **V5-050** | `P3` | High | `both` | Wave 4 (V5.09-V5.10) | `OPEN` | V5-002 | Build marker bump does not break behavioral tests; docs/TESTING.md reflects real commands. |
| **V5-051** | `P3` | High | `both` | Wave 4 (V5.09-V5.10) | `OPEN` | None | Each sub-item verified by targeted unit test. |
