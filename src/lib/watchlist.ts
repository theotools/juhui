/**
 * 追劇清單：純 localStorage，免登入。
 * 所有卡片 / 播放頁共用呢一個 store，寫入時派 fav:change 事件。
 */
export interface HistoryEntry {
  slug: string;
  name: string;
  nameTw?: string;
  kind: string;
  year: number;
  poster: string;
  status: string;
  ep: number;
  /** 播到第幾多秒（續播用） */
  t?: number;
  /** 片長（秒），做進度條 */
  dur?: number;
  at: number;
}

export interface Entry extends HistoryEntry {}

const KEY = 'juhui_fav';
/** 觀看歷史：唔使加入追劇都會記，上限 24 部，新的喺頭 */
const HKEY = 'juhui_hist';

const read = (): Entry[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Entry[];
  } catch {
    return [];
  }
};

const write = (list: Entry[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {}
  dispatchEvent(new CustomEvent('fav:change', { detail: list.length }));
};

export const all = (): Entry[] => (typeof localStorage === 'undefined' ? [] : read());
export const count = () => all().length;
export const has = (slug: string) => all().some((e) => e.slug === slug);

export function toggle(e: Omit<Entry, 'at'>): boolean {
  const list = read();
  const i = list.findIndex((x) => x.slug === e.slug);
  if (i > -1) list.splice(i, 1);
  else list.unshift({ ...e, at: Date.now() });
  write(list);
  return i === -1;
}

export function setProgress(slug: string, ep: number) {
  const list = read();
  const hit = list.find((x) => x.slug === slug);
  if (!hit) return;
  hit.ep = ep;
  hit.at = Date.now();
  write(list);
}

export function removeFav(slug: string) {
  write(read().filter((x) => x.slug !== slug));
}

export const clearFav = () => write([]);

/* ---------------- 觀看歷史 ---------------- */

const readHist = (): HistoryEntry[] => {
  try {
    return JSON.parse(localStorage.getItem(HKEY) ?? '[]') as HistoryEntry[];
  } catch {
    return [];
  }
};

/** 播放器 timeupdate 超過 30 秒先記（唔好播兩秒就塞滿） */
export function recordHistory(e: Omit<HistoryEntry, 'at'>) {
  if (!e.t || e.t < 30) return;
  const list = readHist().filter((x) => x.slug !== e.slug);
  list.unshift({ ...e, at: Date.now() });
  localStorage.setItem(HKEY, JSON.stringify(list.slice(0, 24)));
}

export const history = (): HistoryEntry[] => (typeof localStorage === 'undefined' ? [] : readHist());

export function removeHistory(slug: string) {
  try {
    localStorage.setItem(HKEY, JSON.stringify(readHist().filter((x) => x.slug !== slug)));
  } catch {}
}

/** 秒數 → mm:ss（播到幾耐顯示用） */
export const fmtTime = (t?: number) => {
  const s = Math.max(0, Math.round(t ?? 0));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
};

export const getProgress = (slug: string): { ep: number; t?: number } | undefined => {
  const hit = readHist().find((x) => x.slug === slug);
  return hit ? { ep: hit.ep, t: hit.t } : undefined;
};
