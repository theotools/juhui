import { KINDS, KIND_KEYS, posterUrl, seedCatalog } from './catalog';
import type { Kind, Line, Title } from './catalog';
import overrides from './overrides.json';
import titleMeta from './title-meta.json';
import { toTw } from '../lib/tw';

/** 熱門片內容補全（nameTw／rating／genres／synopsis／廣東話導睇＋FAQ） */
type TitleMeta = {
  nameTw?: string;
  rating?: number;
  genres?: string[];
  synopsis?: string;
  introTw?: string;
  faq?: { q: string; a: string }[];
};
const metaBySlug = titleMeta as Record<string, TitleMeta>;

export * from './catalog';

/**
 * 三層合併（後者覆蓋前者）
 *  1. src/data/catalog.ts  手寫種子
 *  2. src/data/generated/library.json  採集結果（npm run sync）
 *  3. src/data/generated/db.json  D1 人工／批量入庫（npm run pull）
 *
 * 用 import.meta.glob 而唔用頂層 await，檔案唔存在都唔會爆。
 */
const generated = import.meta.glob<unknown>('./generated/*.json', { eager: true, import: 'default' }) as Record<
  string,
  Title[] | undefined
>;

const pick = (name: string): Title[] => {
  const hit = Object.entries(generated).find(([k]) => k.endsWith(`/${name}.json`));
  return (hit?.[1] as Title[] | undefined) ?? [];
};

const scraped = pick('library');
const fromDb = pick('db');

/**
 * seed-links.json（scripts/seed-merge.mjs --write 產生）
 * 記住手寫種子喺採集庫配對到嘅真 m3u8 線路，以片名做 join key
 * （種子 slug 同採集 slug 唔對應，唔可以用 slug join）
 */
type SeedLink = { seedSlug: string; matchedVia: string; lines: Line[] };
const seedLinks = pick('seed-links') as unknown as SeedLink[];
const linkByName = new Map(seedLinks.map((s) => [s.seedSlug, s.lines]));

type Override = { hidden?: boolean; pinned?: number; name?: string; status?: string };
const ov = overrides as Record<string, Override>;

/**
 * Region 歸類（同 scripts/sync.mjs bucketOf 同一規則）
 * — 舊 library / db.json / 種子片可能仲係 raw 國家名（美国/英国…），
 *   build 時 normalize 一次等「欧美/华语/日韩」chip 對得中。
 */
const WEST_REGIONS = [
  '美国', '英国', '英', '法国', '德国', '德', '加拿大', '意大利', '西班牙', '俄罗斯', '苏联',
  '澳大利亚', '荷兰', '瑞典', '挪威', '丹麦', '芬兰', '爱尔兰', '比利时', '瑞士',
  '奥地利', '波兰', '捷克', '希腊', '葡萄牙', '乌克兰', '匈牙利', '罗马尼亚',
  '新西兰', '巴西', '阿根廷', '墨西哥', '南非', '土耳其', '冰岛', '黑山',
];
function bucketRegion(region: unknown): string {
  const r = String(region ?? '').trim();
  if (!r) return '';
  if (/(大陆|内地|香港|台湾|国产|华语|港台|澳门)/.test(r)) return '华语';
  if (r === '日韩' || /^(日本)/.test(r)) return '日本';
  if (r === '韩国' || r === '韩' || /^(韩国)/.test(r)) return '韩国';
  if (WEST_REGIONS.some((w) => r.includes(w))) return '欧美';
  return r;
}

/** 语言／画质推断（同 postbuild 同規則 — status 文字＋region 兜底） */
function inferLang(st: string, region: string): string {
  const s = st ?? '';
  if (/国语|國語|普通话|普通話|中文/.test(s)) return '國語';
  if (/粤语|粵語|粤配|粵配|港配/.test(s)) return '粵語';
  if (/英语|英語|英文版/.test(s)) return '英語';
  if (/日语|日語|日文版/.test(s)) return '日語';
  if (/韩语|韓語|韩文版/.test(s)) return '韓語';
  if (region === '韩国' || region === '韓國') return '韓語';
  if (region === '日本') return '日語';
  if (region === '欧美' || region === '歐美') return '英語';
  if (region === '华语' || region === '華語') return '國語';
  return '';
}
function inferQuality(st: string, lines?: { name: string }[]): string {
  const s = String(st ?? '') + (lines ?? []).map((l) => l.name).join(' ');
  if (/4K|2160/i.test(s)) return '4K';
  if (/蓝光|藍光|BD\b/i.test(s)) return '藍光';
  if (/1080|1080zyk/i.test(s)) return '1080P';
  return '';
}

