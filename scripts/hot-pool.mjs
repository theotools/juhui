import { readFile } from 'node:fs/promises';

/** 讀 build 產生嘅 static watch slugs（600 部熱門預渲染） */
export async function loadStaticSlugs(file = 'functions/_static-slugs.json') {
  try {
    const j = JSON.parse(await readFile(file, 'utf8'));
    return Array.isArray(j) ? j : [];
  } catch {
    return [];
  }
}

/** 熱門分：views 主導、評分／近期更新／集數／線路數加權 — 用嚟揀 marketing／probe 熱門 pool */
export function hotScore(t, now = Date.now()) {
  const recent = t.updatedAt && now - t.updatedAt < 14 * 86400_000 ? 50000 : 0;
  return (
    (Number(t.views) || 0) +
    (Number(t.rating) || 0) * 500 +
    recent +
    Math.min(24, Number(t.episodes) || 0) * 100 +
    Math.min(10, t.lines?.length ?? 0) * 500
  );
}

/** 由 library 揀 hot pool：static 600 ∪ 高熱度片，按熱度排序 */
export function pickHotTitles(lib, { limit = 600, staticSlugs = [] } = {}) {
  const withLines = lib.filter((t) => t?.slug && (t.lines?.length ?? 0) > 0);
  const staticSet = new Set(staticSlugs);
  const now = Date.now();
  return [...withLines]
    .map((t) => ({
      t,
      s: hotScore(t, now) + (staticSet.has(t.slug) ? 25000 : 0),
    }))
    .sort((a, b) => b.s - a.s)
    .slice(0, Math.max(0, limit))
    .map((x) => x.t);
}
