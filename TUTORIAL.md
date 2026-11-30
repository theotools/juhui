# TUTORIAL.md — 由零開始操作「劇匯 JUHUI」

> 寫畀 **Grok / Codex / Claude 之類嘅 AI agent** 睇嘅逐步教學。
> 目標：你唔需要問人，都可以安全咁改呢個站、跑得起身、唔整爛。
>
> 先讀 [AGENTS.md](./AGENTS.md)（現況＋禁忌），再跟住呢份做。

---

## 第 0 步：確認環境

```powershell
cd C:\Users\chuny\Documents\默认项目\juhui
node -v          # 要 >= v22.18
npm -v
```

如果 `npm install` 未跑過：

```powershell
npm install
npx playwright install chromium   # 只跑 e2e 嘅話需要
```

**唔使**建 `.env`。全部外部服務都係 optional（見第 6 步）。

---

## 第 1 步：跑起個站

```powershell
npm run dev
```

- 見到 `Local http://localhost:4321/` 就 OK。
- 這一步用 **Vite dev server**：`src/**` 改完即時 HMR，但 **`functions/**` 唔會生效**（見第 5 步）。
- 想背景跑（PowerShell）：

```powershell
Start-Process -FilePath "cmd.exe" -ArgumentList "/c","npm run dev > dev.log 2>&1" -WindowStyle Hidden
```

收工：`Get-Process node | Stop-Process -Force`

### 用瀏覽器工具驗證（唔好靠「睇圖」）

```js
const t = await tools.browser.tabs.open({ url: "http://localhost:4321/tv" });
await tools.browser.wait({ tabID: t.id, delayMs: 1200 });
const errors = await tools.browser.console({ tabID: t.id, level: "error" });
const info = await tools.browser.evaluate({
  tabID: t.id,
  script: `return {
    h1: document.querySelector('h1')?.textContent,
    cards: document.querySelectorAll('.grid > .card').length,
    visible: [...document.querySelectorAll('.grid > .card')].filter(c => c.style.display !== 'none').length
  }`,
});
return { errors: errors.messages, info: info.value };
```

> **截圖係 optional，唔係必須。** 圖片輸入有數量上限（每次請求最多 4 張），
> 累積幾張就會 `image_input_limit_exceeded`，成個 session 卡死。
> 優先用 `evaluate` 讀 DOM、`console` 讀錯誤、`network.list` 讀請求 —— 快、準、無限額。

---

## 第 2 步：改嘢之前，先識「三個地方」

| 你想改 | 去邊 |
|---|---|
| 畫面、頁面、組件 | `src/pages/**`、`src/components/**`、`src/layouts/**` |
| 樣式、顏色 | `src/styles/global.css`（一個檔搞掂） |
| 片庫、分類、專題 | `src/data/**` |

### 2.1 資料係三層合併（唔好搞錯）

```
src/data/catalog.ts          手寫種子（seedCatalog）
src/data/generated/library.json   採集結果（npm run sync）
src/data/generated/db.json       D1 拉落嚟（npm run pull）
        ↓ library.ts 合併（後者蓋前者）
    catalog[]  ← 所有頁面都係用呢個
```

- 想「加一部片」而唔想跑採集 → 寫落 `catalog.ts`。
- `generated/*.json` 係機器產生嘅，**手改會被覆蓋**。
- 合併後嘅 `catalog` 已經處理好 `hidden` / `pinned` / 改名（`overrides.json`）。

### 2.2 型別係唯一真相

```ts
// src/data/catalog.ts
export interface Title {
  slug: string;            // URL 用，唯一
  kind: Kind;              // 'tv' | 'movie' | 'short' | 'anime' | 'variety'
  name: string;            // 簡體主標題
  nameTw?: string;         // 繁體（搜尋會一齊 match）
  year: number;
  rating?: number;         // 0–10
  status: string;          // 「更新至18集」「已完結」
  episodes: number;
  genres: string[];
  region: string;          // 「华语」「韩国」「欧美」「日本」
  poster: string;          // https://... 或 TMDB 檔名
  synopsis: string;
  lines?: Line[];          // 冇就自動用 DEMO_STREAMS
}
```

加欄位 → 先改呢個 interface，TypeScript 就會指你改邊度。`npm run check` 可以一次過睇型別錯。

---

## 第 3 步：五個最常見任務（照抄）

### 任務 A：加一部片

**A1（最快，試機用）** — 直接改 `src/data/catalog.ts` 嘅 `seedCatalog` 陣列：

