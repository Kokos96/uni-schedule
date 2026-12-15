# Uni Schedule v5.0.0 — Performance Baseline (Updated Post-Wave 4)

- **Updated:** 2026-12-08
- **Frontend Entry Bundle:** `395.56 kB` raw / `115.28 kB` gzip (down from `578.07 kB` / `171.36 kB` gz in v4.4.2).
- **Frontend Entry CSS:** `74.48 kB` raw / `14.98 kB` gzip.
- **Backend D1/Cron (Real SQLite 3 Benchmark `wave2-benchmark.ts`):**
  - `100` subscribers: `93.41 ms`, `265` D1 statements (`4` batches), `100/100` sent, `0` failed.
  - `500` subscribers: `461.87 ms`, `1,081` D1 statements (`20` batches), `500/500` sent, `0` failed.
  - `1,000` subscribers: `910.70 ms`, `2,101` D1 statements (`40` batches), `1,000/1,000` sent, `0` failed.
  - `2,500` subscribers: `3,165.23 ms`, `5,161` D1 statements (`100` batches), `2,500/2,500` sent, `0` failed.
  - `5,000` subscribers: `3,248.07 ms`, `10,261` D1 statements (`200` batches), `5,000/5,000` sent, `0` failed.
