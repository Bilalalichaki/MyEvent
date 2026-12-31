-- Cloudflare D1 (SQLite) schema for MyEvent Staging API
-- Note: The Worker also runs idempotent CREATE TABLE IF NOT EXISTS statements automatically
-- on first request, so phone users do not need a CLI to initialize tables.

CREATE TABLE IF NOT EXISTS users (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  studio TEXT NOT NULL DEFAULT '',
  username TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT 'ur',
  role TEXT NOT NULL DEFAULT 'owner',
  status TEXT NOT NULL DEFAULT 'pending',
  plan TEXT NOT NULL DEFAULT '',
  trial_end INTEGER NOT NULL DEFAULT 0,
  paid_until INTEGER NOT NULL DEFAULT 0,
  owner_email TEXT NOT NULL DEFAULT '',
  approved_by TEXT NOT NULL DEFAULT '',
  approved_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT '',
  raw_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_owner_email ON users (owner_email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_status ON users (status);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'personal',
  phase TEXT NOT NULL DEFAULT 'confirmed',
  status TEXT NOT NULL DEFAULT '',
  event_date TEXT NOT NULL DEFAULT '',
  studio TEXT NOT NULL DEFAULT '',
  deleted_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_owner_date ON events (owner_email, event_date);
CREATE INDEX IF NOT EXISTS idx_events_deleted ON events (deleted_at);

CREATE TABLE IF NOT EXISTS event_access (
  event_id TEXT NOT NULL,
  email TEXT NOT NULL,
  access_type TEXT NOT NULL, -- 'owner' | 'team' | 'invitee' | 'watcher' | 'monitor'
  PRIMARY KEY (event_id, email, access_type)
);

CREATE INDEX IF NOT EXISTS idx_event_access_lookup ON event_access (email, access_type);

CREATE TABLE IF NOT EXISTS studios (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'from',
  phone TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS studio_access (
  studio_id TEXT NOT NULL,
  email TEXT NOT NULL,
  PRIMARY KEY (studio_id, email)
);

CREATE INDEX IF NOT EXISTS idx_studio_access_email ON studio_access (email);

CREATE TABLE IF NOT EXISTS notifs (
  id TEXT PRIMARY KEY,
  to_email TEXT NOT NULL,
  from_email TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT '',
  read INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notifs_to ON notifs (to_email, created_at);

CREATE TABLE IF NOT EXISTS app_config (
  doc_id TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS error_logs (
  id TEXT PRIMARY KEY,
  ts TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_error_logs_ts ON error_logs (ts);
