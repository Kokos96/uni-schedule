# SESSION CHECKPOINT — 2026-12-15 • Uni Schedule v5.0.0-rc.1 (Physical QA A/B/C PASS, SW42 Live)

- **Branch:** `v5/release-candidate`
- **SW42 Regression:** `npm run check:all` **406/406 PASS**, `git diff --check` CLEAN
- **Staging-QA Origin (`SW42`):** `https://uni-schedule-staging-qa.vercel.app` → `https://uni-schedule-q6hddjppm-kokos96.vercel.app` (`v42-34b945f59d111d7cf48602298fec2185a3d5c59ec5cf3c225f6d5287f0cbc2b6`)
- **Preserved Rollback Artifact (`SW41`):** `https://uni-schedule-aqhlvp0xg-kokos96.vercel.app` (`v4.4.2` UI + `CACHE_VERSION = 'v41'`)
- **Physical iPhone QA:** Phase A (`SW39`) **PASS**, Phase B (`SW40` + Safe Migration) **PASS**, Phase C (`SW41`) **PASS**; post-rollback `SW41 → SW42` live & ready for optional 1-click verify
- **Canonical Defect Registry:** `63 VERIFIED_FIXED_LOCAL`, `1 ACCEPTED_RISK` (`V5-005`), `0 PARTIALLY_FIXED`, `0 OPEN`; `U59 VERIFIED_FIXED_LOCAL`
- **Production Baseline (FROZEN):** `v4.4.2` / `SW39` / `a07777d79de0237aa612c121e30f8ec1362fe118` (`https://uni-schedule-opal.vercel.app`)
- **State:** `FINAL_OWNER_GATE_GO_NOGO` (NO production deployment until explicit Owner GO).
