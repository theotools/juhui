/**
 * 私用訪客數據 API（Cloudflare Access + admin email 白名單）
 *   GET /api/admin/visitors?d=30
 *
 * 回傳：overview（today/range/prev）、daily series、渠道 UTM/referrer、熱門頁面／播放／搜尋、
 *      國家／裝置／browser／OS、事件、死線、廣告成效。
 * 只讀 D1；tables 未 migrate 時 graceful fallback（migrated:false）。
 */
import { requireAdmin, withAuth, type AccessEnv } from './_auth';

interface Env extends AccessEnv {
  DB?: D1Database;
}

type Bind = string | number | null;
type StatRow = { key: string; n: number };
type DailyRow = { day: string; metric: string; n: number };

const shiftDay = (day: string, delta: number) => {
  const t = Date.parse(`${day}T00:00:00Z`);
  return new Date(t + delta * 86_400_000).toISOString().slice(0, 10);
};
const todayHKT = () => new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10);

async function qAll<T>(env: Env, sql: string, binds: Bind[] = []): Promise<T[]> {
  if (!env.DB) return [];
  try {
    const r = await env.DB.prepare(sql).bind(...binds).all<T>();
    return r.results ?? [];
  } catch {
    return [];
  }
}

async function breakdown(env: Env, metric: string, dimension: string, since: string, today: string, limit: number): Promise<StatRow[]> {
  const rows = await qAll<{ key: string; n: number }>(
    env,
    `SELECT key, SUM(n) AS n
       FROM visitor_stats_daily
      WHERE day >= ?1 AND day <= ?2 AND metric = ?3 AND dimension = ?4
      GROUP BY key
      ORDER BY n DESC
      LIMIT ?5`,
    [since, today, metric, dimension, limit]
  );
  return rows.map((r) => ({ key: String(r.key ?? ''), n: Number(r.n) || 0 }));
}

async function rangeTotals(env: Env, since: string, until: string) {
  const [events, uvRows] = await Promise.all([
    qAll<{ metric: string; n: number }>(
      env,
      `SELECT metric, SUM(n) AS n
         FROM visitor_stats_daily
        WHERE day >= ?1 AND day <= ?2 AND dimension = 'event' AND key = ''
        GROUP BY metric`,
      [since, until]
    ),
    qAll<{ uv: number }>(
      env,
      `SELECT COUNT(DISTINCT visitor_hash) AS uv
         FROM visitor_seen
        WHERE day >= ?1 AND day <= ?2`,
      [since, until]
    ),
  ]);
  const map = Object.fromEntries(events.map((e) => [String(e.metric), Number(e.n) || 0]));
  return {
    uv: Number(uvRows[0]?.uv) || 0,
    pv: map.pageview ?? 0,
    plays: map.play ?? 0,
    searches: (map.search ?? 0) + (map.search_empty ?? 0),
    searchEmpty: map.search_empty ?? 0,
    favAdds: map.fav_add ?? 0,
    lineFails: map.line_fail ?? 0,
    events: map,
  };
}

