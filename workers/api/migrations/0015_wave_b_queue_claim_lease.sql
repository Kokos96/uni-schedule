-- Migration 0015: Wave B (OMEGA-004) — Atomic lease claim columns for notification_delivery_queue
-- Prevents overlapping Cron ticks from double-selecting pending deliveries while allowing
-- automatic recovery if a Cron worker is interrupted mid-flight (lease expires after 4 min).

ALTER TABLE notification_delivery_queue ADD COLUMN claim_token TEXT;
ALTER TABLE notification_delivery_queue ADD COLUMN claimed_at TEXT;

CREATE INDEX IF NOT EXISTS idx_ndq_claim_lease
  ON notification_delivery_queue(status, next_retry_at, claimed_at);
