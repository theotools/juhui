# AGENTS.md — 劇匯 JUHUI 交接筆記（寫畀 AI agent / 新同事）

> 你接手嘅係一個「iLuju 風格」嘅影視站：Astro 靜態站 + Cloudflare Pages Functions + D1。
> 呢份文件唔係願景，係**現況**：照住做就唔會踩爆已經修好嘅坑。
> 全部註解／文案用**繁體口語（港式）**，唔好改做書面簡體，除非用戶要求。

---

## 🆕 2026-12-30 最新接手修正（取代下面 12-26 舊數字）

- **live 片庫**：~147,491 部（`/lib/idx-meta.json` total）；本地 `library-seed.json.gz` 146,027 部（~80.5 MiB，貼近 GitHub 100 MiB 單檔上限）。
- **Deploy 失敗根因已修**：`postbuild.mjs` 以前固定 500 部一塊，full sync 後 `lib/chunk-0.json` 27.4 MiB 超過 CF Pages 25 MiB 上限。已改 **byte-bounded 8 MiB／塊**＋dist 單檔 >24 MiB 直接 fail 早提示；sync-auto／sync-fast／deploy 加 deploy retry，cache save 改 `always()` 唔會 deploy fail 就丟片庫。
- **主站源 30 個**：新增 `ruyi` 如意（`rym3u8` 直連；backup `cj.rytvapi.com`／`bycj.rytvapi.com`；`onlyLines:['rym3u8']`）。`npm run check:sources` 見全部源；ruyi `ac=list` 93,359 部。
- **directTs whitelist**：`functions/m3u8.ts` 對已驗 CORS/Range host（`bfikuncdn.com`、`lzcdn*`／`lz-cdn*`、`ryiplay*`／`ryplay*`、`gs.gszyi.com`、`*.baisiweiting.com`）直接輸出 TS URL；playlist／key 仍 proxy；Player 可用 `&ts=proxy` fallback。`npm run check:direct-ts` 逐 host 驗 206＋ACAO。
- **Probe／speed-health ranking**：`probe.mjs` 抽樣改全庫平均分佈（可 `ONLY_IDS`、`PROBE_LINES`），寫 `line.speed`／`latency`／`health`，並生成 `lib/source-health.json` 源排名；Player 修正 pref/alt DOM index bug、按 speed/health ranking 選線、fatal error／9s 連線 timeout／10s 卡頓自動 failover（proxy→全 TS proxy→直連）。
- **iKanPP pilot**：`scripts/ikanpp-pilot.mjs` 用 Playwright 量 top 50（2024+ views 最高）official 覆蓋／解流成功率／TTFB／速度／成本；每週 workflow 追加 `research/ikanpp-pilot/history.jsonl`，4 週後再決定。
- `npm run test:sync` 會覆寫本地 `library.json` 做 mock 20 部；跑完要由 gzip seed 或 cache 還原先好 build。
- **每週片源維護（2026-12-31 新增）**：
  - `probe.mjs` 熱門優先抽樣：`SAMPLE=800` 時 `HOT_SAMPLE=600`（static 600／高熱度片）＋其餘全庫平均；`sync-auto` 用 1200/900。
  - `sync.mjs` 寫 `src/data/generated/source-status.json`（actions/cache 同 library 一齊傳；gitignore）；連續 3 次源失敗 quarantine 24h；成功記住 workingApi（backup API 優先）。
  - `check-sources.mjs --json` 會驗埋 `apis` backup 域；`source-health.yml` 每週一 04:00 HKT 出 `research/ops/source-health/` 週報（API、backup、熱門 600 健康、quarantine）。
  - `source-discovery.yml` 每週一 03:00 HKT 掃 ziyuanzu CMS feed（feed 失敗會 fallback `research/source-candidates/feed-snapshot.json`）：API／m3u8／TS 速度／重複率／成人 keyword 過濾；連續 2 週達標先自動升 1 個上 `sources.mjs`（`auto_` 上限 5；CI 已連續兩週驗證並自動加 `auto_iqiyizyapi_com` 愛奇藝資源站，主源 31 個）；報告 `research/source-candidates/`。
  - `marketing-weekly.yml` 每週一 09:00 HKT 出 `research/marketing/weekly/latest.md`（本週新片／更新、TG＋社群 UTM 文案、熱門 top100 內容待辦）；e2e workflow 已 paths-ignore `research/**`，bot report commit 唔會再 trigger 20 分鐘 build。

---

## ⭐ 接手狀態（handoff 時睇呢段先）

**更新日期：2026-12-26（repo 已轉 public；Actions 免費 unlimited；已加新源＋深庫 backfill）。**
以下數字取代 12-20 舊料：

