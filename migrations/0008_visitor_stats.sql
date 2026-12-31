-- 訪客統計明細（2026-12-31）
-- visitor_stats_daily：每日 aggregate
--   metric = pageview | play | search | search_empty | fav_add | line_fail | line_switch | spin_* | auto_next ...
--   dimension = event | page | section | slug | line | country | device | browser | os | search | kind
--   key = 對應維度值（event 總數用空字串）
CREATE TABLE IF NOT EXISTS visitor_stats_daily (
  day       TEXT    NOT NULL,
  metric    TEXT    NOT NULL,
  dimension TEXT    NOT NULL,
  key       TEXT    NOT NULL DEFAULT '',
  n         INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, metric, dimension, key)
);
CREATE INDEX IF NOT EXISTS idx_vsd_day_dim ON visitor_stats_daily (day, metric, dimension);
CREATE INDEX IF NOT EXISTS idx_vsd_metric_dim_day ON visitor_stats_daily (metric, dimension, day);

-- 每日訪客去重（只存短 hash，唔存 raw IP；保留約 90–120 日）
CREATE TABLE IF NOT EXISTS visitor_seen (
  day          TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  PRIMARY KEY (day, visitor_hash)
);
CREATE INDEX IF NOT EXISTS idx_visitor_seen_hash_day ON visitor_seen (visitor_hash, day);
