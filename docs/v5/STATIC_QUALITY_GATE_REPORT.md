# UNI SCHEDULE v5.0.0 — STATIC QUALITY GATE REPORT (`V5-057`)

- **Change (`471e133`):** Upgraded `scripts/static-quality-gate.mjs`:
  - Added `public/sw.js` to first-party scan scope (**148** production source files scanned, up from 147).
  - Added multi-line template literal SQL interpolation detection across `workers/api/src/`.
  - Audited all 3 dynamic SQL clause sites (`academic.ts:216`, `push.ts:541`, `universities.ts:414`) — all construct static parameterized clauses with values bound via `.bind(...)`.
  - Added positive and negative behavioral fixtures in `tests/unit/w5b4StaticQualityGate.test.ts` (4/4 PASS).
- **Reviewer Hygiene Note (`111c2b1e`):** Stray unused `// sql-safe-clause` comment at `workers/api/src/routes/push.ts:256` noted for Wave 5B.5 cleanup.
