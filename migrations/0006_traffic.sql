-- 入站流量歸因（UTM / referrer）每日匯總（2026-12-23）
-- 只記 pageview / play 事件；由 functions/track.ts 寫入、/api/traffic 讀取。
CREATE TABLE IF NOT EXISTS traffic_daily (
  day      TEXT NOT NULL,
  event    TEXT NOT NULL,
  src      TEXT NOT NULL DEFAULT '',
  medium   TEXT NOT NULL DEFAULT '',
  campaign TEXT NOT NULL DEFAULT '',
  content  TEXT NOT NULL DEFAULT '',
  ref      TEXT NOT NULL DEFAULT '',
  n        INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, src, medium, campaign, content, ref)
);
CREATE INDEX IF NOT EXISTS idx_traffic_day ON traffic_daily (day);
