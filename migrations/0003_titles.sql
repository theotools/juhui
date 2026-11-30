-- 人工／批量入庫嘅片，D1 做 source of truth（優先於採集結果）
CREATE TABLE IF NOT EXISTS titles (
  slug       TEXT PRIMARY KEY,
  kind       TEXT NOT NULL,
  name       TEXT NOT NULL,
  name_tw    TEXT,
  year       INTEGER NOT NULL DEFAULT 0,
  rating     REAL NOT NULL DEFAULT 0,
  status     TEXT,
  episodes   INTEGER NOT NULL DEFAULT 1,
  genres     TEXT NOT NULL DEFAULT '',
  region     TEXT,
  poster     TEXT,
  synopsis   TEXT,
  lines      TEXT NOT NULL DEFAULT '[]',
  hidden     INTEGER NOT NULL DEFAULT 0,
  source     TEXT NOT NULL DEFAULT 'manual',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_titles_kind ON titles (kind, hidden);
CREATE INDEX IF NOT EXISTS idx_titles_updated ON titles (updated_at DESC);
