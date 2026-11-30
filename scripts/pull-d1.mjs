import { writeFile } from 'node:fs/promises';

/**
 * 由 D1 拉人工／批量入庫嘅片，寫入 src/data/generated/db.json
 * build 前跑，令後台改動可以上到靜態站。
 *
 *   CLOUDFLARE_API_TOKEN=xxx CLOUDFLARE_ACCOUNT_ID=xxx D1_ID=xxx npm run pull
 */
const { CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, D1_ID } = process.env;

if (!CLOUDFLARE_API_TOKEN || !CLOUDFLARE_ACCOUNT_ID || !D1_ID) {
  console.log('缺 D1 環境變數，跳過 pull（沿用現有資料）');
  process.exit(0);
}

const endpoint = `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/d1/database/${D1_ID}/query`;

const r = await fetch(endpoint, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${CLOUDFLARE_API_TOKEN}`,
    'content-type': 'application/json',
  },
  body: JSON.stringify({
    sql: `SELECT slug, kind, name, name_tw, year, rating, status, episodes, genres, region,
                 poster, synopsis, lines, hidden, updated_at
          FROM titles ORDER BY updated_at DESC LIMIT 5000`,
  }),
});

if (!r.ok) {
  console.warn(`D1 pull 失敗（HTTP ${r.status}），沿用現有 library.json`);
  process.exit(0);
}

const { result } = await r.json();
const rows = result?.[0]?.results ?? [];

const out = rows.map((t) => ({
  slug: t.slug,
  kind: t.kind,
  name: t.name,
  nameTw: t.name_tw ?? undefined,
  year: t.year,
  rating: t.rating || undefined,
  status: t.status ?? '',
  episodes: t.episodes,
  genres: String(t.genres || '')
    .split(',')
    .filter(Boolean),
  region: t.region ?? '',
  poster: t.poster ?? '',
  synopsis: t.synopsis ?? '',
  lines: JSON.parse(t.lines || '[]'),
  hidden: !!t.hidden,
  source: 'db',
  updatedAt: Date.parse(t.updated_at) || 0,
}));

await writeFile('src/data/generated/db.json', JSON.stringify(out, null, 0));
console.log(`D1 pull 完成：${out.length} 筆 → src/data/generated/db.json`);
