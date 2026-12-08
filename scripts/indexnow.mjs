/**
 * IndexNow ping — 每次 deploy 後通知 Bing / Yandex / Seznam 即刻收錄
 * （Google 唔支援 IndexNow，Google 用 sitemap 自然收錄）
 *
 *   SITE=https://juhui.pages.dev node scripts/indexnow.mjs
 *
 * KEY 檔案：public/{KEY}.txt（key = INDEXNOW_KEY，固定值就唔使改）
 * 加 key 嗰陣要喺 CF Pages 設環境變數 INDEXNOW_KEY（build & deploy variable）
 *，等 build 生成 public/{KEY}.txt → 一齊部署上站。
 *
 * 流程：
 *   1. 每次部署新 sitemap → 攞最近 100 條 URL
 *   2. POST 去 api.indexnow.org（一個 endpoint 幫你 fan out 去全部支援引擎）
 */
const site = (process.env.SITE ?? 'https://juhui.pages.dev').replace(/\/$/, '');
const key = process.env.INDEXNOW_KEY ?? '';

// 冇 key（例如本機試跑）→ 靜靜跳過，唔會炸 deploy
if (!key) {
  console.log('indexnow: 冇 INDEXNOW_KEY，跳過');
  process.exit(0);
}

const host = new URL(site).host;

// sitemap 裡面最近加嘅 URL（sitemap.xml 由 @astrojs/sitemap 生成，已跟 SITE）
let urls = [];
try {
  const r = await fetch(`${site}/sitemap.xml`, { signal: AbortSignal.timeout(15000) });
  const xml = await r.text();
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => u.startsWith(site));
} catch (e) {
  console.warn(`indexnow: sitemap 讀唔到 (${e.message})，ping 首頁就算`);
}


// IndexNow 一次最多 100 條；sitemap 2,300+ 條唔好成批 ping（會俾人當 spam）
// 策略：只 ping 首頁＋sitemap 上頭（最新片優先）100 條
urls = [site, ...urls.slice(0, 100)];

try {
  const r = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host,
      key,
      urlList: urls,
    }),
    signal: AbortSignal.timeout(15000),
  });
  // 200 = 收錄排隊 / 202 = 收到未有 key 檔案 / 400 = key 唔啱
  console.log(`indexnow ${r.status} · ping ${urls.length} 條 URL`);
} catch (e) {
  console.warn(`indexnow 失敗：${e.message}`);
}
