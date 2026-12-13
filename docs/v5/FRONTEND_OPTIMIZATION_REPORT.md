# Wave5B.5 final local evidence — 2026-12-13

Entrytargetmet; warmcausalregressionfixunproven. V5-005PARTIALLY_FIXED; nofullApp render/profilerclaim.

FullcurrentOwnerGate: [WAVE5B5_REPORT.md](WAVE5B5_REPORT.md); [independentreview](INDEPENDENT_WAVE5B5_REVIEW.md). Oldercontentbelowhistorical, notcurrentstatus.

---

# Wave 4 — Frontend Optimization Report (`V5-005`, `V5-006`)

- **Updated:** 2026-12-08
- **Commit:** `8c82efe`
- **Targets:** Entry `index-*.js` `< 400 kB` raw AND `< 125 kB` gzip, without fake `manualChunks` shell games and without breaking animations, gestures, or synchronous startup recovery.
- **Achieved:** **`395.56 kB` raw (`-31.6%`) / `115.28 kB` gzip (`-32.7%`)** — **BOTH targets exceeded**.
- **CSS Reduction:** `index-*.css` reduced from `81.19 kB` (`16.16 kB` gz) to **`74.48 kB` (`14.98 kB` gz)** via lazy-splitting `DesktopWinterFrame.css` (`6.71 kB`).
- **Regression Guard:** `tests/unit/w4BundleSplitGuard.test.ts` (`3/3 PASS`) locks in static-import boundaries on `App.tsx`, `useScheduleSource.ts`, and `main.tsx`.
- **Browser Verification:** `w4_strict_csp_and_e2e.py` verified all 5 tabs (`Розклад`, `Дедлайни`, `Статистика`, `Довідник`, `Опції`), `0` page errors, `0` console errors, `0` CSP violations.
