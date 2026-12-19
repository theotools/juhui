/**
 * 極簡事件上報 → Analytics Engine
 * 前端 src/lib/track.ts 會 sendBeacon 過嚟。
 */
interface Env {
  ANALYTICS?: AnalyticsEngineDataset;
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(null, { status: 400, headers: CORS });
  }

  if (!env.ANALYTICS) return new Response(null, { status: 204, headers: CORS });

  const items = Array.isArray(body) ? body : [body];

  for (const raw of items.slice(0, 20)) {
    const it = raw as { e?: string; u?: string; r?: string; p?: Record<string, unknown> };
    const e = String(it.e ?? '').slice(0, 32);
    if (!ALLOWED.has(e)) continue;

    const p = it.p ?? {};
    env.ANALYTICS.writeDataPoint({
      indexes: [e],
      blobs: [
        e,
        String(it.u ?? '/').slice(0, 120),
        String(it.r ?? '').slice(0, 80),
        String(p.slug ?? '').slice(0, 60),
        String(p.line ?? '').slice(0, 40),
        String(p.q ?? '').slice(0, 60),
      ],
      doubles: [Number(p.ms ?? 0), Number(p.pos ?? 0)],
    });
  }

  return new Response(null, { status: 204, headers: CORS });
};
