-- Migration 0012: Wave 2 D1 composite indexes, TTL pruning indexes & normalized group lookup (V5-028, V5-029, V5-030)
-- 100% additive & forward-compatible. Rollback: DROP INDEX for each index below (zero data loss).

-- V5-029: Eliminate TEMP B-TREE on incremental attendance pulls (WHERE user_id = ? AND server_updated_at > ?)
CREATE INDEX IF NOT EXISTS idx_attendance_user_server_updated
  ON attendance_records(user_id, server_updated_at);

-- V5-029: Eliminate full table scan + TEMP B-TREE on Cron active subscription scan
CREATE INDEX IF NOT EXISTS idx_push_subs_active_created
  ON push_subscriptions(fail_count, created_at);

-- V5-028: Index seeks for daily TTL retention pruning across operational tables
CREATE INDEX IF NOT EXISTS idx_rate_limit_buckets_reset_at
  ON rate_limit_buckets(reset_at);

CREATE INDEX IF NOT EXISTS idx_notification_logs_sent_at
  ON notification_logs(sent_at);

CREATE INDEX IF NOT EXISTS idx_schedule_sync_logs_synced_at
  ON schedule_sync_logs(synced_at);

CREATE INDEX IF NOT EXISTS idx_academic_notif_deliveries_sent_at
  ON academic_notification_deliveries(sent_at);

-- V5-030: Indexed homoglyph-normalized group name for O(1) unknown/homoglyph group lookups
ALTER TABLE university_groups ADD COLUMN group_name_norm TEXT;

CREATE INDEX IF NOT EXISTS idx_university_groups_univ_norm
  ON university_groups(university_id, group_name_norm);
