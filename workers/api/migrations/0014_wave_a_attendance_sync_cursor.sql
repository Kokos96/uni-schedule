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
