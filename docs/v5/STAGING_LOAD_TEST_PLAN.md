# Uni Schedule v5.0.0 — Staging Load-Test Plan (Synthetic Data Only)

- **Updated:** 2026-12-08
- **Safety Guardrail:** Execute **ONLY** on authorized isolated Staging Worker + Staging D1 with synthetic data. **NEVER** run against production.
- **Note on Mock Push:** Local/staging mock push acceptance proves Worker/D1/Cron throughput and budget handling, **NOT** real APNs/FCM device delivery.

## Local Synthetic Benchmark Summary (Wave 5 Re-Verified on SQLite 3)
| Subscribers | Wall-Clock | D1 Statements | Batches | Eligible / Attempted / Accepted (Mock) / Failed |
| :---: | :---: | :---: | :---: | :---: |
| `100` | `93.41 ms` | `265` | `4` | `100 / 100 / 100 / 0` |
| `500` | `461.87 ms` | `1,081` | `20` | `500 / 500 / 500 / 0` |
| `1,000` | `910.70 ms` | `2,101` | `40` | `1,000 / 1,000 / 1,000 / 0` |
| `2,500` | `3,165.23 ms` | `5,161` | `100` | `2,500 / 2,500 / 2,500 / 0` |
| `5,000` | `3,248.07 ms` | `10,261` | `200` | `5,000 / 5,000 / 5,000 / 0` |

## Staging Load Scenarios (Safe Caps)
1. **Multi-tick 5-minute Cron (`*/5 * * * *`)** across `10 / 50 / 100 / 500 / 1,000` synthetic subscribers after fixing `V5-026` (verify `eligible`, `attempted`, `accepted_by_mock`, `deferred`, `retried`, `expired`, `failed`, `deduplicated`, `0` tail starvation across 3–5 ticks, and strict `<= 900` total `fetch()` subrequests including retries).
2. **Schedule Refresh Concurrency:** 10 concurrent `GET /api/schedule?force=1` requests for the same group (verify `1x` row count, monotonic `last_synced_at`).
3. **Attendance Sync Burst:** 50 synthetic devices syncing 100 records each under D1 rate limit (`20/min` write bucket) verifying `429 Retry-After` and zero data loss.
