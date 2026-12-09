-- Migration 0013: Wave 5B.2 — Durable time-bounded Cron delivery queue (V5-026)
-- & university_groups.group_name_norm backfill (V5-030)

-- 1. Durable pending notification delivery queue with bounded expiration & retry state (V5-026)
CREATE TABLE IF NOT EXISTS notification_delivery_queue (
  id TEXT PRIMARY KEY,
  dedup_key TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  subscription_id TEXT NOT NULL,
  type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  academic_event_id TEXT,
  academic_event_date TEXT,
  scheduled_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'expired')),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  next_retry_at TEXT NOT NULL,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (subscription_id) REFERENCES push_subscriptions(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_ndq_pending_due
  ON notification_delivery_queue(status, next_retry_at, scheduled_at);

CREATE INDEX IF NOT EXISTS idx_ndq_expires
  ON notification_delivery_queue(status, expires_at);

CREATE INDEX IF NOT EXISTS idx_ndq_cleanup
  ON notification_delivery_queue(status, updated_at);

-- 2. Backfill & repair ALL university_groups.group_name_norm rows (V5-030)
-- SQLite LOWER() is ASCII-only, so Ukrainian Cyrillic uppercase letters, all 13 Latin homoglyphs
-- (both cases), and whitespace removal MUST be applied explicitly to match TypeScript
-- normalizeGroupHomoglyphs() byte-for-byte.
UPDATE university_groups
SET group_name_norm = LOWER(
  REPLACE(REPLACE(REPLACE(REPLACE(
  REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
  REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
  REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
  REPLACE(REPLACE(REPLACE(
  REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
  REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
  REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
    group_name,
    'A', 'а'), 'a', 'а'),
    'B', 'в'), 'b', 'в'),
    'C', 'с'), 'c', 'с'),
    'E', 'е'), 'e', 'е'),
    'H', 'н'), 'h', 'н'),
    'I', 'і'), 'i', 'і'),
    'K', 'к'), 'k', 'к'),
    'M', 'м'), 'm', 'м'),
    'O', 'о'), 'o', 'о'),
    'P', 'р'), 'p', 'р'),
    'T', 'т'), 't', 'т'),
    'X', 'х'), 'x', 'х'),
    'Y', 'у'), 'y', 'у'),
    'А', 'а'), 'Б', 'б'), 'В', 'в'), 'Г', 'г'), 'Ґ', 'ґ'), 'Д', 'д'), 'Е', 'е'), 'Є', 'є'), 'Ж', 'ж'), 'З', 'з'),
    'И', 'и'), 'І', 'і'), 'Ї', 'ї'), 'Й', 'й'), 'К', 'к'), 'Л', 'л'), 'М', 'м'), 'Н', 'н'), 'О', 'о'), 'П', 'п'),
    'Р', 'р'), 'С', 'с'), 'Т', 'т'), 'У', 'у'), 'Ф', 'ф'), 'Х', 'х'), 'Ц', 'ц'), 'Ч', 'ч'), 'Ш', 'ш'), 'Щ', 'щ'),
    'Ь', 'ь'), 'Ю', 'ю'), 'Я', 'я'),
    ' ', ''), char(9), ''), char(10), ''), char(13), '')
);
