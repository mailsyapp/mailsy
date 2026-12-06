import { DatabaseSync } from 'node:sqlite'

export type Db = DatabaseSync

const SCHEMA = `
CREATE TABLE IF NOT EXISTS sync_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  account_email TEXT NOT NULL,
  my_name TEXT,
  history_id TEXT,
  backfill_history_id TEXT,
  backfill_done_at INTEGER,
  last_sync_at INTEGER
);
CREATE TABLE IF NOT EXISTS threads (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL DEFAULT '',
  last_message_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES threads(id),
  rfc_message_id TEXT NOT NULL DEFAULT '',
  from_name TEXT NOT NULL DEFAULT '',
  from_email TEXT NOT NULL DEFAULT '',
  to_json TEXT NOT NULL DEFAULT '[]',
  cc_json TEXT NOT NULL DEFAULT '[]',
  date_ms INTEGER NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  body_text TEXT NOT NULL DEFAULT '',
  is_from_me INTEGER NOT NULL DEFAULT 0,
  is_automated INTEGER NOT NULL DEFAULT 0,
  automated_reason TEXT,
  attachments_json TEXT NOT NULL DEFAULT '[]',
  label_ids_json TEXT NOT NULL DEFAULT '[]',
  synced_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_thread ON messages(thread_id, date_ms);
CREATE INDEX IF NOT EXISTS messages_date ON messages(date_ms);
CREATE TABLE IF NOT EXISTS people (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  domain TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS loops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  direction TEXT NOT NULL CHECK (direction IN ('i_owe', 'owed_to_me')),
  person_id INTEGER REFERENCES people(id),
  counterparty TEXT NOT NULL,
  action TEXT NOT NULL,
  deadline TEXT,
  deadline_quote TEXT,
  source_message_id TEXT REFERENCES messages(id),
  thread_id TEXT,
  evidence_quote TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'closed', 'dropped')),
  confidence REAL NOT NULL,
  flagged INTEGER NOT NULL DEFAULT 0,
  flag_reason TEXT,
  closed_by_message_id TEXT REFERENCES messages(id),
  closing_quote TEXT,
  closed_how TEXT CHECK (closed_how IN ('auto', 'manual')),
  origin TEXT NOT NULL CHECK (origin IN ('extracted', 'manual')),
  created_at INTEGER NOT NULL,
  closed_at INTEGER
);
CREATE INDEX IF NOT EXISTS loops_status ON loops(status, direction);
CREATE INDEX IF NOT EXISTS loops_thread ON loops(thread_id);
CREATE TABLE IF NOT EXISTS loop_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  loop_id INTEGER NOT NULL REFERENCES loops(id),
  message_id TEXT,
  type TEXT NOT NULL,
  quote TEXT,
  reason TEXT,
  confidence REAL,
  extraction_id INTEGER,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS loop_events_loop ON loop_events(loop_id);
CREATE TABLE IF NOT EXISTS extractions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id TEXT NOT NULL UNIQUE REFERENCES messages(id),
  prompt_version TEXT NOT NULL,
  model TEXT NOT NULL,
  raw_output TEXT NOT NULL,
  outcomes_json TEXT NOT NULL,
  latency_ms INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id TEXT NOT NULL UNIQUE REFERENCES messages(id),
  decision TEXT NOT NULL CHECK (decision IN ('reply', 'wait', 'schedule', 'file', 'drop')),
  reason TEXT NOT NULL,
  evidence_quote TEXT NOT NULL,
  evidence_verified INTEGER NOT NULL DEFAULT 1,
  bucket TEXT,
  auto_filed INTEGER NOT NULL DEFAULT 0,
  prompt_version TEXT NOT NULL,
  model TEXT NOT NULL,
  raw_output TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  shown_at INTEGER,
  my_decision TEXT,
  decided_at INTEGER
);
CREATE TABLE IF NOT EXISTS corrections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  loop_id INTEGER NOT NULL REFERENCES loops(id),
  kind TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS corrections_loop ON corrections(loop_id);
`

export function openDb(file: string): Db {
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
  db.exec(SCHEMA)
  return db
}

export function transaction<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export interface MessageRow {
  id: string
  thread_id: string
  rfc_message_id: string
  from_name: string
  from_email: string
  to_json: string
  cc_json: string
  date_ms: number
  subject: string
  body_text: string
  is_from_me: number
  is_automated: number
  automated_reason: string | null
  attachments_json: string
  label_ids_json: string
}

export interface LoopRow {
  id: number
  direction: 'i_owe' | 'owed_to_me'
  person_id: number | null
  counterparty: string
  action: string
  deadline: string | null
  deadline_quote: string | null
  source_message_id: string | null
  thread_id: string | null
  evidence_quote: string
  status: 'open' | 'closed' | 'dropped'
  confidence: number
  flagged: number
  flag_reason: string | null
  closed_by_message_id: string | null
  closing_quote: string | null
  closed_how: 'auto' | 'manual' | null
  origin: 'extracted' | 'manual'
  created_at: number
  closed_at: number | null
}

export interface SuggestionRow {
  id: number
  message_id: string
  decision: string
  reason: string
  evidence_quote: string
  evidence_verified: number
  bucket: string | null
  auto_filed: number
  model: string
  created_at: number
  shown_at: number | null
  my_decision: string | null
  decided_at: number | null
}

export interface SyncState {
  account_email: string
  my_name: string | null
  history_id: string | null
  backfill_history_id: string | null
  backfill_done_at: number | null
  last_sync_at: number | null
}

export function getSyncState(db: Db): SyncState | null {
  return (
    (db.prepare('SELECT * FROM sync_state WHERE id = 1').get() as SyncState | undefined) ?? null
  )
}

export function all<T>(db: Db, sql: string, ...params: (string | number | null)[]): T[] {
  return db.prepare(sql).all(...params) as T[]
}

export function one<T>(db: Db, sql: string, ...params: (string | number | null)[]): T | null {
  return (db.prepare(sql).get(...params) as T | undefined) ?? null
}
