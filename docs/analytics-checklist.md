# 流量／SEO 檢查清單（2026-12-22）

## 1) Google Search Console（GSC）
- 驗證檔已在 `public/google503c89a339ede7c8.html`（`https://juhuitv.app/google503c89a339ede7c8.html`）。
- 入 GSC → 新增資源 `https://juhuitv.app/`（網域或 URL 前綴）→ 提交 sitemap：`https://juhuitv.app/sitemap-index.xml`。
- 用途：睇 **Queries**（用戶用咩繁體／英文片名搵到你）、曝光但低 CTR 嘅字 → 改標題／描述／內容頁；GSC 唔係流量統計工具。

## 2) Bing Webmaster Tools
- `https://www.bing.com/webmasters` → Add site（可由 GSC import）。
- 提交 sitemap：`https://juhuitv.app/sitemap-index.xml`。
- IndexNow 已經有（`scripts/indexnow.mjs`，deploy／sync 後自動 ping）。

## 3) Cloudflare Web Analytics（已啟用）
- Production HTML 已由 Cloudflare 自動注入 beacon（`cloudflareinsights.com/beacon.min.js`）；免維護、唔使再裝 Umami／Plausible。
- Dashboard → Analytics → Visitors：
  - 睇 **Top pages**：應以 `/`、`/watch/*`、`/title/*` 為主；大量 `/wp-admin`、`/.env`、`/m3u8`、`/img/*` 即係多數係 bot／API。
  - 睇 **Countries**：香港／台灣／馬來西亞／海外華人區合理；US／Singapore／Russia 數據中心要留意。
  - 睇 **Browser / OS / Device**：大量 HeadlessChrome 或奇特 UA = bot。
  - 對照自己後端：`/api/adstats?d=7`（unique IP-day 曝光／click）同 `/api/rank?h=24`（播放數）。

## 4) 自家追蹤（免第三方）
- `/api/play` → D1 `plays`（播放；同一 IP＋片＋小時去重）
- `/api/ad` → D1 `ad_daily`（廣告曝光／點擊；曝光同一 IP＋版位＋日去重）
- `/track` → Cloudflare Analytics Engine（pageview／play／line_fail／search／spin_* 等）
- 廣告 link 全部有 UTM：`utm_source=juhui&utm_medium=card|banner&utm_campaign=<slot>`（包括新 `vpnHint`）。
