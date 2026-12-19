/**
 * 今晚睇乜 — 老虎機引擎（Phase 1，2026-12-20）
 *
 * 定位：唔係「抽獎遊戲」，係用 78,000 部片做一部「決定機器」——
 *   解決「太多，揀唔到」。所以候選一定係真可播（postbuild 已過濾 alive line）。
 *
 * 純 client、零後端、零新 payload 大檔：
 *   /lib/spin-index.json  → { kind: [塊數, 總數] }
 *   /lib/spin-<kind>-<n>.json → 每行 [slug,name,nameTw,year,region,genres,rating,status,poster,aliveLines,episodes]
 *
 * 規則（用戶拍板設計）：
 *   - 每日 3 次；連續 7 日 streak 翌日 +1（上限 5）
 *   - 同一日種子（YYYY-MM-DD）→ 結果可重現，debug 好查
 *   - pity timer：20 抽內必出一次評分 ≥ 8
 *   - 稀有度：epic / rare / common（純由資料決定，唔造假）
 *   - 額度存本機 localStorage.juhui_spin，講明「本機額度」，唔扮伺服器權威
 */

export type SpinKind = 'tv' | 'movie' | 'anime' | 'variety' | 'short';
export const SPIN_KINDS: SpinKind[] = ['tv', 'movie', 'anime', 'variety', 'short'];
export const KIND_LABEL: Record<string, string> = {
  tv: '劇集',
  movie: '電影',
  anime: '動漫',
  variety: '綜藝',
  short: '短劇',
};

/** [slug, name, nameTw, year, region, genres(join|), rating, status, poster, aliveLines, episodes, hook] */
export type SpinRow = [string, string, string, number, string, string, number, string, string, number, number, string];

export type Tier = 'epic' | 'rare' | 'common';

export interface SpinItem {
  slug: string;
  name: string;
  nameTw: string;
  kind: SpinKind;
  year: number;
  region: string;
  genres: string[];
  rating: number;
  status: string;
  poster: string;
  lines: number;
  episodes: number;
  hook: string;
  tier: Tier;
}

export interface SpinHistory extends SpinItem {
  at: number;
  saved?: boolean;
}

interface SpinState {
  day: string;
  used: number;
  streak: number;
  lastDay: string;
  pity: number;
  history: SpinHistory[];
}

const KEY = 'juhui_spin';
const SAVED_KEY = 'juhui_spin_saved';
const BASE_QUOTA = 3;
const MAX_QUOTA = 5;
const PITY_LIMIT = 20;

/** 本地日期（用用戶時區，唔用 UTC 免「朝早 8 點先重置」） */
export const dayKey = (d: Date = new Date()): string => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const prevDayKey = (d: Date = new Date()): string => {
  const x = new Date(d);
  x.setDate(x.getDate() - 1);
  return dayKey(x);
};

/** 距離下一個本地午夜仲有幾多毫秒 */
export const msToReset = (now: Date = new Date()): number => {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  return Math.max(0, next.getTime() - now.getTime());
};

/** 連續日數 → 今日額度：基本 3；連續 7 日 +1；每多 7 日再 +1，上限 5 */
export const quotaOf = (streak: number): number => {
  const bonus = streak >= 7 ? Math.min(MAX_QUOTA - BASE_QUOTA, 1 + Math.floor((streak - 7) / 7)) : 0;
  return BASE_QUOTA + bonus;
};

/** 稀有度：純資料規則（postbuild 已有 aliveLines；呢度再按 rating／線數／集數分） */
export const tierOf = (rating: number, lines: number, episodes: number): Tier => {
  if (rating >= 9.5 && (lines >= 2 || episodes >= 20)) return 'epic';
  if (rating >= 9 || lines >= 2) return 'rare';
  return 'common';
};

/** mulberry32 — 輕量可重現 PRNG */
export const rngOf = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** FNV-1a 字串 hash → uint32 */
export const hashStr = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/* ---------------- 本機狀態 ---------------- */

const freshState = (today: string): SpinState => ({ day: today, used: 0, streak: 0, lastDay: '', pity: 0, history: [] });

export function loadState(now: Date = new Date()): SpinState {
  const today = dayKey(now);
  let s: SpinState;
  try {
    s = { ...freshState(today), ...(JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<SpinState>) };
  } catch {
    s = freshState(today);
  }
  if (!Array.isArray(s.history)) s.history = [];
  if (s.day !== today) {
    // 跨日：只重置今日已用次數；streak 保持「截至上一次有抽嘅連續日數」，
    // 今日真係抽一次先喺 spin() 入面加 1（唔好未抽就當簽到）。
    s.day = today;
    s.used = 0;
  }
  return s;
}

/** 今日（計埋今日若延續到昨日）嘅連續日數 */
const streakTodayOf = (s: SpinState, now: Date = new Date()): number => {
  const today = dayKey(now);
  if (s.lastDay === today) return Math.max(1, s.streak || 1);
  if (s.lastDay === prevDayKey(now)) return Math.max(1, (s.streak || 0) + 1);
  return 1;
};

export function saveState(s: SpinState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}

