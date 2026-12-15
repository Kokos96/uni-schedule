# Uni Schedule v5.0.0 — Staging Deployment Plan (Pre-Wave 6)

- **Updated:** 2026-12-08
- **Gate Prerequisite:** Must first complete targeted **Wave 5B Pre-Staging Remediation** (closing Wave 5 P1/P2 findings: `V5-052`, `V5-053`, `V5-044`, `V5-048`, `V5-026` 5-min Cron starvation & subrequest budget, `V5-030` `group_name_norm`, `V5-016`/`V5-017` frontend gaps, `V5-037`, `V5-054`, `V5-055`).
- **Staging Topology:**
  1. Isolated Cloudflare Worker (`env.staging`) + isolated Staging D1 database (seeded with anonymized synthetic fixtures, zero production user data).
  2. Vercel Preview deployment pointing `VITE_API_BASE_URL` exclusively to Staging Worker.
  3. Staging `ALLOWED_ORIGINS` pinned strictly to Staging Preview URL (removing legacy preview URLs from `wrangler.toml:27`).
  4. Staging `REQUIRE_TOKEN_PEPPER = "true"` with dedicated staging-only secrets (`TOKEN_PEPPER`, `VAPID_*`, `RELEASE_ADMIN_TOKEN`).
- **Smoke & Verification Gates:** Health `200`, `405` on `POST /api/health`, strict CSP `0` violations, D1 `0001..0012` fresh + `0011->0012` upgrade, SW update/rollback, Safe Migration OLD->NEW, and academic dates `2026-12-22`..`2027-01-15`.
- **Rollback Plan:** Staging is isolated; production `v4.4.2` (`a07777d`, SW39) remains 100% untouched.
