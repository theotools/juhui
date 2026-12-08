# 劇匯 JUHUI — 開工進度（2026-12-08）

## ✅ 已完成（agent 做）

### 0. 發現＋修正 branch bug
- **所有 workflow 寫住 `main` 但 repo branch 係 `master`** → deploy/e2e/migrate workflow 由來未跑過！
- 已改齊 master ✅（呢個係大發現 — 之前仲諗緊點解自動同步未行）

### 1️⃣ GitHub Actions 自動同步 — agent 部分完成
- `sync.yml` 重寫：每 6 小時採集 → probe（抽樣 1200）→ build → **直傳部署 Pages** → IndexNow ping
- `deploy.yml`：push 觸發部署＋IndexNow（branch 修 master）
- 新增 `scripts/indexnow.mjs`（冇 key 時優雅跳過）
- **你要做**（見下面清單）

### 2️⃣ IndexNow ping — 完成
- key `b7271e18b54344deb1bd261f463aa94a` ＋ key 檔案 `public/{key}.txt` 已上站（200 OK）
- 本機實測 ping：`indexnow 200` ✅（Bing 已收到）
- **你只要**：CF Pages → Settings → Environment variables → 加 `INDEXNOW_KEY` = `b7271e18b54344deb1bd261f463aa94a`（production）

### 4️⃣ 深度抓基建 — 完成
- `sync.mjs` 加 `DEEP_IDS=wujin` 環境變數 → 指定源深度抓
- 新加 `keep` 旗：深度抓嘅片唔受 `STALE_DAYS` 7 日清理誤殺（實測驗證：397 部 keep 片 STALE=1 全保留）
- 已部署：**3,437 頁**（2,254 → 3,437，wujin 深度 20 頁測試已入 1,100 部）
- **你點頭就跑大版**：`DEEP_IDS=wujin MAX_PAGES=3000 npm run sync`（約 1–2 小時，4–5 萬部入庫，2015 年片）
- ⚠️ 頁數上限：3,437 頁都未撞 2 萬，但 5 萬部 → 可能 1.2 萬頁，仲有位；10 萬部就會撞 → 到時用「方案甲」揀熱門生成

### 🐛 途中發現修正
- 分類頁「全部」收起跨頁結果有 30ms 窗口（Playwright 撞到）→ 改同步收起 ✅ 14/14 綠
- e2e 13 passed + 1 failed → 修正後 **14 passed** ✅
- check 0 errors ✅

## 📋 你而家要做的（CF dashboard + GitHub）

### A. 後台安全鎖（5 分鐘）
1. CF dashboard → **Zero Trust** → Access → **Applications** → Add → Self-hosted
2. Domain: `juhui.pages.dev` + Path `/api/admin/*`
3. Policy: Include → Emails → `chunyup1224@gmail.com`
4. 記低：**Team name**（`xxx.cloudflareaccess.com` 嘅 xxx）＋**AUD**（application 概覽有）
5. CF Pages → juhui → Settings → Environment variables → production：
   - `ACCESS_TEAM` = team name
   - `ACCESS_AUD` = AUD tag
   - `ALLOW_EMAILS` = `chunyup1224@gmail.com`
6. 重新 deploy（我幫你 / 或者 push 觸發）

### B. GitHub Actions（5 分鐘）
1. GitHub repo → Settings → Secrets and variables → Actions → New secret:
   - `CLOUDFLARE_API_TOKEN`：CF My Profile → API Tokens → Create → Edit Cloudflare Workers template + **加 Cloudflare Pages Edit 權限**
   - `CLOUDFLARE_ACCOUNT_ID` = `835ace6318a073bc3b8b4b3739115572`
2. Actions → sync → Run workflow（手動試一次）

### C. IndexNow（1 分鐘）
CF Pages → juhui → Settings → Environment variables → production：
- `INDEXNOW_KEY` = `b7271e18b54344deb1bd261f463aa94a`

### D. 深度抓點頭（我跑）
- 「OK」一聲就跑 `DEEP_IDS=wujin MAX_PAGES=3000 npm run sync`（1–2 小時）

## 💰 賺錢待你
- VPN affiliate：ExpressVPN / NordVPN（註冊拎 link → 我做 watch 側欄卡）
- CPA：匯成 https://hczzw.com/index.php?e=index.register / 愛尚 http://www.23cpa.com
- TG 頻道：開好話我知 username，我接自動推送
