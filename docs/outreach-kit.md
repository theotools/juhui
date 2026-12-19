# M2 Outreach Kit — 直接賣位／B2B 開場（2026-12-20）

> 用途：/advertise 同 /services 已經上線，呢份係「開口」用嘅模板同目標清單。
> 原則：唔好第一封就硬銷；先俾具體數字／七日試位，再談錢。全部人手寄，唔用 mass mail。

## 0. 開場前準備（每次寄之前睇一眼）

- 最新實測數據：`https://juhuitv.app/api/adstats?d=30`（公開 JSON，曝光／點擊／CTR）
- 版位價目：`https://juhuitv.app/advertise`（USD：homeTop $60、watchSide $90、watchSide2 $50、watchBelow $70）
- B2B 價目／Demo：`https://juhuitv.app/services`、`https://juhuitv.app/api/demo?kind=tv&limit=5`
- 片庫實數：`https://juhuitv.app/about`（build 時由 catalog 計，唔係寫死）
- 承諾：零彈窗、零插播、只有靜態贊助卡；每版位只放一張；外部連結 `rel="sponsored nofollow"`。

## 1. 目標清單（按可達性排）

| 優先 | 對象 | 切入點 | 用邊個 endpoint |
|---|---|---|---|
| A | NordVPN affiliate manager（已有 aff_id 162924） | 要求第二個 offer／更高 tier、做 watchSide A/B 報告 | 寄 `/api/adstats` 截圖 |
| B | Surfshark / PureVPN / ExpressVPN affiliate | watchSide2 第二格 A/B；香港／台灣華語流量 | `/advertise` |
| C | 影視 App／播放器／電視盒／網盤（夸克、阿里雲盤） | watchBelow「睇完片先見到」高轉化 | `/advertise` + `/services` |
| D | 同類影視聚合站長、小型影視站 | 片庫 API（免採集、繁簡雙軌、已清死線）；代建站 | `/services` + `/api/demo` |
| E | 大陸 CPA 聯盟（匯成 hczzw、愛尚 23cpa） | watchBelow CPA offer（要 offer 專屬 link，唔係註冊頁） | 後台申請 offer 後貼落 `src/data/ads.ts` |

## 2. 模板 A：VPN／App 直接賣位（英文短版，適合 affiliate manager）

Subject: JUHUI (juhuitv.app) — sponsored placement for [Brand], static card only

Hi [Name],

I run JUHUI (https://juhuitv.app), a Traditional Chinese streaming index — ~78,900 titles, no login required,
zero pop-ups / zero mid-roll, only static sponsored cards. Current inventory is one NordVPN card on the watch page.

We have two placements open for a direct monthly sponsor:
- Watch page sidebar #1 / #2: USD 90 / USD 50 per month
- Watch page below episodes: USD 70 per month (highest intent, seen after the episode list)

Numbers are public: https://juhuitv.app/api/adstats?d=30 (impressions/clicks/CTR, deduped per visitor per day).
Full rate card + rules: https://juhuitv.app/advertise

Happy to give you a free 7-day test slot for A/B before any payment. Creative is a text card (title + one line + CTA)
or a 16:9 banner; no third-party JS needed.

Thanks,
[Your name] — ads [at] juhuitv [dot] app

## 3. 模板 B：B2B 片庫 API（中文，適合站長／同行）

Subject: 劇匯 JUHUI 片庫 API — 78,900 部、繁簡雙軌、免登記試用

你好 [稱呼]，

我哋係劇匯 JUHUI（https://juhuitv.app），整理咗 78,900 部影視索引（劇集／電影／動漫／綜藝／短劇），
已去重、已按 probe 清死線，有官方繁體譯名欄位（nameTw），JSON 直出。

免登記試用（即開即得）：
https://juhuitv.app/api/demo?kind=tv&limit=5

價目（USD）：
- 試用：$0，500 次／月
- 標準：$35／月，20,000 次、60 req/min、全庫分頁篩選
- 自建站：$600 起（同款 Astro 站 + 你嘅域名／品牌，包上 Cloudflare Pages）

詳情／Schema／查詢表單：https://juhuitv.app/services
可以直接回呢封 email 或填表，24 小時內覆。

[Your name] — ads [at] juhuitv [dot] app

## 4. 模板 C：七日試位 follow-up（短）

Subject: Re: [Brand] × JUHUI — 7-day test slot

Hi [Name],

Quick follow-up: the [watchSide2 / watchBelow] slot is still open. I can put your static card up for 7 days
at no cost so you can see real clicks from https://juhuitv.app/api/adstats?d=7 before deciding.
Just send a title, one-line description, CTA text and destination URL (with your tracking parameters).

[Your name]

## 5. 寄出之後（唔好漏）

- 每次寄出記低：日期、對象、模板、回覆；一星期冇回覆先 follow-up 一次，唔好連環寄。
- 有客確認：改 `src/data/ads.ts` 對應 slot（記得 `utm_campaign=<slot>`、`till` 到期日），
  Function 長尾頁 `functions/watch/[slug].ts` 嘅內嵌 HTML 同步改，跑 `npm run check && npm run build && npm run test:smoke && npx playwright test`。
- 每星期睇 `/api/adstats?d=7`：CTR 低過 0.3% 要換文案／位置；曝光跌 >20% 要減位。
- 一個月目標：至少 1 個直接贊助或 1 單 B2B；兩個月仍 < USD 30 且冇 B2B 回覆 → 停擴位，集中賣引擎。
