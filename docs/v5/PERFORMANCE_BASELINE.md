# UNI SCHEDULE v5.0.0 — PERFORMANCE BASELINE REPORT (`V5.01 / V5.04`)

## 1. Frontend Build & Bundle Measurements (Node `v22.23.5`, Vite `5.4.21`)

| Chunk / Asset | Production `v4.4.2` (`a07777d`) | Safe Migration (`8999fbc`) | Delta | Notes |
|---|---:|---:|---:|---|
| `dist/assets/index-*.js` (Entry) | **527.65 kB** (`157.41 kB` gz) | **570.11 kB** (`168.68 kB` gz) | **+42.46 kB** (`+11.27 kB` gz) | Exceeds Vite 500 kB warning (`V5-005`, `V5-006`) |
| `dist/assets/react-vendor-*.js` | 133.94 kB (`43.13 kB` gz) | 133.94 kB (`43.13 kB` gz) | 0 | Manual chunk (`vite.config.ts`) |
| `dist/assets/motion-vendor-*.js` | 129.18 kB (`43.14 kB` gz) | 129.18 kB (`43.14 kB` gz) | 0 | Inflated by `LazyMotion` bypass (`12` files use `motion`) |
| `dist/assets/SettingsView-*.js` | ~116 kB | 122.37 kB (`32.32 kB` gz) | ~+6 kB | Lazy route |
| `dist/assets/index-*.css` | 81.35 kB (`16.15 kB` gz) | 81.44 kB (`16.17 kB` gz) | +0.09 kB | Tailwind + seasonal tokens |
| `dist/assets/cozy-room-*.webp` | 128.32 kB | 128.32 kB | 0 | Winter splash asset |
| `dist/assets/cozy-santa-*.webp` | 84.46 kB | 84.46 kB | 0 | Winter splash asset |
| **Build Time** | `25.85s` | `15.86s` | — | Clean `tsc --noEmit && vite build` |

## 2. Verified Frontend Performance Bottlenecks

1. **Safe Migration Eager Import Regression (`V5-006`, `+42.46 kB`):** `App.tsx:23` statically imports `PUSH_PREFS_UPDATED_EVENT` from the 21 kB `NotificationsSettingsSection.tsx`, and `App.tsx:40-49` statically imports merge helpers from the 47.9 kB `src/utils/backup.ts` + `backupRecovery.ts`.
2. **Phosphor Icon 6-Weight Bloat (`V5-005`):** 84 unique `@phosphor-icons/react` icons bundle all 6 weights (`thin`, `light`, `regular`, `bold`, `fill`, `duotone`); **79 duotone maps** are embedded directly in `index-*.js` (+ 48 in `SettingsView`).
3. **Eager Imports of Conditionally Rendered Views (`V5-005`):** `FirstLaunchOnboarding`, `WhatsNewModal`, `UpdateHistoryModal`, `src/data/releases.ts` (38.5 kB), and ~87 kB of seasonal Christmas components are statically imported into the entry bundle.
4. **`LazyMotion` Bypass (`V5-005`):** `MotionPrimitives.tsx` uses `<LazyMotion features={domAnimation}>` without `strict`, while 12 components import full `motion` instead of `m`, defeating tree-shaking of `framer-motion`.
5. **Render-Path Memoization Busting (`V5-038`):** Unmemoized return objects from `useScheduleSource` and `useAcademicCalendar` invalidate `todayLessons` / `selectedDayLessons` / `useCurrentPair` on every `AppContent` render; `useScheduleSource.ts:715` runs an unmemoized `.some()` scan on every render.

## 3. Verified Backend & D1 Performance Bottlenecks

1. **Cron N+1 & VAPID Key Re-Import (`V5-026`):** `workers/api/tests/loadSimulation.test.ts` baseline shows `500` users take **`5,718 ms`** and `1,000` D1 writes (in mock D1) — in live D1, per-subscription `attendance_records` + `student_profiles` queries add ~1,000+ extra reads, and `createVapidJwt()` re-imports the P-256 JWK on every push.
2. **Missing D1 Indexes & Full-Table Scans (`V5-029`, `V5-030`):** Incremental attendance sync, academic Cron, push Cron, and unknown group lookups scan full user/table sets.
3. **Synchronous Write-Per-GET (`V5-032`):** `last_seen_at` + `rate_limit_buckets` perform 2 synchronous D1 writes on every authenticated `GET`.

## 4. Target v5.0.0 Performance Budgets (Phase V5.09)
- Entry JS (`index-*.js`): **`< 400 kB` raw / `< 125 kB` gzip** (with Safe Migration adding `<= 3 kB`).
- `LazyMotion strict`: `0` direct `motion.*` imports outside `MotionPrimitives`.
- Backend Cron at 500 subscribers: `< 2,000 ms` local simulation, `O(batches)` D1 reads, cached VAPID `CryptoKey` + per-origin JWT.
- *Note:* Live Lighthouse/CWV scores on physical mobile devices are `NOT VERIFIED` in Phase V5.01–V5.05 and will be captured in Phase V5.09/V5.12.
