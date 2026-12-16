-- CareerOS Custom JD Interview Preparation Sessions
-- Migration: 002_custom_prep_sessions.sql

CREATE TABLE IF NOT EXISTS custom_prep_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  job_role TEXT NOT NULL,
  job_description TEXT NOT NULL,
  jd_hash TEXT NOT NULL DEFAULT '',
  session_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_custom_prep_sessions_user_id ON custom_prep_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_custom_prep_sessions_user_hash ON custom_prep_sessions(user_id, jd_hash);
