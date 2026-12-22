# 流量／SEO 檢查清單（2026-12-23 更新）

> 狀態：GSC / Bing Webmaster 已由用戶手動提交（2026-12-23）。

## 1) Google Search Console（GSC）✅ 已提交
- 驗證檔：`public/google503c89a339ede7c8.html`（`https://juhuitv.app/google503c89a339ede7c8.html`）。
- 已提交 sitemap：`https://juhuitv.app/sitemap-index.xml`。
- 每星期睇：**成效 → 查詢（Queries）**（用戶用咩繁體／英文片名搵到你）、**網頁（Pages）**（索引數）、**Sitemaps** 狀態。
- GSC 唔係流量統計工具；人流睇 Cloudflare Web Analytics + 自家 `/api/adstats` / `/api/rank` / `/api/traffic`。

## 2) Bing Webmaster Tools ✅ 已提交
- `https://www.bing.com/webmasters` 已 add site + 提交 `sitemap-index.xml`。
- IndexNow 已經有（`scripts/indexnow.mjs`）：
  - **2026-12-23 修正**：之前讀 `/sitemap.xml`（404）→ 而家會讀 `/sitemap-index.xml` 再讀 child sitemap（`sitemap-0.xml` 等），攞 100 條 URL + 首頁 ping。
  - Key 檔：`public/{INDEXNOW_KEY}.txt`（已存在）；deploy／sync 後自動 ping。

## 3) Cloudflare Web Analytics（已啟用）
- Production HTML 已由 Cloudflare 自動注入 beacon（`cloudflareinsights.com/beacon.min.js`）；免維護。
- Dashboard → Analytics → Visitors：
  - **Top pages**：應以 `/`、`/watch/*`、`/title/*` 為主；大量 `/wp-admin`、`/.env`、`/m3u8`、`/img/*` = bot／API。
  - **Countries**：香港／台灣／馬來西亞／海外華人區合理；US／Singapore／Russia 數據中心要留意。
  - **Browser / OS / Device**：大量 HeadlessChrome 或奇特 UA = bot。

## 4) 自家追蹤（免第三方）
- `/api/play` → D1 `plays`（播放；同一 IP＋片＋小時去重）
- `/api/ad` → D1 `ad_daily`（廣告曝光／點擊；曝光同一 IP＋版位＋日去重）
- `/track` → Cloudflare Analytics Engine（pageview／play／line_fail／search／spin_* 等）＋ **D1 `traffic_daily`**（pageview / play 按 UTM + referrer 匯總）
- `/api/traffic?d=30` → 公開匯總 API；`/admin-ads` 頁有「流量來源」表。
- 廣告 link 全部有 UTM：`utm_source=juhui&utm_medium=card|banner&utm_campaign=<slot>`（包括 `vpnHint`）。

### 推廣 link UTM 格式（入站歸因）
所有對外發佈嘅 link 加：
```
https://juhuitv.app/?utm_source=telegram&utm_medium=social&utm_campaign=launch_1223
https://juhuitv.app/watch/xxx?utm_source=facebook&utm_medium=group&utm_campaign=shortdrama
```
- `utm_source`：telegram / facebook / lihkg / xiaohongshu / navsite / reels / youtube...
- `utm_medium`：social / group / referral / video / nav...
- `utm_campaign`：活動名（例如 `launch_1223`、`shortdrama_week1`）
- 入站後會記 30 日 first-touch（localStorage `juhui_attr`）；之後 pageview / play 會歸因到該來源。
- 查看：`/admin-ads` →「流量來源」或 `GET /api/traffic?d=30`。
- 注意：D1 migration `0006_traffic.sql` 要先套用（push 會觸發 migrate workflow；未套用時 tracking 會靜靜跳過，唔會爆 error）。