```
npm run check        → 0 errors / 0 warnings / 9 hints（103 files）
npm run build        → 4,718 頁（112,440 部真片；static 600 部 watch/title 預渲染；Node 22 + NODE_OPTIONS=--max-old-space-size=6144）
npx playwright test  → 59 passed（astro preview 跑）
npm run test:smoke   → sync + build 全過
npm run check:sources → 驗證採集源（main / adult）
```

**片庫最新**：112,440 部；年份分布：2020+ 73,451 / 2010–19 6,951 / 2000–09 14,046 / 1990–99 7,524 / <1990 9,803 / year0 665；2010 前 31,373 部。
**2026-12-26 新增 9 個主流源**：guangsu 光速、haohua 豪華、subo 速播、youzhi 優質(1080zyk)、tianya 天涯、aidan 艾旦、maotai 茅台、sakura 櫻花、yaya 鴨鴨（apis 加 zuidazy/niuniu 備份）；共 27 個主站源。成人源獨立放 `scripts/sources-adult.mjs`（唔入主站 sync）。
**深庫 backfill**：`sync.mjs` 支援 `ONLY_IDS` / `ARCHIVE_IDS` / `ARCHIVE_PAGES` / `ARCHIVE_YEARS`（例如 `ARCHIVE_YEARS=1950-2009` 對支援 `year=` 嘅源逐年抓晒；archive 新片 `keep:true` 同用來源時間做 updatedAt）。今次已用 lzi/baofeng/huya archive 1950–2009，由 83,947 → 112,440 部。`library-seed.json.gz` 已更新（約 56MB）。
**Cron（public Actions 免費後還原）**：sync-fast 每 2h、sync-auto 每 6h、probe 每 2h、banners 每週。

**主要功能（2026-12-22/23 新增）**
- Hero：`scripts/hero-banners.mjs` 自動整 16:9 橫向 banner（Douban 劇照優先，冇就 ffmpeg 抽幀）→ `public/hero/*.webp` + `src/data/hero-banners.json`；`.github/workflows/banners.yml` 每週更新。
- 搜尋：OpenCC 繁轉簡（lazy dynamic import）＋英文關鍵字 `EN2ZH`；sync 儲 `alias`（macCMS `vod_sub` + `vod_en`）；搜尋索引第 12 欄 alias。
- 首頁：「本週追劇」`src/components/WeeklySchedule.astro`（7 日 tile + 4 類：電視劇/動漫/綜藝/電影）；區塊次序 Top10 → 本週追劇 → 精選電影 → 熱門劇集 → 沉浸短劇 → 下飯綜藝 → 熱血動漫 → 精選主題片單。
- 導航：940px+ 置中膠囊；active 淡白底＋主題色邊框/光暈。
- Telegram：`@juhuitvapp` header/footer/support/advertise 入口。
- 播放器：手動畫質（`#qualitySel`）；卡頓 >5s／全部線路失敗顯示 VPN 提示（`#vpnHint`，slot `vpnHint`，UTM）。
- 片源：`sources.mjs` 支援 `apis` 備援域（12 個源已加）；`sync.mjs` 用 OpenCC+去標點正規化合併跨源同名（1,400+ dupes）；只有 status/集數真變才更新 `updatedAt`（保留舊 updatedAt）。
- 追蹤：Cloudflare Web Analytics 由 CF 自動注入（唔使 `PUBLIC_CF_BEACON`）；`/track` 加 UTM/referrer 歸因寫 D1 `traffic_daily`（migration 0006），`GET /api/traffic?d=30`、`/admin-ads` 有流量來源表。
- SEO/性能：`scripts/indexnow.mjs` 改讀 `sitemap-index.xml`（之前讀 `/sitemap.xml` 404）；預設港式繁體（`storedLang` 預設 tw）；`/hero/*` immutable cache；OpenCC 改 dynamic import（base 唔再首屏載 1.19MB zh chunk）。
- `/advertise`：直客套餐（4 格 USD 220/月、3 個月 9 折、7 日試位）＋公開 `/api/adstats`。
- 2026-12-26：repo 由 private 轉 **public**（解決 GitHub Actions 2,000 分鐘用盡）；cron 減量：`sync-fast` 每 6 小時、`sync-auto` 每 12 小時、`probe` 每 6 小時；`banners` 每週。
- 分類頁篩選：任何 filter active 都由 facet 全庫索引 render `crossGrid`；初始顯示全庫總數；A2HS bar 修好 `[hidden]` display 同可撳（立即加入／複製網址）；`/schedule` 近 4 日冇更新時 fallback 最新 60 部。

**片庫**：約 83,947 部（tv/movie/anime/variety/short）；`library-seed.json.gz` 已更新（約 34MB）。本機 `library.json` 係 ignored，靠 actions/cache 傳；`npm run test:smoke` 後 `functions/_static-slugs.json` 會變 smoke 版，要再 `npm run build` 還原。Node 26 本地 build 會 OOM，用 `npx node@22.18.0 node_modules/astro/astro.js build`。

