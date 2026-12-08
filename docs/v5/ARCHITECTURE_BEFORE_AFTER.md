# Wave 4 — Architecture Before vs After

| Architectural Boundary | Before Wave 4 (Wave 3 `f217b2e`) | After Wave 4 (`v5/wave4-perf-cleanup-qa`) |
| :--- | :--- | :--- |
| Startup entry (`index-*.js`) | `578.07 kB` raw / `171.36 kB` gz (Vite `>500 kB` warning) | **`395.56 kB` raw / `115.28 kB` gz** (**-31.6% / -32.7%**, 0 warnings) |
| Startup CSS (`index-*.css`) | `81.19 kB` raw / `16.16 kB` gz | **`74.48 kB` raw / `14.98 kB` gz** (**-6.71 kB raw**) |
| `backup.ts` & `NotificationsSettingsSection` | Statically pulled into `index-*.js` via `App.tsx` & 4 hooks | Isolated inside lazy `SettingsView` chunk; startup uses `backupMerge.ts` + `events.ts` |
| `RELEASES_CATALOG` prose | Statically bundled in `index-*.js` (`23.24 kB`) | Lazy `releases-*.js` (`20.73 kB`) hydrated post-mount; startup uses `releaseMeta.ts` |
| `lnuAdapter` + `lnuParser` | Statically bundled in `index-*.js` (`22.02 kB`) | Dynamically imported via `registry-*.js` (`12.06 kB`) on async sync/history |
| `ModalDrawer` + `useBottomSheetSwipe` | Statically bundled in `index-*.js` via `AcademicSessionSheet` | Split into shared lazy chunks (`ModalDrawer` `5.55 kB` + `useBottomSheetSwipe` `4.73 kB`) |
| `DesktopWinterFrame` / `SnowfallLayer` / `CozyWinterScene` | Statically bundled in `index-*.js` | Lazy-loaded on demand (`DesktopWinterFrame` only on `>= 1024px`) |
| CSP `script-src` (`vercel.json`) | `script-src 'self' 'unsafe-inline'` | **`script-src 'self' 'sha256-...'` (3 deterministic hashes, 0 `'unsafe-inline'`)** |
| Startup Crash Recovery (`V5-045`) | Synchronous before `createRoot()` | **Preserved 100% synchronous before `createRoot()`** + retains journal on rollback error |
| Version Contract (`V5-003`) | Drifted (`4.4.2` / `4.3.2` / `1.0.0`) | Unified `4.4.2` across frontend, backup, Worker `package.json`, and `/api/health` |
