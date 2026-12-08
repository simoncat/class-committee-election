-- Upgrade path from plaintext vote_code → vote_code_hash only.
-- Never generate codes in SQL (no md5/random). Issue codes in the app with crypto.randomBytes.

ALTER TABLE classmates ADD COLUMN IF NOT EXISTS vote_code_hash TEXT;

-- Drop any plaintext vote_code column from older schemas (invalidates weak codes).
ALTER TABLE classmates DROP COLUMN IF EXISTS vote_code;

DROP INDEX IF EXISTS classmates_vote_code_uidx;

CREATE UNIQUE INDEX IF NOT EXISTS classmates_vote_code_hash_uidx
  ON classmates (vote_code_hash);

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
