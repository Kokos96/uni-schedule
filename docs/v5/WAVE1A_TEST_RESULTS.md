# UNI SCHEDULE v5.0.0 — WAVE 1A TEST RESULTS (`v5/wave1-data-sync-ci`)

- **Run Date:** `2026-12-08`
- **Runtime:** Node `v22.23.5` (`.nvmrc: 22`), npm `10.9.9`
- **Branch / HEAD:** `v5/wave1-data-sync-ci` @ `96121c3` (pre-docs commit; all code & test commits verified)

## 1. Baseline vs Wave 1A Verification Matrix

| Gate / Suite | Production Baseline (`a07777d`) | Wave 1A (`v5/wave1-data-sync-ci`) | Delta / Notes |
|---|---|---|---|
| Frontend `npm run typecheck` | PASS | **PASS** | 0 errors |
| Backend `npm run typecheck:api` | PASS | **PASS** | 0 errors |
| Static Quality Gate (`npm run lint:static`) | Not configured | **PASS (137 files, 0 violations)** | New strict gate (`W1A-11`) |
| Frontend Unit Suite (`npm run test:unit`) | 211/211 PASS (37 suites) | **225/225 PASS (42 suites, 0 fail)** | `+14` new deterministic regression tests |
| Backend Unit/Integration (`npm run test:api`) | **33/34 PASS, 1 FAIL** (`releases.test.ts:384`) | **45/45 PASS (11 suites, 0 fail)** | Fixed `V5-001` via catalog DI + `+11` new backend tests |
| Production Build (`npm run build`) | PASS (`527.65 kB` / `157.41 kB` gz) | **PASS (`7.96s`, `531.08 kB` / `158.59 kB` gz)** | `+3.43 kB` raw (`+1.18 kB` gz) |
| `git diff --check` | PASS | **PASS** | 0 whitespace / conflict errors |

## 2. New Regression Test Suites Added in Wave 1A (`9` New Suites, `25` New Assertions)
- `tests/unit/w1a01AcademicDateBomb.test.ts` (4/4 PASS): `2026-12-31`, `2027-01-01`, `2027-01-02`, future `unverified_period`, Autumn 2026 preservation, Europe/Kyiv New Year midnight rollover.
- `workers/api/tests/w1a02WinterCache.test.ts` (1/1 PASS): Valid empty LNU page advances `covered_to`, preserves historical rows, 2nd request hits cache (`0` upstream calls).
- `tests/unit/w1a03CancelledLessons.test.ts` (1/1 PASS): Cancelled status propagation, excluded from active `filterLessons`, raw record preserved.
- `workers/api/tests/w1a04PushParity.test.ts` (3/3 PASS): Lecture vs Practice distinct slots, shared `Потік` lecture preserved, Friday parallel collapse.
- `workers/api/tests/w1a05GroupCanonicalization.test.ts` (4/4 PASS): Exact match, Latin homoglyph `ФЕП-33c -> lnu:ФЕП-33с`, unknown/sentinel untouched, ambiguous match rejected.
- `workers/api/tests/w1a06D1Concurrency.test.ts` (3/3 PASS): Same-ms concurrent writes (no 2× dup), stale-after-new protection, atomic rollback on partial write failure.
- `tests/unit/w1a07PwaUpdateLifecycle.test.ts` (4/4 PASS): First-visit user-confirmed reload, no unsolicited reload, reload-loop prevention (+ `h01UpdateBannerLifecycle.test.ts` 4/4 PASS).
- `tests/unit/w1a08AttendanceQueue.test.ts` (3/3 PASS): 0 / 1 / 250 / 1200 chunking, byte cap splitting, invalid legacy `lessonId`/date quarantine.
- `tests/unit/w1a09StaleAttendanceRace.test.ts` (2/2 PASS): Latest-state remote merge preserves in-flight toggles/imports & pending LWW.

*Honest limitation:* All tests above ran locally in Node 22 with synthetic fixtures/mocks. Live Cloudflare Staging, Vercel Preview, and physical iOS Safari/PWA acceptance remain required before any production release (Gate G5).
