# 劇匯 JUHUI — 今日開工清單（2026-12-08）

## 次序（講好咗照舊行）

### 1️⃣ 後台安全鎖（用戶要喺 CF dashboard 做，5 分鐘）
- /admin 而 production 而家全網開放（audit API 實測 200）— 最風險
- 用戶要做：
  1. CF dashboard → Zero Trust → Access → Applications → **Add an application** → Self-hosted
  2. Application domain：`juhui.pages.dev` + path `/api/admin/*`（同埋 `/admin*` 如果想鎖 UI）
  3. Policy：Include → Emails → `chunyup1224@gmail.com`
  4. 記低兩個值：
     - **Team name**（Zero Trust 首頁左邊 team domain，例如 `xxx.cloudflareaccess.com` 嘅 xxx）
     - **AUD tag**（Application 概覽頁會見到「AUD」一串 32 位 hex）
- 之後喺 CF Pages project → Settings → Environment variables 設：
  - `ACCESS_TEAM` = team name
  - `ACCESS_AUD` = AUD tag
  - `ALLOW_EMAILS` = `chunyup1224@gmail.com`
- 設好 redeploy → /api/admin/* 冇 token 就 401

### 2️⃣ GitHub Actions 自動同步（用戶要喺 GitHub repo 做，10 分鐘）
- workflows 已改好（sync.yml 直傳部署模式；deploy.yml branch 改 master）
- 用戶要喺 GitHub repo settings 做：
  1. Settings → Secrets and variables → Actions → **New repository secret**
  2. `CLOUDFLARE_API_TOKEN` = CF dashboard 建（My Profile → API Tokens → Create Token）
     - Template：**Edit Cloudflare Workers** — 但記得加 **Cloudflare Pages: Edit** 權限
     - Account resources：include → chunyup1224@gmail.com 個 account
     - Zone resources：唔使（Pages 唔使 zone）
  3. `CLOUDFLARE_ACCOUNT_ID` = `835ace6318a073bc3b8b4b3739115572`
- 設好 → repo Actions → sync workflow → **Run workflow** 手動試一次
- 成功 → 之後每 6 小時自動採集＋build＋deploy＋IndexNow

### 3️⃣ 買 domain（用戶 CF Registrar，15 分鐘）
- 建議 `juhui.com`（~US$10/年）或 `juhui.tv`（~US$30/年，影視感強）
- CF dashboard → 域名註冊（Domain Registration）→ 註冊域名
- 買完話我知 → 我做：
  1. Pages project → Custom domains → 加 `juhui.com`
  2. `astro.config.mjs` 改 `site` → `https://juhui.com`
  3. `robots.txt` 改 sitemap URL
  4. Search Console 提交 sitemap
- ⚠️ 換 domain 前唔好開 Search Console（.pages.dev 冇得驗證）

### 4️⃣ 深度抓經典片（方案 B 溫和版）— 我做
- wujin 抓到 2015 年（~3,000 頁 / 4–5 萬部）
- 本機跑 `MAX_PAGES=3000 npm run sync`（要 1–2 小時，唔使網絡壓力大）
- 抓完 probe 抽樣清死線
- ⚠️ CF Pages 2 萬頁上限 — 要檢查 build 頁數；爆就實行「方案甲」（熱門片生成 watch，長尾入搜索索引）

### 5️⃣ IndexNow ping（SEO）— 已寫好
- `scripts/indexnow.mjs` 已寫好（sitemap 頭 100 條）
- key 檔案 `public/b7271e18b54344deb1bd261f463aa94a.txt` 已生成
- 用戶要喺 CF Pages project 加環境變數 `INDEXNOW_KEY` = `b7271e18b54344deb1bd261f463aa94a`
- 等自動 deploy 跑第一次就能驗證

### 6️⃣ TG 頻道 + RSS 自動推送（用戶開頻道先）
- 用戶：Telegram 開 channel（公開 username，例如 `@juhui_daily`）
- 之後話我知 username → 我接 automatic post（bot token + chat id）

## 💰 賺錢待用戶註冊拎 link
- VPN（主菜）：ExpressVPN https://www.expressvpn.com/affiliate ＋ NordVPN https://www.nordvpn.com/affiliate
- CPA（副菜）：匯成 https://hczzw.com/index.php?e=index.register ＋愛尚 http://www.23cpa.com
- 拎到 link → 我整 watch 頁側欄推廣卡片

## 📌 未解
- 「午夜版」成人導流掣：等用戶決定導去邊＋放邊
- TG 頻道等用戶開
- Search Console 等買 domain
