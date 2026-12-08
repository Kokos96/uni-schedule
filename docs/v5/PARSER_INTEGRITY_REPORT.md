# UNI SCHEDULE v5.0.0 — LNU PARSER & ACADEMIC DATA INTEGRITY REPORT (`PARSER_INTEGRITY_REPORT.md`)

- **Date:** `2026-12-08`
- **Findings Closed (`FIXED_LOCAL`):** `V5-022`, `V5-023`, `V5-024` (commit `7aecb09`)

## 1. `V5-022` — LNU HTML Parser Edge Cases (`htmlStructure.ts`, `lnuParser.ts`)
- **Literal `<` in Subject Text:** `parseHtmlStructure()` now checks `/[a-zA-Z/!?]/` immediately after `<`; non-tag `<` (e.g., `Алгоритми (n < 10)`) is preserved as literal text instead of swallowing `</span>` and corrupting teacher/room.
- **Single-Digit Hours (`8:30`):** Time regex widened to `/\b\d{1,2}:\d{2}\b/g` with zero-padding (`8:30 -> 08:30`).
- **Subgroup Variants:** Widened regex to `/(?:підгрупа|підгр\.|підг\.)\s*[12]\b/i`.
- **Mixed `p_name` + `wish_gr_2` Blocks:** Splits cleanly on standalone `wish_gr_2` spans so co-occurring lessons are never merged.
- **Verification:** `19/19 PASS` across `tests/unit/lnuParser.test.ts` + `tests/unit/w3GroupBParserTzSw.test.ts`. Zero upstream LNU server traffic generated.

## 2. `V5-023` — Europe/Kyiv Rolling Window & Midnight Cron Wrap
- `LnuAdapter.fetchSchedule()` anchors the rolling `[-3d, +14d]` window to `getKyivIsoDate()` instead of UTC `new Date()`, preventing 1-day backward drift during `00:00–02:59` Kyiv time.
- `isTimeInCronWindow()` in `workers/api/src/push/scheduler.ts` uses modular wrap-around `((currentMinutes - targetMinutes + 1440) % 1440) < windowMinutes`, making `23:56–23:59` notification times reachable at the `00:00` Cron tick.
- Preserves all `V5-016` / `V5-017` academic continuity fixes (no hardcoded date-bomb).

## 3. `V5-024` — Multi-Day Academic Session Events (`endDate`)
- `isDateInConfirmedSessionInterval()` and `computeAcademicSessionSummary()` now evaluate `effectiveEnd = event.endDate >= event.date ? event.endDate : event.date`, preventing active multi-day credit/exam windows from being misclassified as overdue or outside session.