```ts
{ slug: 'wode-xin-pian', kind: 'tv', name: '我的新片', nameTw: '我的新片', year: 2026,
  rating: 8.0, status: '更新至12集', episodes: 12, genres: ['悬疑', '犯罪'], region: '华语',
  poster: 'https://example.com/poster.jpg',
  synopsis: '一句話簡介。' },
```

改完 `npm run build`，開 `/watch/wode-xin-pian` 睇下出唔出。

**A2（真實片源）** — 開 `/sources`，貼 macCMS `?ac=detail` 接口，匯出 `library.json`，
放去 `src/data/generated/library.json`，再 build。

> 想試 `/sources` 但手頭冇接口？起一個假嘅：
> ```powershell
> npm run mock:api        # 18 部假片，http://127.0.0.1:8099/api.php/provide/vod/
> ```
> 然後喺 `/sources` 貼上面個網址 → 頁數 3 → 開始抓取。
> 正常會見到「已抓 3 / 3 頁 · 累計 18 部」，五種分類齊、海報全部載入成功。

**A3（走 D1，後台可管）** — `/admin` 貼 JSON：

```json
[{ "name": "我的新片", "kind": "tv", "year": 2026,
   "lines": [{ "name": "線路 A", "episodes": [{ "n": 1, "url": "https://x/1.m3u8" }] }] }]
```

### 任務 B：加一個分類（例如「紀錄片」）

1. `src/data/catalog.ts` 嘅 `KINDS` 加：
   ```ts
   doc: { label: '纪录片', labelTw: '紀錄片', regions: ['全部', '华语', '欧美'] },
   ```
2. `Kind` 型別加 `'doc'`。
3. `src/layouts/Base.astro` 嘅 `navs` 加 `['/doc', '纪录片']`（想入導航先加）。
4. `npm run build` → `/doc` 自動出現（`[kind]` 路由係由 `KIND_KEYS` 生成）。
5. `tests/runtime.spec.ts` 冇硬編碼分類，唔使改。

### 任務 C：加一個篩選維度（例如「語言」）

1. `PosterCard.astro` 加 `data-lang={...}`
2. `[kind]/[...page].astro` 加一組：
   ```astro
   <div class="frow" data-filter-row>
     <span class="lab">語言</span>
     {['全部','国语','粤语','韩语'].map((o,i) => (
       <button class={i ? '' : 'on'} data-facet="lang" data-value={o}>{o}</button>
     ))}
   </div>
   ```
3. `src/lib/filters.ts` 嘅 `cardHit` 加：
   ```ts
   } else if (facet === 'lang') {
     if (!norm(card.dataset.lang).includes(norm(value))) return false;
   }
   ```
4. `tests/runtime.spec.ts` 抄「分類頁篩選 / 排序即時生效」嗰個 test 改一改。

### 任務 D：換品牌名／主色

```powershell
Select-String -Path src\**\*.astro,src\**\*.ts -Pattern "剧汇|JUHUI"
```

會搵到：`Base.astro`（header/footer/title）、`jsonld.ts`（`name`）、`feed.xml.ts`（RSS 標題）、
`astro.config.mjs`（`SITE`）、`public/robots.txt`、各頁 `title`。

主色：`src/styles/global.css` 最上面

```css
:root { --acc: #f5c518; --soft: rgba(245,197,24,.13); --ring: rgba(245,197,24,.34); }
```

> `--soft` / `--ring` 係 `--acc` 嘅半透明版，換色要一齊換（否則 chip / 光暈會怪色）。

### 任務 E：加一個 API

```ts
// functions/api/stats.ts
interface Env { DB?: D1Database }
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  if (!env.DB) return Response.json({ ok: false, reason: 'no-db' });
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM titles').first();
  return Response.json({ ok: true, n: r?.n ?? 0 });
};
```

然後 `public/_routes.json` 嘅 `include` 要有 `/api/*`（已經有）。
測試要用 `wrangler pages dev dist`（`astro dev` 唔跑 Functions）。

---

## 第 4 步：每次改完，點驗

**最低門檻（一定要做）**

```powershell
npm run check     # 要見到 "0 errors, 0 warnings"
npx playwright test
```

期望：

```
掃描 44 頁，斷鏈 0
1 skipped（m3u8 存活率，未採集時正常）
12 passed
```

**唔使網絡都跑得嘅 smoke test**（驗採集 + build 整條鏈）

```powershell
npm run test:smoke
```

它會：起一個假 macCMS 接口 → 跑真 `scripts/sync.mjs` → 檢查 `library.json` →
塞假片落 `generated/` → 跑真 `npm run build` → 檢查 watch 頁／選集／JSON-LD／sitemap／分頁（canonical、prev、next）→
自動還原所有檔案。CI（`.github/workflows/e2e.yml`）已經包含呢步。

