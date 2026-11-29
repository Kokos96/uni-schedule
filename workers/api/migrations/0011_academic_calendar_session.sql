-- Migration 0011: Academic Calendar & Winter Session (v4.3.3)
-- Strictly additive, non-destructive, and backward compatible with 0001-0010.

CREATE TABLE IF NOT EXISTS academic_events (
  id TEXT PRIMARY KEY,
  university_id TEXT NOT NULL DEFAULT 'lnu',
  scope_type TEXT NOT NULL CHECK (scope_type IN ('university', 'faculty', 'group')),
  faculty_id TEXT,
  group_id TEXT,
  applicable_groups_json TEXT,
  academic_year TEXT NOT NULL,
  semester_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'lesson', 'credit', 'exam', 'consultation', 'retake',
      'practice', 'holiday', 'semester_start', 'semester_end'
    )
  ),
  subject TEXT NOT NULL,
  event_date TEXT NOT NULL,
  end_date TEXT,
  start_time TEXT,
  end_time TEXT,
  teacher TEXT,
  classroom TEXT,
  building TEXT,
  description TEXT,
  source_url TEXT,
  source_hash TEXT,
  source_published_at TEXT,
  last_verified_at TEXT NOT NULL,
  confirmation_status TEXT NOT NULL DEFAULT 'confirmed' CHECK (
    confirmation_status IN ('confirmed', 'tentative', 'cancelled', 'needs_review')
  ),
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_academic_events_group_date
  ON academic_events(university_id, scope_type, group_id, event_date);

CREATE INDEX IF NOT EXISTS idx_academic_events_faculty_date
  ON academic_events(university_id, scope_type, faculty_id, event_date);

CREATE INDEX IF NOT EXISTS idx_academic_events_date_type
  ON academic_events(event_date, event_type, confirmation_status);

CREATE TABLE IF NOT EXISTS academic_sources (
  id TEXT PRIMARY KEY,
  university_id TEXT NOT NULL DEFAULT 'lnu',
  faculty_id TEXT NOT NULL,
  faculty_name TEXT NOT NULL,
  source_url TEXT,
  coverage_status TEXT NOT NULL CHECK (
    coverage_status IN ('VERIFIED', 'PARTIAL', 'NOT_PUBLISHED', 'UNAVAILABLE', 'NEEDS_REVIEW')
  ),
  etag TEXT,
  last_modified TEXT,
  content_hash TEXT,
  discovered_files_count INTEGER NOT NULL DEFAULT 0,
  covered_groups_count INTEGER NOT NULL DEFAULT 0,
  events_count INTEGER NOT NULL DEFAULT 0,
  change_detected INTEGER NOT NULL DEFAULT 0,
  last_checked_at TEXT NOT NULL,
  note TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_academic_sources_uni_faculty
  ON academic_sources(university_id, faculty_id);

-- Personal user completion marks for exams/credits (strictly separated from attendance_records)
CREATE TABLE IF NOT EXISTS academic_event_completions (
  user_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 1,
  note TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, event_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_academic_completions_user
  ON academic_event_completions(user_id, updated_at);

-- Idempotent delivery deduplication for academic reminders
CREATE TABLE IF NOT EXISTS academic_notification_deliveries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  reminder_type TEXT NOT NULL,
  event_date TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  UNIQUE(user_id, event_id, reminder_type, event_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Additive academic reminder preferences (preserves existing user settings & opt-out)
ALTER TABLE notification_preferences ADD COLUMN exam_24h_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE notification_preferences ADD COLUMN exam_1h_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE notification_preferences ADD COLUMN credit_eve_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE notification_preferences ADD COLUMN consultation_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE notification_preferences ADD COLUMN academic_change_enabled INTEGER NOT NULL DEFAULT 1;