function normalize(t: Title): Title {
  const o = ov[t.slug];
  const list = (v: unknown, max: number): string[] =>
    (Array.isArray(v) ? v : String(v ?? '').split(/[,，、]/))
      .map((s) => String(s).trim())
      .filter(Boolean)
      .slice(0, max);
  const base: Title = {
    ...t,
    genres: Array.isArray(t.genres) ? t.genres : String(t.genres ?? '').split(',').filter(Boolean),
    region: bucketRegion(t.region),
    status: t.status ?? '',
    episodes: t.episodes ?? 1,
    director: list(t.director, 3),
    actors: list(t.actors, 8),
    lang: t.lang || inferLang(t.status ?? '', bucketRegion(t.region)),
    quality: t.quality || inferQuality(t.status ?? '', t.lines as { name: string }[] | undefined),
  };
  const tm = metaBySlug[t.slug];
  const mergedMeta: Title = tm
    ? {
        ...base,
        nameTw: base.nameTw || tm.nameTw,
        rating: base.rating || tm.rating,
        genres: base.genres?.length ? base.genres : (tm.genres ?? base.genres),
        synopsis:
          String(base.synopsis ?? '').replace(/\s+/g, '').length >= 20
            ? base.synopsis
            : (tm.synopsis ?? base.synopsis),
        introTw: base.introTw || tm.introTw,
        faq: base.faq ?? tm.faq,
      }
    : base;
  const final: Title = o
    ? { ...mergedMeta, name: o.name ?? mergedMeta.name, status: o.status ?? mergedMeta.status }
    : mergedMeta;
  // SSR 直接輸出繁體（唔靠瀏覽器 JS），browser 仍可按 localStorage 切返簡體
  return {
    ...final,
    name: toTw(final.name),
    nameTw: final.nameTw ? toTw(final.nameTw) : undefined,
    synopsis: toTw(final.synopsis),
    genres: (final.genres ?? []).map(toTw),
    region: toTw(final.region),
    status: final.status ? toTw(final.status) : final.status,
    lang: final.lang ? toTw(final.lang) : final.lang,
    quality: final.quality ? toTw(final.quality) : final.quality,
    director: (final.director ?? []).map(toTw),
    actors: (final.actors ?? []).map(toTw),
    uplog: final.uplog?.map((x) => ({ d: x.d, s: toTw(x.s) })),
  };
}

const merged = new Map<string, Title>();
for (const t of seedCatalog) if (t?.slug) merged.set(t.slug, t);
for (const t of scraped) if (t?.slug) merged.set(t.slug, { ...merged.get(t.slug), ...t });
for (const t of fromDb) if (t?.slug) merged.set(t.slug, { ...merged.get(t.slug), ...t });

/** 種子片有 seed-links 配對到真 m3u8 就貼上去（種子自身冇 lines 先貼，唔好蓋採集結果） */
for (const [, t] of merged) {
  const real = linkByName.get(t.name) ?? linkByName.get(t.nameTw ?? '');
  if (!t.lines?.length && real?.length) t.lines = real;
}

export const catalog: Title[] = [...merged.values()]
  .map(normalize)
  .filter((t) => !t.hidden && !ov[t.slug]?.hidden)
  .sort((a, b) => (ov[b.slug]?.pinned ?? 0) - (ov[a.slug]?.pinned ?? 0));

/** ???? slug?postbuild ????????????????? */
export const seedSlugs = seedCatalog.map((t) => t.slug);

export const bySlug = (s: string) => catalog.find((t) => t.slug === s);
export const byKind = (k: Kind | string) => catalog.filter((t) => t.kind === k);

/** 分類頁「最新更新」排序：updatedAt → 年份 → 評分；build 時每個 kind 只排一次（globalThis cache） */
const freshCmp = (a: Title, b: Title) =>
  (b.updatedAt ?? 0) - (a.updatedAt ?? 0) ||
  b.year - a.year ||
  (b.rating ?? 0) - (a.rating ?? 0) ||
  a.name.localeCompare(b.name);
const freshG = globalThis as typeof globalThis & { __juhuiFreshByKind?: Map<string, Title[]> };
const freshCache = (freshG.__juhuiFreshByKind ??= new Map<string, Title[]>());
export const byKindFresh = (k: Kind | string) => {
  const key = String(k);
  let out = freshCache.get(key);
  if (!out) {
    out = [...byKind(key)].sort(freshCmp);
    freshCache.set(key, out);
  }
  return out;
};

/** 採集源有 2202/2032 呢啲亂填年份＋冇海報嘅殘缺資料 — 首頁／榜單推薦一律過濾
 *  另外要求「至少一條健康線路」（probe 標記 dead 嘅唔推，避免用戶撳入去播唔到） */
export const curated = (list: Title[]) => {
  const max = new Date().getFullYear();
  return list.filter(
    (t) =>
      t.year >= 1990 &&
      t.year <= max &&
      !!t.poster &&
      (!t.lines?.length || t.lines.some((l) => l.health !== 'dead'))
  );
};

