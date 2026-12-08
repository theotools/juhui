/**
 * 通知 WebSub hub（RSS 有新片上架）
 *   SITE=https://juhuitv.app npm run hub
 */
const site = (process.env.SITE ?? 'https://juhuitv.app').replace(/\/$/, '');
const feed = `${site}/feed.xml`;

const body = new URLSearchParams({ 'hub.mode': 'publish', 'hub.url': feed });

try {
  const r = await fetch('https://pubsubhubbub.appspot.com/', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(10000),
  });
  console.log(`websub ${r.status} → ${feed}`);
} catch (e) {
  console.warn(`websub 失敗：${e.message}`);
}
