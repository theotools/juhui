/**
 * 流量來源匯總（D1 traffic_daily）
 *   GET /api/traffic?d=30&limit=50 → 按 event / UTM / referrer 匯總 pageview & play
 */
interface Env {
  DB?: D1Database;
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const days = Math.min(90, Math.max(1, Number(url.searchParams.get('d')) || 30));
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 50));
  const since = new Date(Date.now() + 8 * 3_600_000 - (days - 1) * 86_400_000).toISOString().slice(0, 10);

  if (!env.DB) return Response.json({ rows: [], days, since, reason: 'no-db' });

  try {
    const res = await env.DB.prepare(
      `SELECT event, src, medium, campaign, content, ref, SUM(n) AS n
         FROM traffic_daily
        WHERE day >= ?1
        GROUP BY event, src, medium, campaign, content, ref
        ORDER BY n DESC
        LIMIT ?2`
    )
      .bind(since, limit)
      .all<{ event: string; src: string; medium: string; campaign: string; content: string; ref: string; n: number }>();
    return Response.json(
      { rows: res.results ?? [], days, since },
      { headers: { 'cache-control': 'public, max-age=60, s-maxage=300' } }
    );
  } catch {
    return Response.json({ rows: [], days, since, reason: 'query-failed' });
  }
};
