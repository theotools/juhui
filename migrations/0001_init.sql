-- 播放統計
CREATE TABLE IF NOT EXISTS plays (
  slug  TEXT NOT NULL,
  ep    INTEGER NOT NULL DEFAULT 1,
  day   TEXT NOT NULL,
  n     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (slug, ep, day)
);
CREATE INDEX IF NOT EXISTS idx_plays_day ON plays (day, n DESC);

-- 去重：同一 IP + 同一部片每小時只記一次
CREATE TABLE IF NOT EXISTS dedupe (
  key TEXT PRIMARY KEY,
  at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dedupe_at ON dedupe (at);
