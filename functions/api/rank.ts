/**
 * 真實播放榜（D1）
 *   GET /api/rank?h=24&kind=tv
 */
interface Env {
  DB: D1Database;
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const hours = Math.min(720, Math.max(1, Number(url.searchParams.get('h')) || 24));
  const kind = url.searchParams.get('kind') ?? '';

  if (!env.DB) return Response.json({ rows: [], hours, reason: 'no-db' });

  const since = new Date(Date.now() - hours * 3_600_000).toISOString().slice(0, 10);

  let rows: { slug: string; n: number }[] = [];
  try {
    const res = await env.DB.prepare(
      `SELECT slug, SUM(n) AS n FROM plays WHERE day >= ?1 GROUP BY slug ORDER BY n DESC LIMIT 200`
    )
      .bind(since)
      .all<{ slug: string; n: number }>();
    rows = res.results ?? [];
  } catch {
    return Response.json({ rows: [], hours, reason: 'query-failed' });
  }

  if (!rows.length) return Response.json({ rows: [], hours });

  // 用 D1 的 titles 表補資料（人工入庫優先），冇就靠前端已有的靜態資料
  let meta: Record<string, { name?: string; kind?: string; year?: number; rating?: number; poster?: string }> = {};
  try {
    const res = await env.DB.prepare(
      `SELECT slug, name, kind, year, rating, poster FROM titles`
    ).all<{ slug: string; name: string; kind: string; year: number; rating: number; poster: string }>();
    for (const t of res.results ?? []) meta[t.slug] = t;
  } catch {}

  const out = rows
    .map((r) => {
      const m = meta[r.slug];
      return {
        slug: r.slug,
        plays: r.n,
        name: m?.name ?? r.slug,
        kind: m?.kind ?? '',
        year: m?.year ?? 0,
        rating: m?.rating ?? 0,
        poster: m?.poster ?? '',
      };
    })
    .filter((t) => !kind || t.kind === kind);

  return Response.json(
    { rows: out, hours },
    { headers: { 'cache-control': 'public, max-age=120, s-maxage=300' } }
  );
};
