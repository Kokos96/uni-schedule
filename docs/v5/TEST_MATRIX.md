# UNI SCHEDULE v5.0.0 — TEST MATRIX & VERIFICATION PLAN (`V5.05`)

## 1. Current Baseline Test Inventory (`2026-12-07`, Node `v22.23.5`)

| Suite | Runner | Baseline `main` (`a07777d`) | Candidate (`8999fbc`) | Known Issues |
|---|---|---|---|---|
| Frontend Typecheck | `npx tsc --noEmit` | **PASS** | **PASS** | `tsconfig.json` excludes `tests/` (`V5-002`) |
| Frontend Unit Tests | `npm run test:unit` | **211/211 PASS** (37 suites) | **229/229 PASS** (41 suites) | Fails on Node 18 (`V5-004`); `tsx` undeclared; 8 brittle source-regex files (`V5-050`) |
| Backend Typecheck | `cd workers/api && npm run typecheck` | **PASS** | **PASS** | Excludes `tests/` |
| Backend Unit/Integration | `npx tsx --test workers/api/tests/*.test.ts` | **33/34 PASS, 1 FAIL** | **33/34 PASS, 1 FAIL** | `releases.test.ts:384,396` fails (`V5-001`) |
| Backend Local D1 & Matrix | `workers/api/tests/*.test.mjs` / `.py` | Not in npm script | Not in npm script | Fragmented runners (`V5-002`) |
| Isolated Safe Migration E2E | Chromium Playwright (synthetic data) | N/A | **PASS** (0 page errors) | Does NOT replace physical iOS Safari/PWA acceptance |

## 2. Uncovered / Under-Tested Production Modules
- **Hooks without direct unit tests:** `useAttendance`, `useDeadlines`, `useNotes`, `useTheme`, `useKeyboardViewport`, `useMediaQuery`, `useTodayDate`.
- **Services/Utils without direct unit tests:** `src/services/pushClient.ts`, `src/utils/offlineReadiness.ts`, `src/utils/academicDayCoverage.ts`.

## 3. Required v5.0.0 Verification Matrix (Per Remediation Wave)

| Area | Automated Unit / API Tests to Add | E2E / Staging / Physical Gate |
|---|---|---|
| **Academic / Date-Bomb (`V5-016..V5-024`)** | 2027-01-01 & Spring 2027 bounds; empty LNU window cache; cancelled lessons; Friday/parallel parity; homoglyph canonicalization; parser `<` / `wish_gr_2` / `8:30`; Kyiv midnight; multi-day `endDate` | Staging `/api/schedule` & `/api/academic/calendar` smoke |
| **Backend / D1 / Security (`V5-007..V5-015`, `V5-025..V5-032`)** | Push endpoint allowlist + `redirect: 'error'` + timeout; `Cache-Control: no-store`; native `timingSafeEqual`; concurrent schedule refresh; 500-user Cron load `<2s`; D1 TTL cleanup; `EXPLAIN QUERY PLAN`; TOCTOU & LWW clamping | Vercel Preview CSP header audit (`0` violations); Staging D1 migration `0012` + `d1 export` drill |
| **Frontend UX / a11y (`V5-033..V5-038`)** | Settings Reset preserves `universityProfile`; `DeadlinesView` uses active schedule; nested `Escape` & focus trap; Clear All clears completions & sync; `SidebarNav` modes | Playwright mobile + desktop E2E (`W01-B` instant tap after swipe, keyboard nav) |
| **PWA / Sync / Safe Migration (`V5-039..V5-048`)** | First-visit Update Banner reload; 1,200-record chunked attendance sync; concurrent toggle sync; pre-hydration crash recovery; `ViewportMigrationCard` rapid tap/focus; quota-swap rollback; clean Replace; `seenReleaseIds` sync | Offline E2E (`/manifest.json`, `/icons/*`, lazy tabs) + **Physical iPhone Safari/Standalone PWA acceptance** |