### 性能紅線（改版面時要守）

片庫過千之後，**任何「全量 render」嘅頁面都會令 HTML 爆 MB 級**。現時守則：
- 首頁每條橫欄最多 `RAIL_N = 15` 張卡（index.astro）
- 專題頁 `/topic/[slug]` 上限 60 張（其餘跳去分類頁）
- `/search`、`/rank` HTML 已經 < 1 MB：全庫索引搬去 `/lib/idx/<build-hash>/search-N.json`（2000 部一塊，共 40 塊）、
  `rank.json`、`status.json`；前端讀 `/lib/idx-meta.json`（cache-bust + no-store）逐塊串流。
  `/rank` 首屏 meta 只帶頭 100 部，其餘由 `rank.json` 補。
- 分類頁全庫篩選用 `/lib/facet-<kind>-<n>.json`（500 部一塊，12 欄），`facet-index.json` 係塊數。
- 老虎機候選用 `/lib/spin-<kind>-<n>.json`（500 部一塊，12 欄：slug,name,nameTw,year,region,genres,rating,status,poster,aliveLines,episodes,hook），
  `spin-index.json` 係 `{ kind: [塊數, 總數] }`；只收有海報、評分 ≥5、年份 1990–今年、有 alive line 嘅片（13,565 部）。

### 最後完成咗咩

1. **片庫大升級（升級路線①）**：`MAX_PAGES=40` → **2,060 部真片**、probe 三輪清死線
2. **演職員（升級路線②）**：sync 抓 `vod_director` / `vod_actor`
   → watch 頁新增「导演／主演」區塊（.castbox，演員名可撳去搜尋）
   → 搜尋索引加 `a:` 欄位：**打演員名都搵到戲**
3. **繼續观看（升級路線③）**：
   - `src/lib/watchlist.ts` 新增 `juhui_hist` store（24 部上限、記 ep＋秒數＋片長）
   - Player 攞 stage data-* 記錄播放進度；返嚟會自動跳上上次睇嘅位（>30 秒先記）
   - 首頁「继续观看」橫欄（有進度條 .cwbar 顯示睇咗幾 %）
   - `/me` 加「最近睇過」區塊，可逐條刪除 ＋ e2e×2
   - `functions/img.ts` → 搬去 **`functions/img/[[path]].ts`**（原本 `/img/tmdb/*` 根本中唔到 Function）
   - `public/_routes.json` 重疊規則（`/api/*` + `/api/admin/*`）會令 wrangler 拒絕啟動 → 改成 `/m3u8*`,`/img`,`/img/*`,`/track`,`/api/*`
   - Pages Function `throw new Response()` 變 500 → 加 `functions/api/admin/_auth.ts` 嘅 **`withAuth()`** wrapper
8. **後台本機可用**：`overrides.ts` 冇 `GH_*` 時走記憶體模式（回 `local:true`）、
   `_auth.ts` dev 放行判斷移到 token 檢查之前、`sync.mjs` 改多頁並行（`CONCURRENCY`）

### 已實測通過嘅本機驗證（可信，唔使重做）

```powershell
npm run db:migrate:local
npm run build ; npx wrangler pages dev dist --port 8788
# /img/tmdb/w185/nKhiK99WZohc3fJsTXJLf4SrSEY.jpg → 200 image/webp
# /m3u8?u=https%3A%2F%2Ftest-streams.mux.dev%2Fx36xhzz%2Fx36xhzz.m3u8 → 200 mpegurl
# POST /api/play {slug:nimen,ep:1} → 204；GET /api/rank?h=24 → rows[0].plays=1（再 POST 去重）
# GET /api/admin/{audit,titles,overrides} → 200；PUT overrides → {"ok":true,"local":true}
# POST /api/admin/import（中文 JSON）→ 匯入成功、audit 有紀錄、DELETE/PATCH 正常
```

### 接落手最值得做（優先次序）

1. **Cloudflare 實際部署**：D1 id 未填（`wrangler.toml` 仍係 `REPLACE_WITH_YOUR_D1_ID`）、
   `GH_*` / `DEPLOY_HOOK` / `ACCESS_TEAM,AUD` 未設。照 TUTORIAL 第 7 步做。
2. **直播真源**：`src/data/live.ts` 仲係示範流；加 iptv-org／電視台官方 m3u8（記得版權）。
3. **定時同步**：`.github/workflows/sync.yml` 每 6 小時跑一次採集＋probe＋commit；
   部署之後開 `MIRROR_ENABLED` / `MEILI_ENABLED` var 就會一齊行鏡像同索引。
4. 繼續豐富片庫：`MAX_PAGES=40 npm run sync` 可以抓到幾千部（而家只係每源 6 頁）。

### 換人前注意

