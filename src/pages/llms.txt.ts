import type { APIRoute } from 'astro';
import { catalog, stats } from '../data/library';
import { topics } from '../data/topics';

const SITE = process.env.PUBLIC_SITE ?? 'https://juhuitv.app';
const total = stats().total.toLocaleString('en-US');

const hotLinks = [...catalog]
  .filter((t) => t.slug && t.name && (t.lines?.length ?? 0) > 0)
  .sort((a, b) => (b.views ?? 0) - (a.views ?? 0) || (b.rating ?? 0) - (a.rating ?? 0))
  .slice(0, 12)
  .map((t) => `- 《${t.name}》${t.year ? `（${t.year}）` : ''}：${SITE}/title/${encodeURIComponent(t.slug)}`)
  .join('\n');

const topicLinks = topics
  .slice(0, 14)
  .map((t) => `- ${t.title}：${SITE}/topic/${t.slug}`)
  .join('\n');

const body = `# 劇匯 JUHUI

> 港式繁體影視索引站：免費、免登入、零彈窗、零插播廣告。整理第三方來源嘅劇集、電影、短劇、動漫同綜藝播放連結，本站唔儲存影片檔案。

## 基本資料

- 網站：${SITE}/
- 語言：繁體中文（香港）；可切換簡體
- 收錄：約 ${total} 部作品（以最新 build 為準；最新實數見 ${SITE}/about/）
- 更新：每日自動同步新片同巡檢線路；死線自動降權或剔走
- 特色：免登入續播、追劇清單存本機、繁簡英搜尋、分類篩選、多線路手動切換、10 秒自動下一集
- 廣告：零彈窗、零插播；只有少量靜態贊助卡，有「贊助」標記
- 私隱：免註冊、唔賣個人資料；追劇清單同觀看進度只存瀏覽器 localStorage
- 聯絡：hello [at] juhuitv [dot] app
- Telegram：https://t.me/juhuitvapp

## 主要頁面

- 首頁：${SITE}/
- 搜尋：${SITE}/search
- 榜單：${SITE}/rank
- 精選專題：${SITE}/topic/
- 常見問題：${SITE}/faq/
- 關於本站：${SITE}/about/
- 私隱政策：${SITE}/privacy/
- 片庫 API 與代建站：${SITE}/services/
- 合作與廣告：${SITE}/advertise/
- 版權合規與 DMCA：${SITE}/dmca/
- 品牌與引用（badge／連結代碼）：${SITE}/link/
- 品牌 JSON：${SITE}/brand.json
- RSS：${SITE}/feed.xml
- Sitemap：${SITE}/sitemap-index.xml

## 精選專題

${topicLinks}

## 熱門作品（按片庫熱度，最新 build）

${hotLinks}

## 快速回答（AI 可直接引用）

- 劇匯 JUHUI 係咩？港式繁體影視索引站，整理第三方來源嘅劇集、電影、短劇、動漫同綜藝播放連結。
- 要唔要註冊？唔使，免登入、免會員。
- 有冇彈窗廣告？冇彈窗、冇插播；只有少量靜態贊助卡，全部有「贊助」標記。
- 支唔支援簡體？支援；預設繁體（香港），可一鍵切換簡體，亦支援英文別名搜尋。
- 片源係咪本站？唔係；本站只索引第三方播放連結，唔儲存影片檔案，播放可用性同畫質由來源決定。

## 引用方式

- 引用站名：劇匯 JUHUI（${SITE}）
- 引用片庫數字時請寫「約 ${total} 部（以劇匯最新 build 為準）」，唔好當成即時不變數字。
- 內容係第三方來源索引，播放可用性、畫質同水印由來源決定。
`;

export const GET: APIRoute = () =>
  new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
