/**
 * 廣告成效讀取（M0）
 *   GET /api/adstats?d=7   → 近 d 日各版位曝光／撳／CTR
 *
 * 只回匯總數字（唔會逐條 slug），可以公開貼畀廣告主睇。
 * 邊緣短快取 5 分鐘。
 */
interface Env {
  DB: D1Database;
}

const SLOTS = ['homeTop', 'watchSide', 'watchSide2', 'watchBelow', 'vpnHint'];

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const days = Math.min(90, Math.max(1, Number(url.searchParams.get('d')) || 7));
  const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);

  if (!env.DB) return Response.json({ rows: [], days, reason: 'no-db' });

  let rows: { slot: string; imp: number; click: number }[] = [];
  try {
    const res = await env.DB.prepare(
      `SELECT slot,
              SUM(CASE WHEN event = 'imp' THEN n ELSE 0 END)   AS imp,
              SUM(CASE WHEN event = 'click' THEN n ELSE 0 END) AS click
         FROM ad_daily
        WHERE day >= ?1
        GROUP BY slot`
    )
      .bind(since)
      .all<{ slot: string; imp: number; click: number }>();
    rows = res.results ?? [];
  } catch {
    return Response.json({ rows: [], days, reason: 'query-failed' });
  }

  // 固定次序、補零，前端易讀
  const map = new Map(rows.map((r) => [r.slot, r]));
  const out = SLOTS.map((slot) => {
    const r = map.get(slot);
    const imp = r?.imp ?? 0;
    const click = r?.click ?? 0;
    return { slot, imp, click, ctr: imp ? Number(((click / imp) * 100).toFixed(2)) : 0 };
  }).filter((r) => r.imp || r.click);

  return Response.json(
    { rows: out, days, since },
    { headers: { 'cache-control': 'public, max-age=60, s-maxage=300' } }
  );
};