- **唔好貼超過 4 張截圖入對話**（模型圖片輸入上限會令成個 session 卡死）；
  驗 UI 用 DOM 讀取（TUTORIAL 第 4 步個 snippet）。
- `dev.log` / `mock.log` / `.wrangler/` 已入 `.gitignore`，唔使理。
- 改完最低門檻：`npm run check && npm run build && npm run test:smoke && npx playwright test`。


---

## 0. 一分鐘版

```
npm install
npm run dev      → http://localhost:4321
npm run build    → dist/（44 頁）
npm run preview  → 用 dist 預覽
npm run check    → astro check（型別，0 error 0 warning）
npm run test:smoke  → 假 macCMS 接口跑 sync + 假資料跑 build（唔使網絡）
npx playwright test  → E2E
npm run bundle   → 打包全部原始碼做一個 md（俾另一個模型食）
```

- Node **>= 22.18**（`package.json` engines）。
- 冇 `.env` 都跑得：所有外部服務（D1 / R2 / Meili / CF Images / Access）都係 optional，冇設定就自動 fallback。
- 改完嘢最低要求：`npm run check` + `npm run build` 成功 + `npx playwright test` 全綠。

---

## 1. 技術棧同目錄

| 層 | 用咩 |
|---|---|
| 框架 | Astro 5（`output: static`，預設）+ `@astrojs/sitemap` |
| 播放 | `hls.js`（`src/components/Player.astro`，inline module script） |
| 樣式 | 一個 `src/styles/global.css`（純 CSS，CSS 變數做主題） |
| 邊緣 | Cloudflare Pages Functions（`functions/**`）＋ `functions/m3u8.ts` 代理 |
| 資料庫 | Cloudflare D1（`migrations/*.sql`），本地用 `wrangler d1 ... --local` |
| 圖片 | `/img/*` Function 代理（TMDB / 任意外部 / R2），可選 CF Images |
| 搜尋 | 內建 JSON 索引（預設）＋ 可選 Meilisearch |
| 測試 | Playwright（`tests/`） |

```
juhui/
├─ astro.config.mjs       # site / sitemap（filter 走 search|me|admin）
├─ wrangler.toml           # D1 / R2 / Analytics 綁定（id 要自己填）
├─ src/
│  ├─ data/
│  │  ├─ catalog.ts        # 型別 + KINDS + posterUrl + 手寫種子片庫
│  │  ├─ library.ts        # 三層合併 → catalog / byKind / linesOf / searchIndex
│  │  ├─ topics.ts         # 專題片單（/topic/[slug]）
│  │  ├─ overrides.json    # 人工上下架 / 置頂（後台寫入）
│  │  └─ generated/        # library.json（採集）、db.json（D1 拉落嚟）— git 忽略
│  ├─ lib/
│  │  ├─ poster.ts         # ★ 瀏覽器用海報 URL（dev 直連 / prod 走代理）
│  │  ├─ filters.ts        # ★ 分類頁即時篩選 + 排序
│  │  ├─ watchlist.ts      # 追劇清單（localStorage，`juhui_fav`）
│  │  ├─ track.ts          # 事件上報（sendBeacon → /track）
│  │  ├─ search.ts         # 可選 Meilisearch 客戶端
│  │  └─ jsonld.ts         # schema.org 結構化資料
│  ├─ components/          # Base 以外全部係細組件：PosterCard / Rail / Player / ...
│  ├─ layouts/Base.astro   # header / nav / footer / 手機 dock / 主題切換
│  ├─ pages/               # 檔案路由，見下表
│  └─ styles/global.css
├─ functions/              # Cloudflare Pages Functions（見第 5 節：路徑 = 檔案路徑）
├─ scripts/                # 採集 sync / probe / 圖片 / D1 / Meili / WebSub
│  ├─ _sync-smoke.mjs      # 假 macCMS 接口 → 驗 sync.mjs（npm run test:sync）
│  └─ _build-smoke.mjs     # 假片 → 驗 build 產出（npm run test:smoke）
├─ migrations/             # D1 schema
├─ tests/                  # Playwright
└─ public/                 # _headers / _redirects / _routes.json / robots.txt
```

### 路由一覽

