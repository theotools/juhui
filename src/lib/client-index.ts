/**
 * 客戶端全庫索引載入器（搜尋頁／榜單頁共用）
 *
 * 為咩要搬出去做獨立 asset：
 *  - 以前 `/search` 將 78,928 行索引 inline 落 HTML（16.7 MB），頁面要等到全部 parse 完先有反應
 *  - `/rank` 同樣 inline 14.2 MB meta —— 但佢一次只顯示 100 行
 *  - 搬做 `/lib/idx/<build>/` 之下嘅 immutable chunk：HTML 得幾十 KB，索引靠 browser 快取
 *
 * 編碼（每行一個 array，慳位為先）：
 *  [slug, name, nameTw, kind, year, posterEnc, status, rating, actors, region, genres, alias]
 *  posterEnc = `${hostIdx}/${path}` | `c:${cfImageId}` | ``
 *  alias = 簡繁／英文別名（macCMS vod_sub + vod_en）
 */

export type Row = [string, string, string, string, number, string, string, number, string, string, string, string];

type Meta = { dir: string; n: number; total: number; hosts: string[]; rank: string };

let meta: Meta | null = null;
let metaPromise: Promise<Meta | null> | null = null;
let rankBody: [string, string, string, string, number, string, number][] | null = null;

const chunks = new Map<number, Row[]>();
const waiters = new Set<() => void>();

/** 訂閱「有新 chunk 到」— 搜尋頁收到就即刻重跑查詢 */
export function onRows(cb: () => void) {
  waiters.add(cb);
  return () => waiters.delete(cb);
}

const notify = () => waiters.forEach((f) => f());

async function getMeta(): Promise<Meta | null> {
  if (meta) return meta;
  if (!metaPromise) {
    // cache-bust：/lib/idx-meta.json 唔喺 hash 目錄，靠刁鑽嘅 header 規則唔夠穩
    // （_headers 會同 /* 疊埋一齊出兩條 Cache-Control）。加時間戳就 100% 回源。
    metaPromise = fetch(`/lib/idx-meta.json?v=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<Meta>) : null))
      .then((m) => (meta = m))
      .catch(() => null);
  }
  return metaPromise;
}

/** posterEnc → 可直接落 <img src> 嘅網址（dev 直連、prod 走代理） */
export function posterOf(enc: string, size = 'w342'): string {
  const s = String(enc ?? '');
  if (!s) return '/favicon.svg';
  const w = Number(size.replace('w', '')) || 342;

  if (s.startsWith('c:')) return `/img?k=posters/${s.slice(2)}&w=${w}`;

  const i = s.indexOf('/');
  const host = i > 0 ? meta?.hosts[Number(s.slice(0, i))] : '';
  const path = i > 0 ? s.slice(i) : s;
  if (!host) return '/favicon.svg';
  const url = `https://${host}${path}`;
  return import.meta.env.DEV ? url : `/img/ext?u=${encodeURIComponent(url)}`;
}

/** 用 DOM 屬性方便落 data-* （同 catalog.posterUrl 一樣嘅語義，但唔會爆 URL） */
export const posterRaw = (enc: string): string => {
  const s = String(enc ?? '');
  const i = s.indexOf('/');
  const host = i > 0 ? meta?.hosts[Number(s.slice(0, i))] : '';
  return host ? `https://${host}${s.slice(i)}` : s.startsWith('c:') ? `cfimg:${s.slice(2)}` : '';
};

async function loadChunk(i: number): Promise<Row[]> {
  const hit = chunks.get(i);
  if (hit) return hit;

  const fetchChunk = async (): Promise<Row[] | null> => {
    const m = await getMeta();
    if (!m) return null;
    const r = await fetch(`${m.dir}/search-${i}.json`, { cache: 'force-cache' });
    if (!r.ok) return null;
    return (await r.json()) as Row[];
  };

  let rows = await fetchChunk();
  if (!rows) {
    // deploy 換咗 build → 舊 dir 已經冇咗：清走 meta cache 再試一次
    meta = null;
    metaPromise = null;
    rows = await fetchChunk();
  }
  if (!rows) return [];
  chunks.set(i, rows);
  notify();
  return rows;
}

/**
 * 逐塊載入全庫：第一塊即刻（快有反應），其餘背景並行。
 * 回傳 { stop } — 換頁／重入時取消；另外 onDone 會喺掃完（或冇資料）時叫一次。
 */
export function streamAll(concurrency = 4, onDone?: () => void) {
  let stopped = false;
  let next = 0;

  const pump = async () => {
    const m = await getMeta();
    if (!m) return onDone?.();
    const worker = async () => {
      while (!stopped) {
        const i = next++;
        if (i >= m.n) return;
        await loadChunk(i);
        if (stopped) return;
        notify();
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, m.n) }, worker));
    if (!stopped) onDone?.();
  };

  pump();
  return {
    stop: () => {
      stopped = true;
    },
  };
}

export const loadedRows = (): Row[] => [...chunks.entries()].sort((a, b) => a[0] - b[0]).flatMap(([, r]) => r);

export const loadedFrom = (from: number): Row[] =>
  [...chunks.entries()].filter(([i]) => i >= from).sort((a, b) => a[0] - b[0]).flatMap(([, r]) => r);

/** 榜單頁：只攞 meta（細）＋名／類／年／圖，用嚟補 D1 只回 slug 嘅行 */
export async function rankMeta(): Promise<Map<string, { name: string; nameTw: string; kind: string; year: number; poster: string; rating: number }>> {
  const m = await getMeta();
  const out = new Map<string, { name: string; nameTw: string; kind: string; year: number; poster: string; rating: number }>();
  if (!m) return out;
  if (!rankBody) {
    try {
      const r = await fetch(`${m.dir}/rank.json`, { cache: 'force-cache' });
      if (r.ok) rankBody = (await r.json()) as typeof rankBody;
    } catch {}
  }
  for (const row of rankBody ?? []) {
    out.set(row[0], { name: row[1], nameTw: row[2], kind: row[3], year: row[4], poster: posterRaw(row[5]), rating: row[6] });
  }
  return out;
}
