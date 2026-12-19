/**
 * 極簡事件上報：送出 /track（Pages Function → Analytics Engine）。
 * 以前要 PUBLIC_CF_BEACON 有設先送（Beacon 同 Analytics Engine 係兩樣嘢，
 * 結果未填 token 就連 play／fav／search 都完全冇數）。
 * 而家 Base.astro 一定會出 <meta name="jf-track" content="1">，
 * 所以 Analytics Engine 事件獨立運作；Beacon 只影響 Cloudflare Web Analytics（PV／裝置）。
 */
const on = typeof document !== 'undefined' && !!document.querySelector('meta[name="jf-track"]');

let buf: Record<string, unknown>[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

function flush() {
  if (!buf.length) return;
  const body = JSON.stringify(buf);
  buf = [];
  // fetch + keepalive（同 ads.ts 一致）：payload 細，導航離頁照送，而且 body 讀得到、e2e 驗得到。
  fetch('/track', { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(() => {});
}

export function track(e: string, p: Record<string, unknown> = {}) {
  if (!on) return;
  let ref = '';
  try {
    ref = document.referrer ? new URL(document.referrer).host : '';
  } catch {}
  buf.push({ e, p, u: location.pathname, r: ref });
  clearTimeout(timer);
  timer = setTimeout(flush, 400);
}

if (typeof addEventListener !== 'undefined') {
  addEventListener('pagehide', flush);
}