| 路徑 | 檔案 | 備註 |
|---|---|---|
| `/` | `pages/index.astro` | 焦點輪播 + 海報軌 + Top10 + 專題 |
| `/tv` `/movie` `/short` `/anime` `/variety` | `pages/[kind]/[...page].astro` | 由 `KIND_KEYS` 生成，`PAGE_SIZE = 24` |
| `/watch/[slug]` | `pages/watch/[slug].astro` | 播放器 + 選集（`?ep=`），`define:vars` script |
| `/search` | `pages/search.astro` | 前端索引搜尋（含簡繁 + 別名映射） |
| `/rank` | `pages/rank.astro` | 靜態評分榜 → 有 D1 就換真實播放榜 |
| `/me` | `pages/me.astro` | 追劇清單＋觀看護照（純 localStorage） |
| `/spin` | `pages/spin.astro` | 今晚睇乜 老虎機（noindex；每日 3 次、streak、pity、收藏冊） |
| `/services` | `pages/services.astro` | B2B 片庫 API／代建站：Demo、schema、查詢表單（/api/lead） |
| `/topic` `/topic/[slug]` | `pages/topic/*` | 編輯精選 |
| `/admin` | `pages/admin.astro` | 後台（上下架 / 置頂 / 批量匯入 / 審計） |
| `/sources` | `pages/sources.astro` | 貼 macCMS 接口 → 匯出 `library.json` |
| `/404` | `pages/404.astro` | 自訂 404（Astro 自動用） |
| `/feed.xml` | `pages/feed.xml.ts` | RSS |

---

## 2. 資料流（最重要，睇錯就會搵錯地方）

```
① src/data/catalog.ts  (手寫種子 seedCatalog)
② src/data/generated/library.json  (npm run sync 採集 / /sources 匯出)
③ src/data/generated/db.json       (npm run pull ← D1 titles 表)
                 ↓  library.ts 三層合併（後者覆蓋前者）
            catalog: Title[]
        ↙        ↓         ↘
   pages（SSR）  searchIndex  functions/api/rank（D1 有就用 D1）
```

`src/data/library.ts` 用 `import.meta.glob('./generated/*.json')` 讀檔案，
所以 **檔案唔存在都唔會 build 失敗**（唔好用頂層 `await import` 取代，會爆）。

合併後嘅規則：

1. `hidden` 或 `overrides.json[slug].hidden` → 唔出街
2. `overrides.json[slug].name / status` → 覆蓋
3. `overrides.json[slug].pinned` → 排前（數字越大越前）

`linesOf(t)`：有真實 `t.lines` 就用；冇就用 `DEMO_STREAMS`（兩條公開測試流），
`hasRealLines(t)` 用嚟判斷係咪示範流（`/watch` 頁面會顯示提示）。

---

## 3. 五個「一定會踩」嘅坑

### 3.1 `define:vars` 內嘅 script 唔經 TypeScript

```astro
<script define:vars={{ slug, maxEp }}>
  const btn = document.getElementById('shareBtn'); // 冇型別，唔好用 as
</script>
```

Astro 會將佢 inline，**原封不動**輸出。寫 `as HTMLElement` 就會 `SyntaxError: Unexpected identifier 'as'`。
如果想要 TS，就用普通 `<script>`（有 `import` 嘅 module script，Astro 會編譯）+ `data-*` 傳值。

### 3.2 `.card` 有兩個意思

`.card` 係海報卡（`<a class="card">`），但 `WatchButton` 卡片版係 `.watchbtn.card`（`<button>`）。
所以任何「數有幾張卡 / 只揀卡」嘅 selector 要寫 **`.grid > .card`** 或 `:scope > .card`。
`src/lib/filters.ts` 已經係咁做；你改 selector 時唔好退回 `querySelectorAll('.card')`。

### 3.3 圖片：dev 直連、prod 代理

- 伺服器／build 時：`catalog.ts` → `posterUrl()`
- 瀏覽器動態 render（search / me / admin / rank / sources）：**一定要用 `src/lib/poster.ts` → `clientPoster()`**

原因：`npm run dev` 冇 Pages Function，`/img/ext?u=...` 一定 404，console 會爆一堆紅字。
兩支 function 都係 `import.meta.env.DEV ? 直連 : 代理`，邏輯要保持一致。

`/img` 相關：`functions/img/[[path]].ts`（TMDB 前綴 / `?u=` 外部 / `?k=` R2）、
`functions/m3u8.ts`（m3u8 + 分段代理，改寫 `URI="..."`，會擋私有 IP 防 SSRF）。

### 3.4 `_routes.json` 決定「邊啲路徑入 Function」

`public/_routes.json` 目前 include：`/m3u8*`, `/img`, `/img/*`, `/track`, `/api/*`, `/watch/*`, `/title/*`, `/star/*`。
**唔好加 `/*`**，否則成個靜態站都會經 Function，慢 3–10 倍又燒額度。

**規則唔可以重疊**：`/api/*` 同 `/api/admin/*` 一齊寫，wrangler 會直接
`Invalid _routes.json ... Overlapping rules`，整個本站都起唔到。
有 `/api/*` 就已經包晒 admin，唔使再寫。`/m3u8` 要寫成 `/m3u8*`（帶 query）。

### 3.4b `_headers` 同 Cache-Control（2026-12-20 改）

