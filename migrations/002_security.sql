-- Idempotent upgrades for databases that already applied an older 001_init.sql

ALTER TABLE classmates ADD COLUMN IF NOT EXISTS vote_code TEXT;

UPDATE classmates
SET vote_code = upper(substr(md5(random()::text || id::text), 1, 8))
WHERE vote_code IS NULL OR vote_code = '';

CREATE UNIQUE INDEX IF NOT EXISTS classmates_vote_code_uidx ON classmates (vote_code);

CREATE TABLE IF NOT EXISTS voter_sessions (
  token TEXT PRIMARY KEY,
  classmate_id INTEGER NOT NULL REFERENCES classmates(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_until TIMESTAMPTZ
);