/** 今日仲有幾多次（quota 跟 streakToday，唔係淨係 lastDay 已簽到先計） */
export function remainingOf(s: SpinState, now: Date = new Date()): number {
  return Math.max(0, quotaOf(streakTodayOf(s, now)) - s.used);
}

export function savedList(): SpinHistory[] {
  try {
    const list = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]') as SpinHistory[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function toggleSaved(item: SpinItem): boolean {
  const list = savedList();
  const i = list.findIndex((x) => x.slug === item.slug);
  if (i > -1) list.splice(i, 1);
  else list.unshift({ ...item, at: Date.now(), saved: true });
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {}
  return i === -1;
}

/* ---------------- 候選池 ---------------- */

let indexCache: Record<string, [number, number]> | null = null;
const poolCache = new Map<string, SpinItem[]>();

const toItem = (kind: SpinKind, r: SpinRow): SpinItem => {
  const rating = Number(r[6]) || 0;
  const lines = Number(r[9]) || 0;
  const episodes = Number(r[10]) || 0;
  return {
    slug: r[0],
    name: r[1],
    nameTw: r[2] || '',
    kind,
    year: r[3] || 0,
    region: r[4] || '',
    genres: String(r[5] || '').split('|').filter(Boolean),
    rating,
    status: r[7] || '',
    poster: r[8] || '',
    lines,
    episodes,
    hook: r[11] || '',
    tier: tierOf(rating, lines, episodes),
  };
};

export async function loadIndex(): Promise<Record<string, [number, number]>> {
  if (indexCache) return indexCache;
  const r = await fetch(`/lib/spin-index.json?v=${Date.now()}`, { cache: 'no-store' });
  if (!r.ok) throw new Error('spin-index ' + r.status);
  indexCache = (await r.json()) as Record<string, [number, number]>;
  return indexCache;
}

/** 載入一個 kind 嘅全部候選塊（並行、session 內 cache） */
export async function loadPool(kind: SpinKind, index?: Record<string, [number, number]>): Promise<SpinItem[]> {
  const hit = poolCache.get(kind);
  if (hit) return hit;
  const idx = index ?? (await loadIndex());
  const info = idx[kind];
  if (!info || !info[0]) return [];
  const parts = await Promise.all(
    Array.from({ length: info[0] }, (_, i) =>
      fetch(`/lib/spin-${kind}-${i}.json`, { signal: AbortSignal.timeout(15000) })
        .then((r) => (r.ok ? (r.json() as Promise<SpinRow[]>) : []))
        .catch(() => [] as SpinRow[])
    )
  );
  const out = parts.flat().map((r) => toItem(kind, r));
  poolCache.set(kind, out);
  return out;
}

/* ---------------- 抽 ---------------- */

export interface PickResult {
  item: SpinItem;
  /** 更新後嘅狀態（已寫入 localStorage） */
  state: SpinState;
}

/**
 * 由 pool 抽一部。權重：收錄度（多線路）× 評分帶 × 新鮮度。
 * pity：state.pity >= PITY_LIMIT-1 時強制由 rating >= 8 嘅候選揀。
 */
export function pickOne(pool: SpinItem[], state: SpinState, kind: string, now: Date = new Date()): SpinItem | null {
  if (!pool.length) return null;
  const rng = rngOf(hashStr(`${state.day}|${state.used}|${kind}|juhui-spin-v1`));
  const cy = now.getFullYear();
  const forced = state.pity >= PITY_LIMIT - 1;
  let cand = forced ? pool.filter((x) => x.rating >= 8) : pool;
  if (!cand.length) cand = pool;

  const weight = (x: SpinItem) => {
    let w = 1;
    if (x.rating >= 9) w += 1.1;
    else if (x.rating >= 8.5) w += 0.7;
    else if (x.rating >= 8) w += 0.35;
    if (x.lines >= 2) w += 0.6;
    if (x.year >= cy - 1) w += 0.35;
    if (x.episodes >= 20) w += 0.2;
    return w;
  };
  const total = cand.reduce((s, x) => s + weight(x), 0);
  let roll = rng() * total;
  for (const x of cand) {
    roll -= weight(x);
    if (roll <= 0) return x;
  }
  return cand[cand.length - 1];
}

/** 真正「抽一次」：扣額度、更新 streak／pity／history，寫入 localStorage */
export function spin(pool: SpinItem[], kind: string, now: Date = new Date()): PickResult | null {
  const s = loadState(now);
  const rem = remainingOf(s, now);
  if (rem <= 0) return null;
  const item = pickOne(pool, s, kind, now);
  if (!item) return null;
  const today = dayKey(now);
  if (s.lastDay !== today) {
    // 今日第一次抽：延續到昨日就 streak + 1，斷咗就由 1 重新計
    s.streak = streakTodayOf(s, now);
    s.lastDay = today;
  }
  s.used += 1;
  s.pity = item.rating >= 8 ? 0 : s.pity + 1;
  s.history = [{ ...item, at: now.getTime() }, ...s.history].slice(0, 20);
  saveState(s);
  return { item, state: s };
}

export const formatCountdown = (ms: number): string => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

export const TIER_LABEL: Record<Tier, string> = { epic: '傳說', rare: '稀有', common: '普通' };
