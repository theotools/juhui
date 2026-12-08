# 劇匯 JUHUI — 開工進度（2026-12-08）

## ✅ 已完成

### 1️⃣ 後台安全鎖 — 完成 🔒
- Access app「juhui-admin」destinations：`/api/admin/*` + `admin*`（UI 頁）雙護
- 實測：`/admin/`、`/admin-health/`、`/api/admin/audit` 全部 302 → polished-forest-6fc0.cloudflareaccess.com ✅
- wrangler.toml 加咗 `ACCESS_TEAM`＋`ALLOW_EMAILS`（[vars] 直傳部署自動帶上）
- `_auth.ts` AUD 改可選（新版 dashboard 冇得睇 AUD；issuer + email 白名單已夠安全）
- Policy：Allow · Emails chunyup1224@gmail.com · session 24h

### 5️⃣ IndexNow — 完成 ✅
- key `b7271e18b54344deb1bd261f463aa94a` 已入 wrangler.toml ＋ key 檔案上站（200 OK）
- 本機實測 ping：200（Bing 收到）

### 0. branch bug 修正
- 所有 workflow `main` → `master`（之前由來未跑過！）

### 🐛 途中修正
- 分類頁「全部」30ms 窗口 bug → 同步收起 crossGrid，14/14 e2e 綠

## 📋 剩低要用戶做

### B. GitHub Actions secrets（5 分鐘）
1. GitHub repo → Settings → Secrets and variables → Actions → New repository secret:
   - `CLOUDFLARE_API_TOKEN`：CF dashboard → My Profile → API Tokens → Create Token
     - Template「Edit Cloudflare Workers」→ 記得加 **Cloudflare Pages: Edit** 權限
     - Account resources: include → 你個 account
   - `CLOUDFLARE_ACCOUNT_ID` = `835ace6318a073bc3b8b4b3739115572`
2. GitHub repo → Actions → sync → Run workflow 手動試一次

### 3️⃣ 買 domain（15 分鐘）
- CF dashboard → Domain Registration → 註冊域名
- 建議 `juhui.com`（~US$10/年）或 `juhui.tv`（~US$30/年）
- 買完話我知 → 我接 Pages custom domain ＋改 SITE ＋Search Console

## ⏳ 跑緊
- 深度抓經典片：`DEEP_IDS=wujin DEEP_PAGES=3000 npm run sync`（背景行緊，完成報數）

## 💰 賺錢待用戶
- VPN affiliate：ExpressVPN / NordVPN 註冊拎 link → 我整 watch 側欄卡
- CPA：匯成 https://hczzw.com/index.php?e=index.register / 愛尚 http://www.23cpa.com
- TG 頻道：開好話我知 username → 我接自動推送
