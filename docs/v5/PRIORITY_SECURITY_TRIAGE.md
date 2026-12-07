# UNI SCHEDULE v5.0.0 — PRIORITY SECURITY TRIAGE & WAVE 1B PROPOSAL

> **Posture:** Strictly defensive, read-only triage. **Zero Wave 1B code changes implemented.** Production untouched.

## 1. Re-Evaluation of Priority Security Findings

| ID | Sev | Reachability & Prerequisites | Real Production Impact | Emergency Hotfix Needed? | Assigned Package |
|---|---|---|---|---|---|
| **V5-007** | `P1` | **Directly reachable without prior account.** `POST /api/auth/register` is open; attacker can register a `live` profile and subscribe any public HTTPS URL (`push.ts:9-21`). Worker POSTs VAPID-signed payloads with `redirect: 'follow'` & no timeout. | Outbound SSRF from Cloudflare Worker egress, VAPID JWT/subject exposure to untrusted domains, and Cron starvation (tarpit holds `MAX_CONCURRENT_DELIVERIES=10` slots). | **Recommended for Wave 1B (High Priority)** — not an active data-breach P0, but highest-priority backend security fix. | **Wave 1B (`W1B-01`)** |
| **V5-008** | `P1` | **Live on `https://uni-schedule-opal.vercel.app/`.** Verified via `curl -I`: zero `CSP`, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`. Requires either framing (clickjacking) or an XSS vector (currently `0` unsafe DOM sinks found). | Clickjacking risk on destructive Settings actions (Backup Import / Clear All) + uncontained blast radius for `localStorage.syncToken` if any XSS arises. | **Wave 1B (`W1B-02`)** — requires careful Vercel Preview testing to ensure Google Fonts, Worker API, and SW registration have 0 CSP violations. | **Wave 1B (`W1B-02`)** |
| **V5-027** | `P1` | **Reachable via upstream hang or hostile push endpoint.** Zero `AbortSignal.timeout()` on all 5 server-side `fetch()` calls (`lnuAdapter.ts`, `webPush.ts`, `academic.ts`). | Stale-cache fallback bypassed during `dekanat.lnu.edu.ua` hangs; sequential release dispatch stalls permanently in `pending`. | **Wave 1B (`W1B-03`)** — pairs directly with `V5-007` in `webPush.ts`. | **Wave 1B (`W1B-03`)** |
| **V5-021** | `P2` | **Directly reachable without auth** on `GET /api/schedule/history?group=<UNVERIFIED>&facultyId=1019`. | Poisons shared `university_groups.faculty_id` in D1 for uncatalogued groups, showing wrong faculty academic calendar to all students of that group. | **Wave 1B (`W1B-04`)** — trivial, zero-risk 1-line fix (`validation.verified?.facultyId ?? null`). | **Wave 1B (`W1B-04`)** |
| **V5-009 / V5-010 / V5-011 / V5-015** | `P2/P3` | Low-friction defense-in-depth hardening (`Cache-Control: no-store` default, native `crypto.subtle.timingSafeEqual` + admin rate-limit, `normalizeExternalUrl` on 5 external `<a href>`s, fail-closed CORS & pathname-only `controllerScript`). | Prevents proxy token caching, admin timing/brute-force, cached-URL DOM XSS, and misconfigured localhost CORS. | **Wave 1B (`W1B-05`–`W1B-08`)** — clean, isolated, low-regression security bundle. | **Wave 1B** |

## 2. Proposed Wave 1B Scope (`v5/wave1b-security-hardening` — Awaiting Owner Authorization)
1. **`W1B-01` (`V5-007`):** Explicit Web Push provider origin allowlist (FCM, Mozilla, Apple, WNS) in `push.ts` + defense-in-depth re-check & `redirect: 'error'` in `webPush.ts`.
2. **`W1B-02` (`V5-008`):** Global HTTP security headers (`CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`) in `vercel.json` + externalize inline SW script in `index.html`.
3. **`W1B-03` (`V5-027`):** `AbortSignal.timeout()` across all 5 server-side `fetch()` calls (`8s` LNU, `5s` Web Push & academic monitor).
4. **`W1B-04` (`V5-021`):** Block untrusted `facultyId` mutation in `handleGetScheduleHistory`.
5. **`W1B-05` (`V5-009`):** Default `Cache-Control: no-store` in `workers/api/src/security.ts:jsonResponse()`.
6. **`W1B-06` (`V5-010`):** Native SHA-256 + `crypto.subtle.timingSafeEqual` & dedicated `/api/admin/*` rate-limit bucket.
7. **`W1B-07` (`V5-011`):** Wrap all 5 external `<a href>` renderers with `normalizeExternalUrl()`.
8. **`W1B-08` (`V5-015`):** Fail-closed CORS fallback in prod, `Referrer-Policy: no-referrer` on Worker JSON, pathname-only `controllerScript` in diagnostics.

*No emergency P0 production hotfix is required for security today (`0` active breaches); Wave 1B should execute immediately after Wave 1A approval.*