- `_headers` 規則係**後蓋前**，而且同一個 header 出現兩次會**逗號合併**；`Cache-Control` 重複 directive 會被瀏覽器／邊緣當 stale。
- 現時寫法：`/*` 放最前（安全 header ＋ 預設 HTML cache）；所有要唔同 `Cache-Control` 嘅規則放後面，
  並用 `! Cache-Control` detach 走 `/*` 嗰條，再設自己嗰條 → response 只會得一條 `Cache-Control`。
- `/lib/idx/*` 係 immutable（build hash 目錄）；**動態指標唔可以放喺 immutable 目錄** →
  `/lib/idx-meta.json` 放喺外面，`max-age=0, s-maxage=0, must-revalidate`；前端讀佢要 cache-bust ＋ `no-store`，
  `loadChunk` 見 404 會清 meta cache 再 retry。`/lib/spin-index.json` 同樣 `s-maxage=0`（每次 build 塊數會變）。
- `public/_headers` 唔會套用到 Pages Functions 回應；Function 自己喺 `Response` 加 `cache-control`。

### 3.4c 廣告追蹤／播放器兩邊對齊（2026-12-20）

- **廣告追蹤全站統一**：`Base.astro` module script 呼叫 `watchAds()` 同 `track('pageview')`；
  `AdSlot.astro` 唔再自己 import（Function 長尾頁 replace `<main>` 之後都照追蹤）。
  4 個版位：`homeTop`、`watchSide`、`watchSide2`、`watchBelow`；static 同 `functions/watch/[slug].ts` 兩邊都要同步
  （現時 watchSide2／watchBelow 係自家 `/advertise` 招租卡，有客就換 link，記得 `utm_campaign`）。
  watchBelow 喺 static 同 Function 都放喺**選集下面**。
- **Player 兩邊對齊**：static `Player.astro` 同 `functions/watch/[slug].ts` 都有 `#rateBtn`（播放速度，localStorage `juhui_rate`）、
  `data-maxep`、記住上次線路（`juhui_lastline`）、自動下一集（`ended` 後 10 秒倒數 `.autonext`，可取消）。
  `defaultPlaybackRate` 都要設（hls.attachMedia／load 會用預設速度）。
- **`/track` 同 Beacon 解耦**：`Base.astro` 出 `<meta name="jf-track" content="1">`；`src/lib/track.ts` 用 `jf-track` 做開關、
  用 `fetch + keepalive` 送出。`PUBLIC_CF_BEACON` 只影響 Cloudflare Web Analytics（PV／裝置）同 beacon script，唔再卡死 Analytics Engine。
- **老虎機 `/spin`**：純 client，候選由 postbuild 產生 `dist/lib/spin-<kind>-<n>.json`（見上）；額度 localStorage `juhui_spin`、
  收藏冊 `juhui_spin_saved`；每日 3 次、連續 7 日翌日 +1（上限 5）、pity 20 抽內必出評分 ≥8、同日種子可重現。
  event：`spin_open / spin_result / spin_play / spin_store / auto_next`（已入 `functions/track.ts` 白名單）。

### 3.6 Function 檔案路徑 = URL 路徑

- `functions/m3u8.ts` → `/m3u8`
- `functions/api/play.ts` → `/api/play`
- `functions/img/[[path]].ts` → `/img` **同** `/img/任何路徑`

⚠️ `functions/img.ts` 只會中 `/img`，`/img/tmdb/w342/x.jpg` 會 404。
所以圖片代理一定要用資料夾 + `[[path]]` 捕獲全部。改名／搬檔時記住呢點。

### 3.7 `throw new Response()` 喺 Pages Functions 唔會自動變回應

`_auth.ts` 嘅 `requireAdmin` 失敗係 `throw new Response('no token', { status: 401 })`。
Pages Functions **唔會**幫你轉（只有 Remix / React Router 會），結果係 500 `Error: [object Response]`。
所有 admin handler 一定要包 `withAuth<Env>(async (ctx) => { ... })`。

### 3.5 `getStaticPaths` 同 `PAGE_SIZE`

`pages/[kind]/[...page].astro` 內 `PAGE_SIZE` 出現兩次（頂層常數 + `getStaticPaths` 內），
兩者必須一致，否則會出現「第 2 頁 404」或者「空頁」。
（之前試過讀 `import.meta.env` 搞到唔一致，已經改死 24。）

---

- **簡繁切換**：`Base.astro` 嘅 `#langBtn`（header 工具膠囊，繁時顯示「繁」）。
  邏輯全在 `src/lib/zh.ts`（OpenCC + `fixMian()` 修正「面→麵」陷阱）。
  片名有官方繁體譯名就用 `data-tw` 屬性（PosterCard / hero / watch h1 已加），
  新嘅 client-render 片名想用官方譯名就照樣加 `data-tw={nameTw}`。
  偏好存 `localStorage.juhui_lang`。

## 4. 前端慣例

