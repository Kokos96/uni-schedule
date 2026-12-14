# UNI SCHEDULE v5.0.0 — WAVE 5C.2 / 5C.3 REMEDIATION REPORT (U59)

- **Date:** 2026-12-15
- **Branch:** `v5/wave5c2-academic-remediation`
- **Runtime Implementation SHA:** `cebe0eb0e7e35282faf8a89eb30cd52a90311718`
- **Test Checkpoint SHA:** `48ec66534eab517589fef3833b6c31b10781afe2`
- **Codex Pause Handover SHA:** `c65779e992334100711da0aa5fd72695e86a20d5`
- **Production (FROZEN):** `v4.4.2` / `SW39` / `a07777d79de0237aa612c121e30f8ec1362fe118` (UNCHANGED)
- **Contingency Hotfix (Preserved):** `hotfix/v4.4.3-academic-2027` @ `b25c37c96575b677b0d26c6544d71150af0c3436`

## 1. Import Acceptance & Provenance (`dry.json` + `localD1.json`)
- **Total Archive Documents Inspected:** `121` (`10` legacy `.doc` Word97 files: `9` in `1007`, `1` in `1006`).
- **Legacy `.doc` Processing:** `2` fully `parsed` (`1-kurs.doc`, `2-kurs.doc`), `6` `partial`, `2` held in `review` (`Hrafik-zal-klasyky-zyma_2026.doc`, `Hrafik-zal-mizhkult.-zyma_2026.doc` — course-only schedules safely quarantined), `0` runtime failures.
- **Imported Delta (Disposable Local D1):** **`423` new events** across **`90` unique groups**:
  - **Exams:** `+287` (`285` in Faculty `1007` Foreign Languages, `2` in Faculty `1006` Journalism)
  - **Credits:** `+136` (`136` in Faculty `1007` Foreign Languages)
  - **Other event types:** `0` added (`holiday`/`retake`/`semester_start` preserved)
  - **Rejected/quarantined cells:** `105` (ambiguous dates/times/course-only rows never guessed)
  - **Duplicates:** `0` (`repeat import = 1 query, 0 writes, 0 added` in `30 ms`)
  - **Provenance:** 423/423 delta events carry SHA-256 source hash, official `source_url`, and review ledger entry in `dry.json`.
  - **Dataset Total BEFORE -> AFTER:** `3,234` -> **`3,657`** events (`1,599 -> 1,886` exams, `1,630 -> 1,766` credits).

## 2. Faculty Isolation & Academic Cache Acceptance
- **Backend (`workers/api/src/utils/academicScope.ts`, `routes/academic.ts`, `push/scheduler.ts`):**
  - Enforces single catalog group match AND single non-cancelled owner in `academic_events`; rejects mismatched faculty/group (`ФЕП-33с` under `1007`, `МВП-33с` conflicting `1021` vs `1010`) with `scopeStatus: 'invalid_scope', events: [], Cache-Control: no-store`.
  - Checked across all **`1,752` group keys**: **`791`** `ok`, **`960`** `university_only`, **`1`** quarantined (`МВП-33с`).
- **Frontend (`src/hooks/useAcademicCalendar.ts`, `src/utils/academicScope.ts`):**
  - Scoped `uni_schedule_academic_v2:${encodeURIComponent(profileKey)}` cache with `matchesAcademicScope` validation on both wire responses and offline hydration, plus `scopeVersion=2` cache-busting.
  - Legacy `v1` bundles are quarantined (ignored without wiping user notes, deadlines, attendance, or completions).

## 3. Cross-Faculty Coverage & Key Profiles
- **`ІНА-35с` (`1007`, Foreign Languages):** `5` -> **`10`** events (`0 -> 4` exams + `0 -> 1` credit + `5` university-wide): Dec 15 credit (`Ресурси мовних компетентностей`), Dec 19 exam (`Стилістика`), Dec 22 (`Історія мови`), Jan 3 (`Філософія`), Jan 8 (`Друга іноз.мова`). Verified online & offline in Day, Week, and Session views.
- **`ФЕП-33с` (`1005`, ФЕКТ positive control):** `14` events preserved (`2026-12-15`, `2026-12-19`, `2027-01-08`), verified online & offline in Day, Week, and Session views.
- **Full 19-faculty + 4-unit matrix:** updated in `docs/v5/ACADEMIC_COVERAGE_MATRIX.md` and `docs/v5/academic-coverage-matrix.json`.

