-- Migration 0014: Wave A (OMEGA-001) — Monotonic DB-assigned attendance sync cursor
-- Eliminates multi-device incremental sync race where pre-commit timestamps could be skipped.

CREATE TABLE IF NOT EXISTS attendance_sync_cursors (
  user_id TEXT PRIMARY KEY,
  last_seq INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

ALTER TABLE attendance_records ADD COLUMN sync_seq INTEGER NOT NULL DEFAULT 0;

-- Backfill existing rows so incremental syncs after migration remain consistent.
UPDATE attendance_records
SET sync_seq = 1
WHERE sync_seq = 0;

INSERT OR IGNORE INTO attendance_sync_cursors (user_id, last_seq)
SELECT DISTINCT user_id, 1
FROM attendance_records;

CREATE INDEX IF NOT EXISTS idx_attendance_user_sync_seq
  ON attendance_records(user_id, sync_seq);

-- Rollback safety (A3): if an older v5.0.0 Worker is rolled back after 0014 is applied
-- and writes attendance_records without advancing sync_seq, these triggers automatically
-- allocate the next monotonic sync_seq so zero rows are missed upon re-upgrading to v5.1.0.
CREATE TRIGGER IF NOT EXISTS trg_attendance_sync_seq_insert_fallback
AFTER INSERT ON attendance_records
WHEN NEW.sync_seq = 0
BEGIN
  INSERT INTO attendance_sync_cursors (user_id, last_seq) VALUES (NEW.user_id, 1)
  ON CONFLICT(user_id) DO UPDATE SET last_seq = attendance_sync_cursors.last_seq + 1;
  UPDATE attendance_records
  SET sync_seq = (SELECT last_seq FROM attendance_sync_cursors WHERE user_id = NEW.user_id)
  WHERE user_id = NEW.user_id AND lesson_id = NEW.lesson_id AND lesson_date = NEW.lesson_date;
END;

CREATE TRIGGER IF NOT EXISTS trg_attendance_sync_seq_update_fallback
AFTER UPDATE OF status, updated_at, server_version, server_updated_at ON attendance_records
WHEN NEW.sync_seq = OLD.sync_seq
BEGIN
  INSERT INTO attendance_sync_cursors (user_id, last_seq) VALUES (NEW.user_id, 1)
  ON CONFLICT(user_id) DO UPDATE SET last_seq = attendance_sync_cursors.last_seq + 1;
  UPDATE attendance_records
  SET sync_seq = (SELECT last_seq FROM attendance_sync_cursors WHERE user_id = NEW.user_id)
  WHERE user_id = NEW.user_id AND lesson_id = NEW.lesson_id AND lesson_date = NEW.lesson_date;
END;
