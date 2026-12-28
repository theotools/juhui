/**
 * 極簡事件上報 → Analytics Engine
 * 前端 src/lib/track.ts 會 sendBeacon 過嚟。
 */
import { checkRateLimit } from './_rate';

interface Env {
  ANALYTICS?: AnalyticsEngineDataset;
  DB?: D1Database;
}

const ALLOWED = new Set([
  'pageview',
  'play',
  'line_fail',
  'line_switch',
  'search',
  'search_empty',
  'fav_add',
  'poster_error',
  // 老虎機（/spin）— 2026-12-20 Phase 1
  'spin_open',
  'spin_result',
  'spin_play',
  'spin_store',
  // 續播（怠惰）
  'auto_next',
]);

const CORS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'POST,OPTIONS',
};

export const onRequestOptions = async () => new Response(null, { status: 204, headers: CORS });

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (request.headers.get('dnt') === '1') return new Response(null, { status: 204, headers: CORS });

  const rl = await checkRateLimit(request, env, 'track', 120, 60);
  if (!rl.ok) {
    return new Response(null, { status: 429, headers: { ...CORS, 'retry-after': String(rl.retryAfter) } });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(null, { status: 400, headers: CORS });
  }

  if (!env.ANALYTICS && !env.DB) return new Response(null, { status: 204, headers: CORS });

  const items = Array.isArray(body) ? body : [body];
  const traffic = new Map<string, { event: string; src: string; med: string; camp: string; cont: string; ref: string; n: number }>();

  for (const raw of items.slice(0, 20)) {
    const it = raw as {
      e?: string;
      u?: string;
      r?: string;
      p?: Record<string, unknown>;
      a?: { src?: string; med?: string; camp?: string; cont?: string; ref?: string };
    };
    const e = String(it.e ?? '').slice(0, 32);
    if (!ALLOWED.has(e)) continue;

    const p = it.p ?? {};
    const a = it.a ?? {};
    const src = String(a.src ?? '').slice(0, 60);
    const med = String(a.med ?? '').slice(0, 40);
    const camp = String(a.camp ?? '').slice(0, 60);
    const cont = String(a.cont ?? '').slice(0, 60);
    const ref = String(a.ref ?? it.r ?? '').slice(0, 80);
    if (env.ANALYTICS) {
      env.ANALYTICS.writeDataPoint({
        indexes: [e],
        blobs: [
          e,
          String(it.u ?? '/').slice(0, 120),
          String(it.r ?? '').slice(0, 80),
          String(p.slug ?? '').slice(0, 60),
          String(p.line ?? '').slice(0, 40),
          String(p.q ?? '').slice(0, 60),
          src,
          med,
          camp,
          ref,
        ],
        doubles: [Number(p.ms ?? 0), Number(p.pos ?? 0)],
      });
    }
    // 只將 pageview / play 匯總入 D1，畀 /admin-ads 睇 UTM 來源
    if (e === 'pageview' || e === 'play') {
      const k = [e, src, med, camp, cont, ref].join('|');
      const cur = traffic.get(k);
      if (cur) cur.n++;
      else traffic.set(k, { event: e, src, med, camp, cont, ref, n: 1 });
    }
  }

  if (env.DB && traffic.size) {
    try {
      // 用香港日期分日（同本週追劇一致）
      const day = new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10);
      const stmts = [...traffic.values()].map((t) =>
        env.DB!.prepare(
          `INSERT INTO traffic_daily (day, event, src, medium, campaign, content, ref, n)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
           ON CONFLICT(day, event, src, medium, campaign, content, ref)
           DO UPDATE SET n = n + excluded.n`
        ).bind(day, t.event, t.src, t.med, t.camp, t.cont, t.ref, t.n)
      );
      await env.DB.batch(stmts);
    } catch {
      // 表未 migrate 都唔好爆 500
    }
  }

  return new Response(null, { status: 204, headers: CORS });
};
