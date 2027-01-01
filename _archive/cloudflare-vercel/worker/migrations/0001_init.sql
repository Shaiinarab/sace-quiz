-- D1 schema for the quiz API.
-- Apply with: npx wrangler d1 migrations apply quizz-db --remote

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  report_code TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL,
  bank_version TEXT NOT NULL,
  consent_at TEXT NOT NULL,
  degree TEXT NOT NULL,
  year TEXT NOT NULL,
  goal TEXT NOT NULL,
  familiarity_json TEXT NOT NULL,
  interest_json TEXT NOT NULL,
  measured_json TEXT NOT NULL,
  report_json TEXT NOT NULL,
  contact TEXT
);

CREATE TABLE IF NOT EXISTS answers (
  session_id TEXT NOT NULL,
  order_index INTEGER NOT NULL,
  domain_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  difficulty INTEGER NOT NULL,
  selected_index INTEGER,
  correct INTEGER,
  skipped INTEGER NOT NULL DEFAULT 0,
  time_ms INTEGER NOT NULL DEFAULT 0,
  target_before INTEGER NOT NULL,
  target_after INTEGER NOT NULL,
  hint_used INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (session_id, order_index),
  FOREIGN KEY (session_id) REFERENCES sessions(id)
);

CREATE INDEX IF NOT EXISTS idx_answers_item ON answers(item_id);
CREATE INDEX IF NOT EXISTS idx_sessions_created ON sessions(created_at);
