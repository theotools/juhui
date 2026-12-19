/**
 * 片庫 API 試用（M3，2026-12-20）
 *   GET /api/demo?kind=tv&limit=5&q=悬疑
 *
 * 免 key、免登記、即開即得：回 5 行真片資料（由 build 產物 facet chunk 讀），
 * 邊緣快取 1 小時；俾同行／客戶先睇 schema 同質素，再決定買標準 plan。
 *
 * 冇 D1、冇外部 fetch：只讀自己 dist 入面嘅 /lib/facet-<kind>-0.json（500 部一塊）。
 */
interface Env {
  ASSETS: Fetcher;
}

const KINDS = new Set(['tv', 'movie', 'anime', 'variety', 'short']);
const KINDS_ALL = ['tv', 'movie', 'anime', 'variety', 'short'];

/** row = [slug,name,year,region,genres(join,),rating,status,poster,views,lang,quality,episodes] */
type FacetRow = [string, string, number, string, string, number, string, string, number, string, string, number];

const cache = new Map<string, { at: number; rows: FacetRow[] }>();
const TTL = 10 * 60_000;

const CORS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'GET,OPTIONS',
};

export const onRequestOptions = async () => new Response(null, { status: 204, headers: CORS });

const loadRows = async (env: Env, url: URL, kind: string): Promise<FacetRow[]> => {
  const hit = cache.get(kind);
  if (hit && Date.now() - hit.at < TTL) return hit.rows;
  const res = await env.ASSETS.fetch(new URL(`/lib/facet-${kind}-0.json`, url));
  if (!res.ok) return [];
  const rows = (await res.json()) as FacetRow[];
  cache.set(kind, { at: Date.now(), rows });
  return rows;
};

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const kind = (url.searchParams.get('kind') ?? 'tv').toLowerCase();
  const limit = Math.min(10, Math.max(1, Number(url.searchParams.get('limit')) || 5));
  const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();

  if (kind !== 'all' && !KINDS.has(kind)) {
    return Response.json({ ok: false, error: 'kind 只接受 tv / movie / anime / variety / short / all' }, { status: 400, headers: CORS });
  }

  const kinds = kind === 'all' ? KINDS_ALL : [kind];
  let rows: FacetRow[] = [];
  for (const k of kinds) rows = rows.concat(await loadRows(env, url, k));

  if (q) {
    rows = rows.filter(
      (r) =>
        String(r[1] ?? '').toLowerCase().includes(q) ||
        String(r[3] ?? '').toLowerCase().includes(q) ||
        String(r[4] ?? '').toLowerCase().includes(q)
    );
  }
  rows.sort((a, b) => (b[5] || 0) - (a[5] || 0) || (b[2] || 0) - (a[2] || 0));
  const total = rows.length;
  const picked = rows.slice(0, limit);

  return Response.json(
    {
      ok: true,
      source: 'juhui',
      kind,
      total,
      limit,
      note: '試用版只回每個 kind 第一塊（頭 500 部）入面嘅資料；標準 plan 回全庫 78,000+ 部、可按 kind / region / genre / year 篩選、分頁。',
      schema: {
        slug: 'string — /title/<slug> 同 /watch/<slug> 用',
        name: 'string',
        year: 'number',
        region: '华语 | 韩国 | 日本 | 欧美 …',
        genres: 'string[]',
        rating: 'number 0–10（0 = 來源未評分）',
        status: 'string',
        poster: 'string — 原始海報 URL（可經 /img/ext?u= 代理）',
        lang: 'string',
        quality: 'string',
        episodes: 'number',
        titleUrl: 'string — https://juhuitv.app/title/<slug>',
        watchUrl: 'string — https://juhuitv.app/watch/<slug>',
      },
      sample: picked.map((r) => ({
        slug: r[0],
        name: r[1],
        year: r[2],
        region: r[3],
        genres: String(r[4] ?? '').split(',').filter(Boolean),
        rating: r[5],
        status: r[6],
        poster: r[7],
        lang: r[9],
        quality: r[10],
        episodes: r[11],
        titleUrl: `https://juhuitv.app/title/${encodeURIComponent(r[0])}`,
        watchUrl: `https://juhuitv.app/watch/${encodeURIComponent(r[0])}`,
      })),
    },
    { headers: { ...CORS, 'cache-control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400' } }
  );
};
