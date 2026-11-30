# 剧汇 JUHUI

一個可以自己改名、自己換片嘅影視站：Astro 靜態前台 + Cloudflare Pages Functions + D1。
版式照 iLuju 風格重建（黑金主視覺、液態玻璃導航、全屏輪播、海報軌、Top 10、專題片單、手機底部 Dock），
但品牌、片庫、配色全部係你自己嘅。

## 快速開始

```bash
npm install
npm run dev          # http://localhost:4321
```

```bash
npm run build        # 出 dist/
npm run preview      # 預覽 build 結果
npx playwright test  # E2E（第一次要 npx playwright install chromium）
```

需求：Node >= 22.18。**唔使設定任何環境變數都跑得**，外部服務全部 optional。

## 已經做好嘅功能

- 首頁：焦點輪播、地區分頁海報軌、Top 10 榜、短劇／電影／動漫／綜藝軌、專題片單、題材 chips
- 分類頁 `/tv /movie /short /anime /variety`：**即時篩選（類型／地區／年份）+ 排序**，純前端、保留 SEO
- 播放頁 `/watch/[slug]`：hls.js、多線路切換、代理／直連、線路健康記憶、選集分段、觀看進度
- 搜尋 `/search`：簡繁互通、口語別名（「韓劇」→ 韩国）、可選 Meilisearch
- 追劇 `/me`：localStorage，免登入
- 熱播榜 `/rank`：靜態評分榜，有 D1 就換成真實播放量
- 片源工具 `/sources`：貼任何 macCMS `?ac=detail` 接口 → 預覽 → 匯出 `library.json`
- 後台 `/admin`：上下架、置頂、批量匯入、審計紀錄、Deploy Hook
- 四套主題（香檳黑金／紫羅蘭／曜石／翡翠）、RSS、sitemap、JSON-LD、404 頁

## 換成你自己嘅

| 想改 | 改邊度 |
|---|---|
| 品牌名 / Logo | `src/layouts/Base.astro`、`src/lib/jsonld.ts`、`src/pages/feed.xml.ts` |
| 主色 | `src/styles/global.css` 嘅 `:root` `--acc / --soft / --ring` |
| 網域 | `astro.config.mjs` 嘅 `SITE`、`wrangler.toml` `PUBLIC_SITE`、`public/robots.txt` |
| 片庫 | `src/data/catalog.ts`（手寫）或 `/sources` 匯出 `library.json` 或 D1（`/admin` 匯入） |
| 採集源 | `scripts/sources.mjs` |
| 專題 | `src/data/topics.ts` |

## 部署（Cloudflare Pages）

```bash
npm run db:create                        # 建 D1，database_id 填入 wrangler.toml
npm run db:migrate:remote                # 套用 migrations
npx wrangler pages deploy dist --project-name=juhui
```

`wrangler.toml` 內 `pages_build_output_dir = "dist"`；`public/_routes.json` 只將
`/m3u8`、`/img*`、`/track`、`/api/*` 交畀 Functions，其餘走靜態（快又省額度）。

## 文件

- **[AGENTS.md](./AGENTS.md)** — 交接筆記：架構、資料流、必踩坑、配方、禁忌（AI agent 睇呢份）；
  開頭有「⭐ 接手狀態」：最近做咗咩、實測結果、下一步優先次序
- **[TUTORIAL.md](./TUTORIAL.md)** — 逐步教學：由零開始改嘢，寫畀 Grok / Codex 之類嘅 AI 用
- **`npm run bundle`** — 打包全部原始碼做一個 `../juhui-codebundle.md`
  （84 個檔案全文），可以直接貼／上載俾任何另一個模型當 context 用
