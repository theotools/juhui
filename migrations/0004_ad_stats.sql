-- 廣告成效（2026-12-19 M0）
-- 用「每日累加」而唔係逐次 insert：曝光量會好大，累加表細好多，查詢又快。
-- event: imp（曝光，每 session 每 slot 一次）／click（撳）
CREATE TABLE IF NOT EXISTS ad_daily (
  day   TEXT    NOT NULL,
  slot  TEXT    NOT NULL,
  event TEXT    NOT NULL,
  n     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, slot, event)
);
CREATE INDEX IF NOT EXISTS idx_ad_daily_day ON ad_daily (day DESC);
