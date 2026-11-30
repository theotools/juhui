/**
 * 極簡事件上報：送出 /track（Pages Function → Analytics Engine）。
 * PUBLIC_CF_BEACON 冇設定就完全唔送，唔會拖慢。
 */
const on = typeof document !== 'undefined' && !!document.querySelector('meta[name="cf-beacon"]');

let buf: Record<string, unknown>[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

function flush() {
  if (!buf.length) return;
  const body = JSON.stringify(buf);
  buf = [];
  if (navigator.sendBeacon) {
    navigator.sendBeacon('/track', new Blob([body], { type: 'application/json' }));
  } else {
    fetch('/track', { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(() => {});
  }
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