**逐頁快速驗（唔用截圖）**

```js
const urls = ["/", "/tv", "/movie", "/short", "/anime", "/variety", "/rank", "/me",
              "/admin", "/sources", "/topic", "/watch/nimen", "/search?q=韩剧", "/nope"];
const out = [];
for (const u of urls) {
  const t = await tools.browser.tabs.open({ url: "http://localhost:4321" + u, focus: false });
  await tools.browser.wait({ tabID: t.id, delayMs: 1000 });
  const errs = await tools.browser.console({ tabID: t.id, level: "error" });
  const info = await tools.browser.evaluate({ tabID: t.id,
    script: `return { h1: (document.querySelector('h1')||{}).textContent || '', cards: document.querySelectorAll('.grid > .card, .rail .card').length }` });
  out.push({ u, errors: errs.messages.length, info: info.value });
  await tools.browser.tabs.close({ tabID: t.id });
}
return out;
```

**判斷標準**

| 現象 | 意思 |
|---|---|
| `h1` 有內容、`cards > 0` | 正常 |
| errors 只有 1–2 個、URL 係 `/api/*` 或 `/m3u8` | dev 冇 Functions，**正常** |
| errors 有 `/img/ext` 或 `/img/tmdb` | 你喺 client script 硬寫咗代理路徑 → 用 `clientPoster()` |
| `SyntaxError: Unexpected identifier 'as'` | 你喺 `define:vars` script 寫咗 TS |
| 卡片數係「雙數」而且多過預期 | 你數咗 `.watchbtn.card` → 用 `.grid > .card` |

---

## 第 5 步：本機測 Functions（D1 / 代理 / 後台）

```powershell
npm run db:migrate:local          # 建表（.wrangler/state）
npm run build
npx wrangler pages dev dist --port 8788
```

`wrangler.toml` 已經有 D1 / R2 / Analytics 綁定，所以**唔使**再喺命令加 `--d1`。

打開 `http://127.0.0.1:8788`，逐樣驗：

```powershell
# 圖片代理（要 200 + image/webp）
curl.exe -sI "http://127.0.0.1:8788/img/tmdb/w185/nKhiK99WZohc3fJsTXJLf4SrSEY.jpg"

# m3u8 代理（要 200 + application/vnd.apple.mpegurl）
curl.exe -s "http://127.0.0.1:8788/m3u8?u=https%3A%2F%2Ftest-streams.mux.dev%2Fx36xhzz%2Fx36xhzz.m3u8" | Select-Object -First 3

# 播放量（先 POST 再 GET，D1 應該有 1 次）
curl.exe -s -X POST "http://127.0.0.1:8788/api/play" -H "content-type: application/json" -d "{\"slug\":\"nimen\",\"ep\":1}"
curl.exe -s "http://127.0.0.1:8788/api/rank?h=24"

# 後台 API（冇設 ACCESS_TEAM/AUD → dev@local 直接放行，回 200）
curl.exe -s "http://127.0.0.1:8788/api/admin/audit"
```

- 冇設 `ACCESS_TEAM/AUD`：`/api/admin/*` 用 `dev@local` 放行。
- 有設但冇 token：回 **401**（唔係 500，因為 handler 包咗 `withAuth`）。
- `/admin` 頁面匯入 → `GET /api/admin/titles` 見到資料；`/api/admin/audit` 見到紀錄。
- `/admin` 上下架（overrides）：冇 `GH_*` 就係本機模式，回 `{"ok":true,"local":true}`。

---

## 第 6 步：接外部服務（全部 optional，逐個加）

| 想開 | 要設定 | 效果 |
|---|---|---|
| 播放量榜 | `wrangler.toml` 嘅 D1 `database_id` + 3 個 migrations | `/rank` 由靜態變真實 |
| 圖片代理／WebP | R2 bucket + `PUBLIC_R2_BASE` | `/img?k=` 生效 |
| 圖片托管 | `CF_IMAGES_*` + `npm run images` | 海報變 `cfimg:` |
| 全文搜尋 | `PUBLIC_MEILI_HOST/KEY` + `npm run index:search` | `/search` 變 Meili |
| 事件分析 | `PUBLIC_CF_BEACON` + Analytics Engine | `/track` 有數 |
| 後台鎖 | `ACCESS_TEAM` / `ACCESS_AUD` / `ALLOW_EMAILS` | `/admin` 要 Access 登入 |
| 自動重建 | `DEPLOY_HOOK` | 匯入後自動 deploy |