export const newest = (limit = 24) =>
  [...catalog].sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0) || b.year - a.year).slice(0, limit);

/** 首頁熱度分：以真實 views／健康線路／集數／連載狀態／評分計，唔再靠 seed 插入順序 */
const hotScore = (t: Title) => {
  const alive = (t.lines ?? []).filter((l) => l.health !== 'dead' && l.episodes?.length).length;
  if (!alive) return 0;
  const eps = Math.min(24, t.episodes ?? 1);
  const airing = !/(完結|完结|已完结|已完結|HD国语版|HD國語版|HD中字|正片)$/.test(t.status ?? '') ? 1 : 0;
  const views = Math.max(0, t.views ?? 0);
  return Math.min(1500, views / 100) + alive * 12 + eps + airing * 80 + (t.rating ?? 0) * 10;
};

export const top10 = () =>
  curated(catalog)
    .map((t) => ({ t, s: hotScore(t), u: t.updatedAt ?? 0 }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || b.u - a.u || (b.t.rating ?? 0) - (a.t.rating ?? 0))
    .slice(0, 10)
    .map((x) => x.t);

/** 首頁各 kind rail：按更新／年份／評分排序後再過濾，避免永遠只出 seed 頭幾套 */
export const curatedFresh = (kind: Kind | string) => curated(byKindFresh(kind));

/** 相關推薦：以前係「同 kind 頭 N 部」——兩部唔同劇會推到一樣嘅片。
 *  而家按「同題材 3 分／同地區 2 分／同年 1 分／同 kind 1 分」評分，只留 2 分以上，
 *  同分再比評分同新舊。保證推薦有解釋得通嘅關聯。
 *  exclude 用嚟避開「同一套劇唔同語言版本」（名去版本後一樣）。 */
const relName = (n: string) =>
  String(n ?? '').replace(/[-·]?(粤语|粤語|国语|國語|粤语版|粵語版|国语版|國語版|粤配|粵配|国配|國配|中字|双语|雙語)[-·]?/g, '');
export const related = (t: Title, limit = 6) => {
  const g = new Set(t.genres ?? []);
  const self = relName(t.name);
  const scored = catalog
    .filter((x) => x.slug !== t.slug && relName(x.name) !== self)
    .map((x) => {
      let s = 0;
      for (const xg of x.genres ?? []) if (g.has(xg)) s += 3;
      if (t.region && x.region === t.region) s += 2;
      if (t.year && Math.abs(x.year - t.year) <= 1) s += 1;
      if (x.kind === t.kind) s += 1;
      return { x, s };
    })
    .filter((v) => v.s >= 2)
    .sort((a, b) => b.s - a.s || (b.x.rating ?? 0) - (a.x.rating ?? 0) || (b.x.updatedAt ?? 0) - (a.x.updatedAt ?? 0));
  return scored.slice(0, limit).map((v) => v.x);
};

/** 同一部片嘅所有可用線路（採集結果有 lines，手寫種子冇就俾示範流） */
const DEMO_STREAMS = [
  { name: '示範線路 1', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
  { name: '示範線路 2', url: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8' },
];

export const linesOf = (t: Title): Line[] => {
  if (t.lines?.length) {
    // probe 標記 dead 嘅線路排最尾（用戶唔使由死線開始等 fallback）
    const alive = t.lines.filter((l) => l.episodes?.length && l.health !== 'dead');
    const dead = t.lines.filter((l) => l.episodes?.length && l.health === 'dead');
    return [...alive, ...dead];
  }
  return DEMO_STREAMS.map(({ name, url }) => ({
    name,
    episodes: [{ n: 1, label: '1', url }],
  }));
};

/** 有真實線路？（示範流唔算） */
export const hasRealLines = (t: Title) =>
  !!t.lines?.length && t.lines.some((l) => l.episodes?.some((e) => !/test-streams|tears-of-steel/.test(e.url)));

/** 搜尋索引（給 /search 內建 fallback 用） */
export const searchIndex = () =>
  catalog.map((t) => ({
    s: t.slug,
    n: t.name,
    n2: t.nameTw ?? '',
    k: t.kind,
    y: t.year,
    g: t.genres.join(','),
    r: t.region,
    p: t.poster,
    st: t.status,
    sc: t.rating ?? 0,
    a: [...(t.director ?? []), ...(t.actors ?? [])].join(','),
  }));

export const stats = () => ({
  total: catalog.length,
  kinds: KIND_KEYS.map((k) => ({ k, label: KINDS[k].label, n: byKind(k).length })),
  withLines: catalog.filter((t) => t.lines?.length).length,
  poster: posterUrl,
});

export type { Title, Kind, Line };
