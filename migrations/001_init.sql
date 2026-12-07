CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS classmates (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  vote_code TEXT NOT NULL UNIQUE,
  preferences JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS position_state (
  position_key TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'locked',
  opened_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  finalized_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS votes (
  id SERIAL PRIMARY KEY,
  classmate_id INTEGER NOT NULL REFERENCES classmates(id) ON DELETE CASCADE,
  position_key TEXT NOT NULL,
  candidate_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (classmate_id, position_key)
);

CREATE TABLE IF NOT EXISTS elected (
  id SERIAL PRIMARY KEY,
  classmate_id INTEGER NOT NULL REFERENCES classmates(id) ON DELETE CASCADE,
  position_key TEXT NOT NULL,
  seat_rank INTEGER NOT NULL,
  vote_count INTEGER NOT NULL DEFAULT 0,
  UNIQUE (classmate_id),
  UNIQUE (position_key, seat_rank)
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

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
