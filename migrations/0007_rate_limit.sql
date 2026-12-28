-- API 限流（2026-12-28）
-- 固定窗口計數：bucket = scope + IP 雜湊 + 分鐘窗口；定期清舊 row。
-- 只存雜湊同計數，唔存 raw IP。
CREATE TABLE IF NOT EXISTS rate_limit (
  bucket       TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  n            INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_rate_limit_window ON rate_limit (window_start);
