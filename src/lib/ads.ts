/**
 * 廣告成效上報（browser）
 *
 * 曝光：IntersectionObserver，元素有一半入畫面先算，每 session 每版位最多一次。
 * 撳：交給 AdSlot 嘅 click handler（capture 階段，唔會擋原生行為）。
 *
 * 唔靠 /track（Analytics Engine）：廣告成效要可以 SQL 匯總、可以貼畀廣告主，
 * 所以自己一條 /api/ad → D1 ad_daily。
 */

const SEEN = new Set<string>();

/** sessionStorage 做多層保險：同一 tab 同一版位唔會重複報曝光 */
const seenKey = (slot: string) => `juhui_ad_${slot}`;
const once = (slot: string) => {
  if (SEEN.has(slot)) return false;
  try {
    if (sessionStorage.getItem(seenKey(slot))) {
      SEEN.add(slot);
      return false;
    }
    sessionStorage.setItem(seenKey(slot), '1');
  } catch {}
  SEEN.add(slot);
  return true;
};

const send = (slot: string, ev: 'imp' | 'click') => {
  // 用 fetch + keepalive（唔用 sendBeacon）：payload 細，而且 keepalive 一樣頂得住
  // 導航離頁；更重要係 body 讀得到，測試同 log 都見得到邊個版位。
  fetch('/api/ad', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ slot, ev }),
    keepalive: true,
  }).catch(() => {});
};

/** 綁定頁面上所有 [data-adbox] */
let bound = false;
export function watchAds() {
  const boxes = [...document.querySelectorAll<HTMLElement>('[data-adbox]')];
  if (!boxes.length) return;

  if (!bound) {
    bound = true;
    // 撳：capture，唔會影響 target="_blank" 同 sponsored 標記
    document.addEventListener(
      'click',
      (e) => {
        const a = (e.target as HTMLElement)?.closest?.('[data-adbox] a') as HTMLElement | null;
        if (!a) return;
        const slot = a.closest<HTMLElement>('[data-adbox]')?.dataset.adbox ?? '';
        if (slot) send(slot, 'click');
      },
      { capture: true }
    );
  }

  if (!('IntersectionObserver' in window)) {
    boxes.forEach((b) => {
      const slot = b.dataset.adbox;
      if (slot && once(slot)) send(slot, 'imp');
    });
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const slot = (en.target as HTMLElement).dataset.adbox;
        if (slot && once(slot)) send(slot, 'imp');
        io.unobserve(en.target);
      }
    },
    { threshold: 0.5 }
  );

  boxes.forEach((b) => io.observe(b));
}
