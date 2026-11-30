/**
 * 追劇清單：純 localStorage，免登入。
 * 所有卡片 / 播放頁共用呢一個 store，寫入時派 fav:change 事件。
 */
export interface Entry {
  slug: string;
  name: string;
  nameTw?: string;
  kind: string;
  year: number;
  poster: string;
  status: string;
  ep: number;
  at: number;
}

const KEY = 'juhui_fav';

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

export function remove(slug: string) {
  write(read().filter((x) => x.slug !== slug));
}

export const clear = () => write([]);