## 4. Full Regression & Browser Acceptance Matrix
- `types`: **0** | `api-types`: **0** | `final-test-types`: **0** (110/110) | `static`: **0** | `audit`: **0** | `audit-api`: **0** | `build`: **0** | `precache`: **0** | `diff-check`: **0**
- `final-frontend` (`npm run test:unit`): **307/307 PASS** (54 suites)
- `final-backend` (`npm run test:api`): **89/89 PASS** (28 suites) -> **Combined: 396/396 PASS**
- `final-import` (`scripts/academic/test_plan.py`): **4/4 PASS** (`0.896s`)
- `local` (Wrangler/D1/API/Cron): **5/5 PASS**
- **Chromium Browser Acceptance (`ui59_remediation.py` -> `browser-acceptance.json`):** **13/13 PASS** (0 page errors; online/offline Day/Week/Session, rollover `2027-01-08`, invalid `МВП-33с`, cross-faculty poison rejection, legacy `v1` quarantine + user notes preserved, `503` cache preservation, delayed stale response after profile switch, valid empty `NOT_PUBLISHED`). *Physical iPhone/WebKit: NOT TESTED.*

## 5. Free-Tier Resource Impact (`$0/month` Target)
- **D1 Rows Read per `GET /api/academic/calendar` (`localD1.json`):**
  - BEFORE: `3,241–3,250` rows read (full table scan)
  - AFTER: **`25–43` rows read** for valid profiles (**-98.7% to -99.2% reduction!**) and **`7–13` rows read** for `invalid_scope` via `INDEXED BY idx_academic_events_faculty_date` / `idx_academic_events_group_date`!
- **Response Size:** `5.2–8.7 kB` (valid), `173 B` (`invalid_scope`), `Cache-Control: public, max-age=300` (valid) / `no-store` (`invalid_scope`).
- **Import & Storage:** Offline operator-only batch (`0.29s` parse, `1.32s` local D1 write for 423 rows, repeat = `0` writes); DB size `2.64 MB -> 2.92 MB` (+280 KB).
- **Zero per-user parsing, zero N+1 queries, zero Cron frequency increase (`*/5 * * * *` unchanged).** *Local SQLite metrics are NOT live Cloudflare production billing proof.*

## 6. Independent Reviewer Verdict (`13f7f87a`)
- **Verdict:** **`ACCEPT_LOCAL`** — both original Wave 5C.1 defects verified fixed locally.
- **Non-blocking notes recorded:** (1) `checks.txt` updated with `final-backend 0`; (2) no direct Cron unit test for mismatched `faculty_id` (verified by code inspection); (3) cosmetic `setIsOfflineCached(true)` on online `invalid_scope` (`useAcademicCalendar.ts:185`); (4) hardcoded local archive path in offline `scripts/academic/plan.py:12`.

## 7. Production Import / Backfill & Rollback Plan (Gated — NOT Executed)
1. Export production D1 backup (`wrangler d1 export uni-schedule-db --remote`).
2. Rehearse `dry.json` delta on `uni-schedule-staging-db` first and verify `ІНА-35с` + `ФЕП-33с` on staging.
3. On explicit Owner production authorization: deploy backend with `academicScope` + apply idempotent 423-event SQL batch (tagged by deterministic `acad_*` IDs + `source_hash`), verify `repeat = 0 writes`.
4. **Rollback:** Delete solely the 423 deterministic `acad_*` rows matching the Wave 5C import `source_hash` batch (or restore D1 export) + `wrangler rollback` + Vercel instant rollback to `v4.4.2` (`a07777d`).

## 8. Recommended Next Package
**Free Tier Capacity Testing** (`$0/month` ceiling modeling: D1 5M reads/day & 100k writes/day, Workers 100k req/day, 50 external subrequests/invocation Cron ceiling, cache hit-ratio sensitivity, and realistic student concurrency sizing) — strictly awaiting Owner authorization.
