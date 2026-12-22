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

/** 入站歸因（first-touch / 最後一次 campaign）：URL UTM + 外部 referrer，記 30 日 */
type Attr = { src: string; med: string; camp: string; cont: string; ref: string; at: number };
const ATTR_KEY = 'juhui_attr';
const ATTR_TTL = 30 * 86_400_000;
let attrCache: Attr | null = null;

function attribution(): Attr {
  if (attrCache) return attrCache;
  if (typeof location === 'undefined') {
    return (attrCache = { src: '', med: '', camp: '', cont: '', ref: '', at: Date.now() });
  }
  let saved: Attr | null = null;
  try {
    saved = JSON.parse(localStorage.getItem(ATTR_KEY) || 'null') as Attr | null;
  } catch {}
  const q = new URLSearchParams(location.search);
  const incoming = {
    src: (q.get('utm_source') || '').slice(0, 60),
    med: (q.get('utm_medium') || '').slice(0, 40),
    camp: (q.get('utm_campaign') || '').slice(0, 60),
    cont: (q.get('utm_content') || '').slice(0, 60),
  };
  let ref = '';
  try {
    if (document.referrer) {
      const h = new URL(document.referrer).host;
      if (h && h !== location.host) ref = h.slice(0, 80);
    }
  } catch {}
  if (incoming.src || incoming.med || incoming.camp || incoming.cont) {
    attrCache = { ...incoming, ref, at: Date.now() };
    try {
      localStorage.setItem(ATTR_KEY, JSON.stringify(attrCache));
    } catch {}
  } else if (saved && saved.at && Date.now() - saved.at < ATTR_TTL) {
    attrCache = saved;
  } else {
    attrCache = { src: '', med: '', camp: '', cont: '', ref, at: Date.now() };
    try {
      localStorage.setItem(ATTR_KEY, JSON.stringify(attrCache));
    } catch {}
  }
  return attrCache;
}

export function track(e: string, p: Record<string, unknown> = {}) {
  if (!on) return;
  let ref = '';
  try {
    ref = document.referrer ? new URL(document.referrer).host : '';
  } catch {}
  buf.push({ e, p, u: location.pathname, r: ref, a: attribution() });
  clearTimeout(timer);
  timer = setTimeout(flush, 400);
}

if (typeof addEventListener !== 'undefined') {
  addEventListener('pagehide', flush);
}