- **CSS**：全部喺 `global.css`，用 CSS 變數 `--acc / --soft / --ring / --line`。
  換主色只改 `:root`；四套主題係 `html[data-theme="..."]`（gold / violet / obsidian / emerald），
  由 `Base.astro` 嘅 `#themeBtn` 切換並寫入 `localStorage.juhui_theme`。
- **Chip（分組按鈕）**：`Base.astro` 有全域 handler，任何 `[data-chip]` 點擊會同組去 `.on`。
  但篩選功能用 `data-facet` + `data-value`（`filters.ts` 自己處理），**唔好兩套混用**。
- **卡片資料屬性**：`PosterCard.astro` 已輸出
  `data-genres / data-region / data-year / data-rating / data-views`。
  新嘅篩選／排序一律讀呢啲，唔好再去 parse 內文。
- **圖片 fallback**：`onerror="this.style.display='none'"` 或 `visibility='hidden'`，保持版面。
- **搜尋**：`search.astro` 有 `MAP`（簡繁逐字對照）＋ `ALIAS`（口語 → 片庫用詞，例如「韓劇」→「韩国」）。
  加新別名就加落 `ALIAS`；`terms()` 會同時試原字同別名。
- 可存取性：互動元素一定有 `aria-label` / `aria-current` / `aria-pressed`，改版唔好拆。

---

## 5. 後端（Pages Functions）

| 檔案 | 路由 | 作用 |
|---|---|---|
| `functions/m3u8.ts` | `GET /m3u8?u=` | m3u8/TS 代理，改寫相對路徑、CORS、邊緣快取、擋私有 IP |
| `functions/img/[[path]].ts` | `GET /img/*` | TMDB / `?u=` / R2 圖片代理，可選 WebP/AVIF |
| `functions/track.ts` | `POST /track` | Analytics Engine 事件（白名單；**同 Beacon 解耦**，`Base.astro` 出 `meta[name="jf-track"]` 就送，冇 Beacon token 都記 pageview／play／spin_*） |
| `functions/api/play.ts` | `POST /api/play` | 播放量寫 D1（IP+片+小時 去重） |
| `functions/api/rank.ts` | `GET /api/rank?h=24` | 按日彙總讀播放榜 |
| `functions/api/ad.ts` | `POST /api/ad` | 廣告曝光／點擊寫 D1 `ad_daily`（白名單 4 版位；imp 去重） |
| `functions/api/adstats.ts` | `GET /api/adstats?d=30` | 廣告匯總＋CTR（公開，邊緣 5 分鐘） |
| `functions/api/demo.ts` | `GET /api/demo?kind=&limit=&q=` | B2B 免 key 試用：讀 facet chunk 回 5 行真資料＋schema |
| `functions/api/lead.ts` | `POST /api/lead` | B2B／版位查詢寫 D1 `leads`（蜜罐、ip_hash 每人每日 5 條） |
| `functions/api/admin/*` | `/api/admin/…` | `_auth`（Access JWT + `withAuth`）、`_validate`、`overrides`、`import`、`titles`、`deploy`、`audit` |

注意：

- `_auth.ts`：`ACCESS_TEAM` / `ACCESS_AUD` 冇設定就直接放行（本機用），
  **production 一定要設**，否則後台無鎖。只驗 `aud` 唔夠，必須驗埋 `issuer` 同 email 白名單。
- `requireAdmin` 失敗係 `throw new Response(...)`，**一定要用 `withAuth` 包 handler**（見 3.7）。
- `overrides.ts`：冇 `GH_*` 就係本機模式（只存記憶體，重啟即失，回傳 `local: true`），
  有 `GH_*` 就 commit 去 GitHub，commit 會觸發 deploy。
- D1 表未建好時全部 API 都係「靜靜失敗」設計（`catch {}`），唔會 500 整死頁面。
- 匯入：`_validate.ts` 只收 `https?://...m3u8|mp4`，一次最多 500 筆，每 20 條 batch。
- `deploy.ts`：Deploy Hook，60 秒去抖（靠 `audit` 表上一筆 `deploy`）。

---

## 6. 資料庫 / 部署

```bash
npm run db:create            # 建 D1，回傳 database_id → 填 wrangler.toml
npm run db:migrate:local     # 本機試
npm run db:migrate:remote    # 正式
npm run db:list              # 睇邊啲未套用
npm run db:backup            # 出 backup.sql（改 schema 前必做）
```

- D1 **冇 down migration**：加表／加欄位安全；改型別要「開新表 → 複製 → 改名」；刪欄位隔一版。
- `.github/workflows/`：`deploy`（push → build → pages deploy）、`sync`（每 6 小時採集 → commit）、
  `probe`（死鏈）、`e2e`、`migrate`（migrations 改動 → production environment 人手批）。
- Build 時 `npm run pull` 會由 D1 拉 `titles` 寫 `db.json`；缺 secrets 就跳過，唔會阻 build。

