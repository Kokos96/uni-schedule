# External Auditor Handover (Codex / Independent Reviewer)

- **Updated:** 2026-12-08
- **Repository:** `/home/kostia/projects/rozklad`
- **Target Branch for External Review:** `v5/wave5-independent-reaudit` (base code commit `38bf68ed130251486db1f0b0c3b40a4cd9c3ac74`)
- **Production Reference (Frozen):** `main` / `v4.4.2` (`a07777d79de0237aa612c121e30f8ec1362fe118`, SW39)
- **Isolated Toolchain Candidate:** `v5/toolchain-upgrade-candidate` (`cff096ac6915c18e6c29803548697cd9d254e390`)

## Independence Disclosure
Wave 5 used 5 fresh read-only `research` subagent contexts (no shared history of Waves 1A–4 implementation) coordinated within the same Antigravity/Gemini session. External review by an independent model/tool (e.g., Codex) is strongly recommended to eliminate single-model blind spots.

## Priority Areas for External Review
1. Verify Wave 5 P1/P2 findings before remediation: `V5-052` (failed startup rollback), `V5-044` (Merge v1 stomp), `V5-048` (Replace settings leak), `V5-026` (Cron 5-min tail starvation & retry subrequest overshoot), `V5-030` (`group_name_norm` dead index), `V5-016`/`V5-017` (frontend 2027 backfill & empty-window cache discard), `V5-037` (Clear All academic completions), `V5-053` (unpinned `npx tsx`), `V5-054` (lazy `releases` deep-link race).
2. Re-verify `vercel.json` hash-pinned CSP (`script-src`) & `workers/api/src/` auth/IDOR/SSRF boundaries.
3. Inspect `git diff a07777d..38bf68e` for any subtle regressions missed by our 5 subagents.

## Quick Verification Commands (Node 22.13+)
```bash
npm run check:all
npx tsx workers/api/scripts/wave2-benchmark.ts after /tmp/bench.json
```
