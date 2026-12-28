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
import { readdirSync, readFileSync } from 'node:fs';

const site = (process.env.SITE || 'https://juhuitv.app').replace(/\/$/, '');

/** IndexNow key 係公開驗證碼（public/{key}.txt）；workflow 冇傳 env 時自動由 repo 搵返 */
function resolveKey() {
  if (process.env.INDEXNOW_KEY) return process.env.INDEXNOW_KEY;
  try {
    const hit = readdirSync('public').find((f) => /^[a-f0-9]{32}\.txt$/i.test(f));
    if (hit) return hit.replace(/\.txt$/i, '');
  } catch {}
  try {
    const m = readFileSync('wrangler.toml', 'utf8').match(/INDEXNOW_KEY\s*=\s*"([^"]+)"/);
    if (m?.[1]) return m[1];
  } catch {}
  return '';
}
const key = resolveKey();

// 真係搵唔到 key（例如 standalone 試跑）→ 靜靜跳過，唔會炸 deploy
if (!key) {
  console.log('indexnow: 冇 INDEXNOW_KEY，跳過');
  process.exit(0);
}

const host = new URL(site).host;

// sitemap 裡面最近加嘅 URL（我哋用 @astrojs/sitemap 生成 sitemap-index.xml → sitemap-0.xml / tail / star）
const locsOf = async (url) => {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) return [];
    const xml = await r.text();
    return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  } catch (e) {
    console.warn(`indexnow: 讀唔到 ${url} (${e.message})`);
    return [];
  }
};

let urls = [];
try {
  // 1) 讀 sitemap-index.xml → 攞 child sitemap
  const indexLocs = await locsOf(`${site}/sitemap-index.xml`);
  const children = indexLocs.filter((u) => u.startsWith(site) && /\.xml(\?|$)/i.test(u));
  for (const child of children) {
    if (urls.length >= 100) break;
    const locs = await locsOf(child);
    for (const u of locs) {
      if (u.startsWith(site)) urls.push(u);
      if (urls.length >= 100) break;
    }
  }
  // 2) fallback：舊格式單一 sitemap
  if (!urls.length) urls = await locsOf(`${site}/sitemap.xml`);
  if (!urls.length) urls = await locsOf(`${site}/sitemap-0.xml`);
} catch (e) {
  console.warn(`indexnow: sitemap 讀唔到 (${e.message})，ping 首頁就算`);
}


// IndexNow 一次最多 100 條；sitemap 2,300+ 條唔好成批 ping（會俾人當 spam）
// 策略：只 ping 首頁＋sitemap 上頭（最新片優先）100 條
urls = [site, ...urls.filter((u) => u !== site).slice(0, 100)];
console.log(`indexnow: 從 sitemap 攞到 ${urls.length} 條 URL（會 ping 首頁 + 最新條目）`);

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
