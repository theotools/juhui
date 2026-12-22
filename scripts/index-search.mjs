import { readFile } from 'node:fs/promises';

/**
 * 推送片庫去 Meilisearch
 *
 *   MEILI_HOST=https://search.juhuitv.app MEILI_ADMIN_KEY=xxx npm run index:search
 */
const { MEILI_HOST, MEILI_ADMIN_KEY } = process.env;

if (!MEILI_HOST || !MEILI_ADMIN_KEY) {
  console.log('缺 MEILI_* 環境變數，跳過 index:search');
  process.exit(0);
}

const { MeiliSearch } = await import('meilisearch');

async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch {
    return [];
  }
}

const seedMod = await readJson('src/data/generated/library.json').catch(() => []);
const dbRows = await readJson('src/data/generated/db.json');

// 用 catalog.ts 嘅種子最穩，但係 .ts 唔可以直接 import，所以用 library.json + db.json
const merged = new Map();
for (const t of seedMod) merged.set(t.slug, t);
for (const t of dbRows) merged.set(t.slug, { ...(merged.get(t.slug) ?? {}), ...t });

const docs = [...merged.values()]
  .filter((t) => t?.slug && !t.hidden)
  .map((t, i) => ({
    id: i + 1,
    slug: t.slug,
    name: t.name,
    nameTw: t.nameTw ?? '',
    kind: t.kind,
    region: t.region ?? '',
    year: t.year ?? 0,
    genres: Array.isArray(t.genres) ? t.genres : String(t.genres ?? '').split(',').filter(Boolean),
    status: t.status ?? '',
    rating: t.rating ?? 0,
    views: t.views ?? 0,
    poster: t.poster ?? '',
    director: Array.isArray(t.director) ? t.director : [],
    actors: Array.isArray(t.actors) ? t.actors : [],
    synopsis: t.synopsis ?? '',
    alias: t.alias ?? '',
    updatedAt: t.updatedAt ?? Date.now(),
  }));

if (!docs.length) {
  console.log('冇文件可索引（先跑 npm run sync）');
  process.exit(0);
}

const client = new MeiliSearch({ host: MEILI_HOST, apiKey: MEILI_ADMIN_KEY });
const index = client.index('titles');

await index.updateSettings({
  searchableAttributes: ['name', 'nameTw', 'alias', 'synopsis', 'genres', 'region', 'status'],
  filterableAttributes: ['kind', 'region', 'year', 'genres', 'status'],
  sortableAttributes: ['rating', 'views', 'updatedAt'],
  rankingRules: ['words', 'typo', 'proximity', 'attribute', 'sort', 'exactness'],
  synonyms: {
    剧集: ['电视剧', '剧', '影集', 'tv', 'series', 'drama'],
    电影: ['影片', '大片', 'movie', 'film'],
    短剧: ['竖屏', '爽剧', 'short'],
    动漫: ['动画', '番', '新番', 'anime', 'animation'],
    综艺: ['真人秀', '节目', 'variety', 'show'],
  },
  typoTolerance: { minWordSizeForTypos: { oneTypo: 3, twoTypos: 7 } },
  pagination: { maxTotalHits: 5000 },
});

await index.deleteAllDocuments();
for (let i = 0; i < docs.length; i += 1000) {
  await index.addDocuments(docs.slice(i, i + 1000));
  console.log(`已索引 ${Math.min(i + 1000, docs.length)} / ${docs.length}`);
}

console.log(`index:search 完成：${docs.length} 筆`);
