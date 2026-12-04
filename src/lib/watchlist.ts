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

/* ---------------- 追劇更新提醒 ---------------- */
/**
 * 「你追緊嘅劇有更新」提醒 — 純 client，零後端。
 *
 * 原理：追劇清單（juhui_fav）嘅 status 係「加入當時」嘅集數快照
 * （例：「更新至18集」）。用戶再訪時，同站方最新 catalog（build 時寫死
 * 喺 HTML 嘅 data-status）比較；如果站方 status 數字更大 = 有更新。
 *
 * 上次已提醒過嘅 status 存 juhui_upd_seen，避免重複彈。
 */

/** 由 status 字串抽「最大集數」（更新至18集 → 18；全40集 → 40；20261203期 → 期數都當更新） */
export const parseStatusEp = (status: string): number => {
  const m = String(status ?? '').match(/(\d+)\s*[集期]/g);
  if (!m?.length) return 0;
  return Math.max(...m.map((x) => Number(x.replace(/\D/g, '')) || 0));
};

/** 追緊嘅劇入面，有邊啲 status 比加入嗰陣新（回傳更新項） */
export const updatedFavs = (catalogStatus: Record<string, string>): { slug: string; name: string; nameTw?: string; kind: string; year: number; poster: string; oldStatus: string; newStatus: string; ep: number }[] => {
  const out: ReturnType<typeof updatedFavs> = [];
  for (const e of all()) {
    const now = catalogStatus[e.slug];
    if (!now || now === e.status) continue;
    const oldN = parseStatusEp(e.status);
    const newN = parseStatusEp(now);
    // 數字有增先算更新（純文字變化唔出聲，例如「HD中字」→「HD粵語」）
    if (newN > oldN) {
      out.push({ slug: e.slug, name: e.name, nameTw: e.nameTw, kind: e.kind, year: e.year, poster: e.poster, oldStatus: e.status, newStatus: now, ep: newN });
    } else if (newN === 0 && oldN === 0 && now !== e.status) {
      // 冇數字嘅（例：電影「HD中字」→「HD」）都當有變，但排最後
      out.push({ slug: e.slug, name: e.name, nameTw: e.nameTw, kind: e.kind, year: e.year, poster: e.poster, oldStatus: e.status, newStatus: now, ep: 0 });
    }
  }
  return out;
};

/** 已提醒過嘅 slug→status（避免同一個更新彈兩次） */
const UPD_KEY = 'juhui_upd_seen';
export const seenUpdates = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(UPD_KEY) ?? '{}');
  } catch {
    return {};
  }
};
export const markUpdateSeen = (slug: string, status: string) => {
  try {
    const s = seenUpdates();
    s[slug] = status;
    localStorage.setItem(UPD_KEY, JSON.stringify(s));
  } catch {}
};
