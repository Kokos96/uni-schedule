# Uni Schedule v5.0.0 — Independent Mega Re-Audit Report (Wave 5)

- **Date:** 2026-12-08
- **Code Baseline Audited:** `v5/wave4-perf-cleanup-qa` (`38bf68ed130251486db1f0b0c3b40a4cd9c3ac74`) on `v5/wave5-independent-reaudit`
- **Production Reference:** `v4.4.2` (`a07777d79de0237aa612c121e30f8ec1362fe118`, SW39) — **100% UNCHANGED**
- **Overall Release Readiness Verdict:** **`NOT READY FOR PRODUCTION — TARGETED WAVE 5B REMEDIATION REQUIRED BEFORE STAGING`**

## 1. Degree of Independence (Honest Disclosure)
- Executed via **5 independent read-only `research` subagents** launched in clean conversation contexts with zero memory of Waves 1A–4 implementation, instructed to inspect code first and challenge all prior `FIXED_LOCAL` claims:
  1. Independent Frontend & Architecture Auditor (`d28dc44d`)
  2. Independent Backend, D1 & Cron Auditor (`ddc7a87d`)
  3. Independent Security & CSP Auditor (`01d72697`)
  4. Independent PWA, Sync & Safe Migration Auditor (`ea121a0f`)
  5. Independent Build, CI & Test Integrity Auditor (`d93d4810`)
- **Limitation:** All 5 subagents ran on the same model family within the same host session coordinator. True multi-vendor independence requires external review via [EXTERNAL_AUDITOR_HANDOVER.md](./EXTERNAL_AUDITOR_HANDOVER.md) (Codex).

## 2. Key Outcomes
- **Original 51 Findings Re-Verified:** **`28 VERIFIED_FIXED_LOCAL`**, **`22 PARTIALLY_FIXED`**, **`1 REOPENED`** (`V5-044`), **`0 NOT_VERIFIED`**.
- **New Findings Discovered:** **`13`** (`V5-052`..`V5-064`: `2 P1`, `5 P2`, `6 P3`).
- **Total Registry Size:** **`64` findings** (`28 VERIFIED_FIXED_LOCAL`, `22 PARTIALLY_FIXED`, `1 REOPENED`, `13 OPEN`).
- **Why Wave 5 Caught Real Bugs Despite `338/338 PASS` Tests:** Several Waves 1A–4 fixes were verified with unit tests on isolated helpers rather than end-to-end wired flows (e.g., `useAttendance.ts` stamping `nowIso` before `deduplicateAttendanceRecords`, `App.tsx` calling spread-based `updateSettings` during Replace, `w3Wave2Followup.test.ts` testing 1-minute Cron ticks instead of real 5-minute ticks, `group_name_norm` having no writer).
- **Test Integrity Confirmed:** `0` weakened assertions or `.skip`/`.only` across all 8 modified pre-existing test files.

## 3. Must-Fix Blockers Before Staging (Recommended Wave 5B Remediation Scope)
1. **`V5-052` / `V5-045` (P1):** Safe-mode gate + error banner when startup crash recovery fails rollback (never boot & sync on partially wiped `localStorage`).
2. **`V5-048` (P1/P2):** Add `replaceSettings()` in `useSettings.ts` so Backup Replace does not leak old optional fields via object spread.
3. **`V5-044` (P2 REOPENED):** Do not stamp `nowIso` onto undated v1 attendance before `deduplicateAttendanceRecords()` in `useAttendance.ts`.
4. **`V5-026` (P1):** Fix real `*/5 * * * *` Cron tail-subscriber starvation (`diff = 5`) and count retry `fetch()` attempts against `MAX_PUSH_SUBREQUESTS_PER_TICK`.
5. **`V5-030` (P1):** Backfill and populate `university_groups.group_name_norm` on all write paths so Migration `0012` index is actually used.
6. **`V5-016` & `V5-017` (P1):** Fix frontend `useScheduleSource.ts` 2027 backfill bound (`CURRENT_ACADEMIC_SEMESTER`) and pass `allowEmptySlice: true` to `writeCachedSchedule()` for valid empty Winter Session windows.
7. **`V5-053` / `V5-004` (P1):** Pin `tsx` in `devDependencies` (eliminate unpinned `npx tsx`) and tighten `engines.node` to `>=22.13.0 <23.0.0` (`V5-056`).
8. **`V5-037` (P2):** Call `academicCalendar.replaceCompletions(empty)` in `handleClearAll()` so cleared completions cannot resurrect from backend.
9. **`V5-054` & `V5-055` (P2):** Fix lazy `releases` cold-start deep-link race and single-flight follow-up coalescing in `attendanceSync.ts`.
10. **`V5-010`, `V5-022`, `V5-025`, `V5-031`, `V5-058` (P2):** Uniform 401 on unset admin token, leading spans in `lnuParser`, monotonic `last_synced_at` guard on `publishMetadataStmt`, check `meta.changes` in `push.ts`, and stop swallowing real D1 errors as `200 []` in `academic.ts`.