export const onRequestGet: PagesFunction<Env> = withAuth<Env>(async ({ request, env }) => {
  await requireAdmin(request, env);

  const url = new URL(request.url);
  const days = Math.min(90, Math.max(1, Math.round(Number(url.searchParams.get('d')) || 30)));
  const today = todayHKT();
  const since = shiftDay(today, -(days - 1));
  const prevSince = shiftDay(since, -days);
  const prevUntil = shiftDay(since, -1);

  const empty = {
    generatedAt: new Date().toISOString(),
    days,
    since,
    today,
    migrated: false,
    hasDb: !!env.DB,
    reason: env.DB ? '' : 'no-db',
    overview: {
      today: { uv: 0, pv: 0, plays: 0 },
      range: { uv: 0, pv: 0, plays: 0, searches: 0, searchEmpty: 0, favAdds: 0, lineFails: 0, events: {} as Record<string, number> },
      prev: { uv: 0, pv: 0, plays: 0 },
    },
    series: [] as { day: string; uv: number; pv: number; plays: number }[],
    channels: [] as { event: string; src: string; medium: string; campaign: string; content: string; ref: string; n: number }[],
    pages: [] as StatRow[],
    sections: [] as StatRow[],
    titles: [] as StatRow[],
    searches: [] as StatRow[],
    searchEmpty: [] as StatRow[],
    countries: [] as StatRow[],
    devices: [] as StatRow[],
    browsers: [] as StatRow[],
    os: [] as StatRow[],
    linesFail: [] as StatRow[],
    linesPlay: [] as StatRow[],
    events: [] as StatRow[],
    ads: [] as { slot: string; imp: number; click: number; ctr: number }[],
  };

  if (!env.DB) {
    return Response.json(empty, { headers: { 'cache-control': 'private, no-store' } });
  }

  const tableProbe = await qAll<{ name: string }>(
    env,
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('visitor_stats_daily', 'visitor_seen')`
  );
  const migrated = tableProbe.length >= 2;

  const [trafficRows, adRows] = await Promise.all([
    qAll<{ event: string; src: string; medium: string; campaign: string; content: string; ref: string; n: number }>(
      env,
      `SELECT event, src, medium, campaign, content, ref, SUM(n) AS n
         FROM traffic_daily
        WHERE day >= ?1 AND day <= ?2
        GROUP BY event, src, medium, campaign, content, ref
        ORDER BY n DESC
        LIMIT 50`,
      [since, today]
    ),
    qAll<{ slot: string; imp: number; click: number }>(
      env,
      `SELECT slot,
              SUM(CASE WHEN event = 'imp' THEN n ELSE 0 END) AS imp,
              SUM(CASE WHEN event = 'click' THEN n ELSE 0 END) AS click
         FROM ad_daily
        WHERE day >= ?1 AND day <= ?2
        GROUP BY slot`,
      [since, today]
    ),
  ]);

  const out = { ...empty, migrated };
  out.channels = trafficRows.map((r) => ({ ...r, n: Number(r.n) || 0 }));
  out.ads = adRows
    .map((r) => {
      const imp = Number(r.imp) || 0;
      const click = Number(r.click) || 0;
      return { slot: String(r.slot), imp, click, ctr: imp ? Number(((click / imp) * 100).toFixed(2)) : 0 };
    })
    .sort((a, b) => b.imp - a.imp);

  if (!migrated) {
    out.reason = 'migration-0008-needed';
    return Response.json(out, { headers: { 'cache-control': 'private, no-store' } });
  }

  const [
    dailyEventRows,
    dailyUvRows,
    range,
    prev,
    pages,
    sections,
    titles,
    searches,
    searchEmpty,
    countries,
    devices,
    browsers,
    os,
    linesFail,
    linesPlay,
    eventRows,
  ] = await Promise.all([
    qAll<DailyRow>(
      env,
      `SELECT day, metric, SUM(n) AS n
         FROM visitor_stats_daily
        WHERE day >= ?1 AND day <= ?2 AND dimension = 'event' AND key = ''
          AND metric IN ('pageview', 'play')
        GROUP BY day, metric`,
      [since, today]
    ),
    qAll<{ day: string; uv: number }>(
      env,
      `SELECT day, COUNT(*) AS uv
         FROM visitor_seen
        WHERE day >= ?1 AND day <= ?2
        GROUP BY day`,
      [since, today]
    ),
    rangeTotals(env, since, today),
    rangeTotals(env, prevSince, prevUntil),
    breakdown(env, 'pageview', 'page', since, today, 25),
    breakdown(env, 'pageview', 'section', since, today, 20),
    breakdown(env, 'play', 'slug', since, today, 30),
    breakdown(env, 'search', 'search', since, today, 20),
    breakdown(env, 'search_empty', 'search', since, today, 20),
    breakdown(env, 'pageview', 'country', since, today, 25),
    breakdown(env, 'pageview', 'device', since, today, 10),
    breakdown(env, 'pageview', 'browser', since, today, 10),
    breakdown(env, 'pageview', 'os', since, today, 10),
    breakdown(env, 'line_fail', 'line', since, today, 15),
    breakdown(env, 'play', 'line', since, today, 15),
    qAll<{ metric: string; n: number }>(
      env,
      `SELECT metric, SUM(n) AS n
         FROM visitor_stats_daily
        WHERE day >= ?1 AND day <= ?2 AND dimension = 'event' AND key = ''
        GROUP BY metric
        ORDER BY n DESC
        LIMIT 30`,
      [since, today]
    ),
  ]);

  const pvByDay = new Map<string, number>();
  const playByDay = new Map<string, number>();
  for (const r of dailyEventRows) {
    const n = Number(r.n) || 0;
    if (r.metric === 'pageview') pvByDay.set(r.day, n);
    else if (r.metric === 'play') playByDay.set(r.day, n);
  }
  const uvByDay = new Map(dailyUvRows.map((r) => [r.day, Number(r.uv) || 0]));
  const series = Array.from({ length: days }, (_, i) => {
    const day = shiftDay(since, i);
    return { day, uv: uvByDay.get(day) ?? 0, pv: pvByDay.get(day) ?? 0, plays: playByDay.get(day) ?? 0 };
  });

  out.overview = {
    today: {
      uv: uvByDay.get(today) ?? 0,
      pv: pvByDay.get(today) ?? 0,
      plays: playByDay.get(today) ?? 0,
    },
    range: {
      uv: range.uv,
      pv: range.pv,
      plays: range.plays,
      searches: range.searches,
      searchEmpty: range.searchEmpty,
      favAdds: range.favAdds,
      lineFails: range.lineFails,
      events: range.events,
    },
    prev: { uv: prev.uv, pv: prev.pv, plays: prev.plays },
  };
  out.series = series;
  out.pages = pages;
  out.sections = sections;
  out.titles = titles;
  out.searches = searches;
  out.searchEmpty = searchEmpty;
  out.countries = countries;
  out.devices = devices;
  out.browsers = browsers;
  out.os = os;
  out.linesFail = linesFail;
  out.linesPlay = linesPlay;
  out.events = eventRows.map((r) => ({ key: String(r.metric), n: Number(r.n) || 0 }));

  return Response.json(out, { headers: { 'cache-control': 'private, no-store' } });
});
