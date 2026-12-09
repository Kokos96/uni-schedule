# Uni Schedule v5.0.0 — Academic Continuity Plan (Priority Watch)

- **Updated:** 2026-12-09
- **Current Production Status:** Frozen at `v4.4.2` (`a07777d79de0237aa612c121e30f8ec1362fe118`, SW39) — still carries pre-v5 `V5-016` (2027 rollover) and `V5-017` (empty winter window) risks.
- **Wave 5 Audit Finding:** Even on the local v5 branch, frontend `useScheduleSource.ts:600-607` (`V5-016`) and `useScheduleSource.ts:410` (`V5-017`) still have residual gaps that are assigned to **Wave 5B.3**.
- **Critical Milestones:**
  - **`2026-12-22`:** Staging readiness review.
  - **`2026-12-27`:** Go/No-Go decision on isolated contingency hotfix for production if full v5.0.0 is not yet live.
  - **`2027-01-01`:** Potential calendar rollover failure on unpatched `v4.4.2` production.
- **Recommendation for Owner:** Given calendar proximity (today is `2026-12-09`, 13 days to `2026-12-22`), consider authorizing **Wave 5B.3 (`V5-016`/`V5-017` + parser/PWA)** immediately next (or alongside **Wave 5B.2** backend/Cron fixes) so a verified academic-continuity build is ready well before `2026-12-22`. No hotfix is published automatically.