### 環境變數（全部 optional，見 `.dev.vars.example` / `.env.example`）

`PUBLIC_SITE`、`PUBLIC_CF_BEACON`、`PUBLIC_MEILI_HOST/KEY`、`PUBLIC_CF_IMAGES_HASH`、
`CLOUDFLARE_ACCOUNT_ID/API_TOKEN`、`D1_ID`、`R2_*`、`MEILI_*`、
`ACCESS_TEAM/AUD`、`ALLOW_EMAILS`、`GH_OWNER/REPO/BRANCH/TOKEN`、`DEPLOY_HOOK`、`TMDB_BASE`、`ALLOW_HOSTS`。

---

## 7. 點樣加嘢（配方）

**加一部片（最快）**
1. 開 `/sources`，貼 macCMS `?ac=detail` 接口 → 匯出 `library.json`
2. 放去 `src/data/generated/library.json`
3. `npm run build`，確認 `/watch/<slug>` 出現

**加一部片（永久，走 D1）**
`/admin` → 貼 JSON → 匯入 → 自動觸發 Deploy Hook（有設定嘅話）。
或者直接寫 `src/data/catalog.ts` 嘅 `seedCatalog`（記得 `slug`、`poster`、`lines` 或留空用示範流）。

**加一個分類**
`src/data/catalog.ts` 嘅 `KINDS` 加 key → 其他嘢（路由、導航 `navs`、搜尋 chip、後台）會自動跟。
記得 `KIND_KEYS` 係 `Object.keys(KINDS)`，唔使另外改。

**加一種篩選維度**
1. `PosterCard.astro` 加 `data-xxx`
2. `[kind]/[...page].astro` 加一組 `data-facet="xxx"` 按鈕
3. `src/lib/filters.ts` 嘅 `cardHit` 加分支
4. `tests/runtime.spec.ts` 加一個測試

**換品牌／主色**
`layouts/Base.astro`（logo SVG、`<b>剧汇</b>`、footer、JSON-LD `jsonld.ts`）+ `:root` 嘅 `--acc/--soft/--ring`。

**加 API**
`functions/api/<name>.ts` 寫 `onRequestGet/Post`，然後 `public/_routes.json` 加路徑
（`/api/*` 已經包晒，通常唔使改）。本機測試要用 `wrangler pages dev dist`（`astro dev` 唔會跑 Functions）。

**加一個 /img 之外嘅「任意路徑」Function**
用資料夾 + `[[path]].ts`（例如 `functions/stream/[[path]].ts`），
唔好寫 `functions/stream.ts`，後者只會中確切嘅 `/stream`。

---

## 8. 已知「正常」現象（唔係 bug）

- dev console 有 `/api/play`、`/api/rank`、`/api/admin/*`、`/m3u8` 404 → 因為 `astro dev` 冇 Pages Functions，屬正常。
- `/watch/*` 顯示「示範流」提示 → 片庫冇真實 `lines`，屬正常。
- `m3u8 存活率` 測試 skipped → 未有 `src/data/generated/library.json`，屬正常。
- `/rank`、`/admin` 首次載入會有一兩個 404 → 同上（fetch API）。

## 9. 唔好做嘅事

- ❌ 改 `src/data/generated/*.json` 手動當 source of truth（會被 sync 覆蓋）→ 改 seed 或 D1。
- ❌ 喺 `define:vars` script 寫 TS 語法。
- ❌ 用 `querySelectorAll('.card')` 當「海報卡」。
- ❌ 喺 client script 硬寫 `/img/ext?u=`（用 `clientPoster`）。
- ❌ 喺 `_routes.json` include `/*`，或者寫重疊規則（`/api/*` + `/api/admin/*`）。
- ❌ 將 `dist/`、`node_modules/`、`generated/*.json` commit 入 git。
- ❌ 未跑 `db:backup` 就改 migration。
- ❌ `requireAdmin` 拎走，或者只驗 `cf-access-jwt-assertion` 存在就算。
- ❌ 寫 admin handler 而唔包 `withAuth`（401/403 會變 500）。

---

## 10. 版權投訴（DMCA）應變

收版權投訴／Google 下架通知時：**照 `docs/legal-log.md` 頂部嘅 SOP 做**，
每單記錄入去嗰度。要點：

- Google WNC 層移除（搜尋結果下架）→ 站內照常上線，**只記錄＋觀察**
- Cloudflare hosting 層 DMCA（email 限時回應）→ `/admin` overrides hidden 該 slug → build/deploy → 回信確認
- 千祈唔好自動撳「File An Appeal 反通知」（公開個人資料＋法律責任），冇用戶拍板唔好郁
- 門檻指標：30 日 >10 單或同一出品方 ≥3 單 → 搵老細傾策略性收埋嗰批內容
