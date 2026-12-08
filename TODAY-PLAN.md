# 劇匯 JUHUI — 開工進度（2026-12-08）

## ✅ 已完成

### 1️⃣ 後台安全鎖 — 完成 🔒
- Access app「juhui-admin」destinations：`/api/admin/*` + `admin*`（UI 頁）雙護
- 實測：`/admin/`、`/admin-health/`、`/api/admin/audit` 全部 302 → polished-forest-6fc0.cloudflareaccess.com ✅
- wrangler.toml 加咗 `ACCESS_TEAM`＋`ALLOW_EMAILS`（[vars] 直傳部署自動帶上）
- `_auth.ts` AUD 改可選（新版 dashboard 冇得睇 AUD；issuer + email 白名單已夠安全）
- Policy：Allow · Emails chunyup1224@gmail.com · session 24h

### 2️⃣ GitHub Actions 自動同步 — 完成 ✅
- **踩坑記錄**：`sync.yml`/`deploy.yml` 嘅 `env: { SITE: ${{...}} }` inline YAML 雙大括號 parse 失敗 →
  GitHub 用 file path 當 workflow 名、冇 Run workflow 掣 → 改 block style 修好
- 試跑全綠：採集 → probe → build → 部署 → IndexNow（run id 48065860949）
- 由 2026-12-08 起**每 6 小時自動**一條龍

### 4️⃣ 深度抓經典片 — 完成 ✅
- wujin 深度 3000 頁：**61,753 部**（19 倍），最早年份 1915，全部有線路
- keep 旗 59,674 部唔受 7 日清理

### 🆕 方案 B 輕量版（動態 watch 頁）— 完成 ✅
- **問題**：61,753 部全部 static build = 64,373 頁 > CF Pages 20,000 上限
- **解法**：static 只 build 600 部熱門（種子 24 + 最新 576）→ 3,196 頁；
  長尾 6.1 萬部由 `functions/watch/[slug].ts` 邊緣動態 render
- `postbuild.mjs`：library.json 拆 124 個分塊（~500KB/塊）→ `dist/lib/`＋slug→分塊 index
- Function 用 `env.ASSETS.fetch()` 拎 static watch 頁做 layout 殼（header/footer/CSS/Player JS 全照用）
- **sitemap-tail**：長尾 6.1 萬 URL 補入 sitemap（2 檔）→ SEO 長尾 landing page 全開
- 踩坑：`env.ASSETS.fetch('/path')` 要用 `new URL('/path', request.url)`（wrangler 唔收相對 string）；
  中文 slug 要 `decodeURIComponent`（params 係 URL 編碼形式）
- 實測 4 case：static / ASCII長尾 / 中文長尾 / 404 全過；e2e 14/14 綠
- 已部署上線 + IndexNow ping（200）

### 5️⃣ IndexNow — 完成 ✅
- key `b7271e18b54344deb1bd261f463aa94a` 已入 wrangler.toml ＋ key 檔案上站（200 OK）
- 本機 ping 實測 200

## 📋 剩低要用戶做

### 3️⃣ 買 domain — 完成 ✅
- `juhui.com`／`juhui.tv`（registry Reserved）買唔到 → 用戶買咗 **`juhuitv.app`**（US$8.20 首年 / $14.20 續年）
- Pages custom domain：`juhuitv.app` active（cert google）＋ `www.juhuitv.app` initializing
- DNS：apex CNAME flattened + www CNAME → juhui.pages.dev（Proxied，用戶 dashboard 手動加）
- SITE／robots.txt／首頁總台膠囊／DMCA email 全部改 `juhuitv.app`，已部署＋驗證全 200
- **待辦**：Search Console 提交 sitemap（https://juhuitv.app/sitemap-index.xml，6.4萬 URL）

## 💰 賺錢待用戶
- VPN affiliate：ExpressVPN / NordVPN 註冊拎 link → 我整 watch 側欄卡
- CPA：匯成 https://hczzw.com/index.php?e=index.register / 愛尚 http://www.23cpa.com
- TG 頻道：開好話我知 username → 我接自動推送

## 🏗 方案 B 架構筆記（日後維護必讀）

```
npm run build = astro build + postbuild.mjs
postbuild:
  1. library.json → 124 個分塊（dist/lib/chunk-N.json + index.json）
  2. 掃 dist/watch/ → functions/_static-slugs.json（600 部）
  3. sitemap-tail-N.xml（長尾 6.1萬 URL）＋ sitemap-index.xml 加 entry
```

- `functions/watch/[slug].ts`：slug 喺 static 名單 → `ASSETS.fetch()` 直出；
  否則讀分塊 render；真冇片 → 404
- 分塊（`public/lib/`）同 `functions/_static-slugs.json` 係生成物，gitignore
- CI checkout 冇分塊 → build → postbuild 即場生成，唔使 commit
- Function 版 watch 頁有 `cache-control: s-maxage=86400, stale-while-revalidate=604800`（edge cache）
- Player 邏輯：static 頁同動態頁共用同一個 `/_astro/Player...js`（殼頁載入），`.stage` DOM 同構
- `?ep=` 換集：動態頁用 inline script 改 `lineData` JSON
- 新增嘢注意：postbuild 只係 build 生成物搬運；改片庫邏輯去 `sync.mjs`／`library.ts`
