-- B2B / 版位查詢 leads（M3，2026-12-20）
-- 只存查詢必要資料；ip_hash 用 SHA-1(ip+day) 去重／限速，唔存 raw IP。
CREATE TABLE IF NOT EXISTS leads (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  at      TEXT NOT NULL,
  day     TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  name    TEXT NOT NULL,
  email   TEXT NOT NULL,
  site    TEXT,
  slot    TEXT,
  message TEXT,
  ua      TEXT
);
CREATE INDEX IF NOT EXISTS idx_leads_day ON leads (day);
CREATE INDEX IF NOT EXISTS idx_leads_ip ON leads (ip_hash, day);
