# UNI SCHEDULE v5.0.0 — ACADEMIC API & MONITOR INTEGRITY REPORT (`V5-032`, `V5-058`, `V5-062`)

## 1. Academic API Error Semantics (`V5-058` — `866ee62`)

- **Fixed Endpoints:** `GET /api/academic/calendar`, `GET /api/academic/sources`, `GET /api/academic/completions` (`workers/api/src/routes/academic.ts`).
- **Contract:**
  - Confirmed empty database result -> `200 OK` (`events: []` / `sources: []` / `completions: []`).
  - Missing pre-0011 table (`no such table: academic_*`) -> graceful `200 OK` with `Cache-Control: no-store`.
  - Real D1 outage / timeout / SQLITE_BUSY / malformed DB error -> **`503 DATABASE_UNAVAILABLE`** with sanitized Ukrainian message and structured `console.error` log (zero SQL/stack/shard diagnostic leakage).
- **Frontend Safety Verified:** `src/hooks/useAcademicCalendar.ts:166-169` checks `if (!res.ok) { setIsOfflineCached(true); return; }` — cached exams/credits are **preserved** on `503` and never wiped to `[]`.
- **Relation to Deferred Wave 5C (`U59`):** `V5-058` eliminates silent D1-error masking as empty `200 []`, which removes one class of false-empty exam screens, but does NOT diagnose or close cross-faculty `U59` (FEKT vs Foreign Languages).

## 2. Source Monitor URL Security (`V5-062` — `866ee62`, `c50fefd`)

- `isTrustedAcademicSourceUrl()` enforces:
  - `https:` scheme only (rejects `http:`, `file:`, etc.)
  - No credentials (`username`/`password`), no non-default `port`
  - Rejects IPv4, IPv6, `localhost`, `.local`, `.internal`, and degenerate leading-dot hosts (`.lnu.edu.ua`)
  - Strict official university allowlist: `lnu.edu.ua` or `*.lnu.edu.ua`
- Outbound `HEAD` probes enforce `redirect: 'error'` and `AbortSignal.timeout(5_000)`.
- Non-2xx or network failures update `last_checked_at` only — they NEVER clear `events_count` or treat an unreachable source as absent exams.

## 3. Academic Freshness Monitor Lifecycle (`V5-032` — `866ee62`)

- Wired into `runNotificationCron` (`workers/api/src/push/scheduler.ts`) strictly during the low-traffic **`03:05–03:09 Europe/Kyiv`** maintenance window (immediately after `03:00–03:04` `pruneOperationalTables`).
- Bounded to `LIMIT 3` conditional `HEAD` probes (`If-None-Match` / `If-Modified-Since`) with a 6-hour cooldown — zero impact on peak daytime push ticks and zero additional remote Cron triggers.
- **Residual Note:** Cycling ~19 faculties at `LIMIT 3`/day takes ~7 days; DST spring-forward skips 03:05 once/year.
