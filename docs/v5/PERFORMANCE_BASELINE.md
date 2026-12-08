# UNI SCHEDULE v5.0.0 — PERFORMANCE BASELINE (`PERFORMANCE_BASELINE.md`)

- **Date:** `2026-12-08`
- **Environment:** WSL2 Ubuntu (`Node v22.23.5`, `22` vCPU, `7.5 GB` RAM, `node:sqlite` real SQLite 3)

## 1. Frontend Build Baseline (Unchanged by Wave 2)
- Main JS chunk (`dist/assets/index-Dookvehs.js`): `532.28 kB` raw / `159.04 kB` gzip *(optimization deferred to Wave 4 / `V5-005`)*.
- Main CSS (`dist/assets/index-BVJ2vTOc.css`): `81.35 kB` raw / `16.15 kB` gzip.
- Build duration: `7.17s`–`8.42s`.

## 2. Backend & D1 BEFORE vs AFTER Summary

| Metric | BEFORE (Wave 1B) | AFTER (Wave 2) | Change |
|---|---:|---:|---|
| D1 writes per 100 auth `GET /api/profile` | `200` (`2.0/req`) | **`100` (`1.0/req`)** | **`-50.0%`** |
| Cron D1 reads @ 500 subscribers | `561` | **`81`** | **`-85.6%`** |
| Cron D1 reads @ 1,000 subscribers | `1,061` | **`101`** | **`-90.5%`** |
| Cron `UPDATE push_subscriptions` round-trips @ 1,000 subs | `1,000` individual | **`40` `db.batch()`** | **`25x` fewer round-trips** |
| VAPID JWK imports per Cron tick @ 1,000 subs | `1,000` | **`1` (cached)** | **`1000x` reduction** |
| VAPID ES256 signs per Cron tick @ 1,000 FCM subs | `1,000` | **`1` per origin (cached)** | **`1000x` reduction** |
| `attendance_records` incremental pull query plan | `TEMP B-TREE FOR ORDER BY` | **`idx_attendance_user_server_updated`** | Index-only order |
| `push_subscriptions` active scan query plan | `SCAN push_subscriptions` | **`idx_push_subs_active_created`** | Index seek |
| `rate_limit_buckets` / `notification_logs` prune plan | Full `SCAN` | **Index seeks (`0012`)** | Full scan eliminated |