**次序建議**：D1 → Access → Deploy Hook → 其餘。

---

## 第 7 步：Deploy

```powershell
npm run db:create            # 抄 database_id 入 wrangler.toml
npm run db:migrate:remote
npm run build
npx wrangler pages deploy dist --project-name=juhui
```

CI 已經有 `.github/workflows/deploy.yml`：push 去 `main` 就 build + deploy。
要 secret：`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`、`D1_ID`；
要 var：`SITE_URL`、`PUBLIC_*`（見 workflow）。

---

## 第 8 步：Debug 對照表

| 症狀 | 原因 | 解法 |
|---|---|---|
| build 失敗 `getStaticPaths` | 動態路由 props 同 params 唔對 | 睇 `[kind]/[...page].astro`，`PAGE_SIZE` 要一致 |
| 新頁 404 | 未 build / 檔名錯 | `npm run build`，睇 `dist/` 有冇 |
| 圖片全爆 404（dev） | 硬寫 `/img/...` | 用 `clientPoster()` / `posterUrl()` |
| 圖片全爆 404（prod） | `_routes.json` 冇 `/img*` | 加返 `include` |
| 播放器黑畫面 | HLS 未掛／CORS | 睇 console、network；確認 `hls.js` 有載入 |
| 播放器一直「連線中…」 | m3u8 死鏈 | 換線路；`npm run probe` 清死鏈 |
| 後台 401 | Access token 冇／過期 | 重新登入；本機設空 team/aud |
| 後台 500 `[object Response]` | handler 冇包 `withAuth` | 見 AGENTS.md 3.7 |
| 後台改動唔見 | 只寫 D1，未 rebuild | 撳「儲存並重建」或等 Deploy Hook |
| 搜尋搵唔到 | 片名唔含關鍵字 | 加 `ALIAS`（`search.astro`） |
| 測試紅 `Failed to load resource` | dev 冇 API | 正常；測試已 filter 咗 |
| `image_input_limit_exceeded` | 你貼太多截圖 | 用 `evaluate` 讀 DOM，唔好再貼圖 |

---

## 第 9 步：改嘢嘅標準流程（AI 照做）

1. **讀**：`AGENTS.md` → 相關 `src/**` 檔 → 相關 `tests/**`
2. **計劃**：一句講清楚改邊個檔、影響邊啲頁
3. **改**：小步改，保留原有註解風格（繁體口語）
4. **建**：`npm run build`（唔可以跳）
5. **測**：`npx playwright test`；新功能就加 test
6. **驗**：用上面「逐頁快速驗」掃一次，確認 h1 / cards / errors
7. **報**：講清楚改咗咩、點驗、仲有咩未做

### 提交前 checklist

- [ ] `npm run check` → 0 errors, 0 warnings
- [ ] `npm run build` 成功
- [ ] `npm run test:smoke` 全綠
- [ ] `npx playwright test` 全綠（1 skipped 係正常）
- [ ] 冇新增 console error（除咗已知嘅 dev API 404）
- [ ] 冇改 `src/data/generated/*.json` 當 source of truth
- [ ] 新 API 已加入 `public/_routes.json`
- [ ] 新頁面有 `title` + canonical（`Base.astro` 自動）
- [ ] 中文文案用繁體口語，冇變簡體書面語

---

## 附錄：一次性常用指令

```powershell
# 睇邊個檔用咗某個字
Select-String -Path src\**\*.astro,src\**\*.ts -Pattern "關鍵字"

# 睇 build 出咗幾多頁
Get-ChildItem -Recurse dist -Filter index.html | Measure-Object

# 停 dev server
Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force

# 清 build cache
Remove-Item -Recurse -Force dist,.astro,node_modules\.vite -ErrorAction SilentlyContinue

# 型別檢查（比 build 更嚴）
npm run check
```

---

## 附錄：呢個站「已完成」嘅定義

- 13 個路由全部 200（`/` `/tv` `/movie` `/short` `/anime` `/variety` `/rank` `/search` `/me` `/topic` `/topic/[slug]` `/watch/[slug]` `/sources` `/admin` `/404`）
- 分類頁篩選／排序即時生效，且有 e2e 覆蓋
- 播放器可播示範流，多線路切換、選集、進度記憶
- 搜尋支援簡繁＋口語別名
- 後台可上下架／置頂／批量匯入（D1）
- `npm run check` 0 error 0 warning、`npm run build`、`npm run test:smoke`、`npx playwright test` 全綠
