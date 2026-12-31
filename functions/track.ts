/**
 * 極簡事件上報 → Analytics Engine ＋ D1 匿名訪客統計
 * 前端 src/lib/track.ts 會用 fetch keepalive 送嚟。
 *
 * D1：
 *  - traffic_daily：pageview／play 按 UTM／referrer 匯總（舊有 /api/traffic 用）
 *  - visitor_stats_daily：day + metric + dimension + key aggregate（新 /admin-visitors 用）
 *  - visitor_seen：每日訪客短 hash 去重（計 UV；唔存 raw IP）
 */
import { checkRateLimit } from './_rate';

interface Env {
  ANALYTICS?: AnalyticsEngineDataset;
  DB?: D1Database;
  VISITOR_SALT?: string;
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

const hktDay = () => new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10);

function parseDevice(ua: string): string {
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua)) return 'tablet';
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'mobile';
  return 'desktop';
}
function parseBrowser(ua: string): string {
  if (/Edg\/|Edge\//i.test(ua)) return 'Edge';
  if (/OPR\/|Opera/i.test(ua)) return 'Opera';
  if (/Chrome\/|CriOS/i.test(ua)) return 'Chrome';
  if (/Firefox\/|FxiOS/i.test(ua)) return 'Firefox';
  if (/Safari\//i.test(ua)) return 'Safari';
  return 'Other';
}
function parseOS(ua: string): string {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Other';
}
const sectionOf = (path: string): string => {
  if (!path || path === '/') return 'home';
  const seg = path.split('/').filter(Boolean)[0] ?? 'other';
  return seg.slice(0, 24) || 'other';
};
const cleanPath = (raw: unknown): string => {
  const p = String(raw ?? '/').split(/[?#]/)[0].trim().slice(0, 120);
  return p.startsWith('/') ? p || '/' : `/${p}`;
};

async function visitorHash(request: Request, env: Env): Promise<string> {
  const ip = request.headers.get('cf-connecting-ip') ?? '0';
  const ua = (request.headers.get('user-agent') ?? '').slice(0, 200);
  const salt = env.VISITOR_SALT || 'juhui-visitors-v1';
  const data = new TextEncoder().encode(`${salt}|${ip}|${ua}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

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
  const visitor = new Map<string, { metric: string; dimension: string; key: string; n: number }>();
  const addStat = (metric: string, dimension: string, key = '') => {
    const k = `${metric}|${dimension}|${key}`;
    const cur = visitor.get(k);
    if (cur) cur.n++;
    else if (visitor.size < 80) visitor.set(k, { metric, dimension, key: key.slice(0, 120), n: 1 });
  };

  const ua = request.headers.get('user-agent') ?? '';
  const cf = (request as Request & { cf?: { country?: string } }).cf;
  const country = String(cf?.country ?? request.headers.get('cf-ipcountry') ?? 'ZZ').toUpperCase().slice(0, 2) || 'ZZ';
  const device = parseDevice(ua);
  const browser = parseBrowser(ua);
  const os = parseOS(ua);
  let valid = 0;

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
    valid++;

    const p = (it.p ?? {}) as Record<string, unknown>;
    const a = it.a ?? {};
    const src = String(a.src ?? '').slice(0, 60);
    const med = String(a.med ?? '').slice(0, 40);
    const camp = String(a.camp ?? '').slice(0, 60);
    const cont = String(a.cont ?? '').slice(0, 60);
    const ref = String(a.ref ?? it.r ?? '').slice(0, 80);
    const path = cleanPath(it.u);
    const slug = String(p.slug ?? '').slice(0, 60);
    const line = String(p.line ?? '').slice(0, 40);

    if (env.ANALYTICS) {
      env.ANALYTICS.writeDataPoint({
        indexes: [e],
        blobs: [e, path, String(it.r ?? '').slice(0, 80), slug, line, String(p.q ?? '').slice(0, 60), src, med, camp, ref],
        doubles: [Number(p.ms ?? 0), Number(p.pos ?? 0)],
      });
    }

    // 舊有 traffic_daily：只將 pageview / play 匯總入 D1（/api/traffic 用）
    if (e === 'pageview' || e === 'play') {
      const k = [e, src, med, camp, cont, ref].join('|');
      const cur = traffic.get(k);
      if (cur) cur.n++;
      else traffic.set(k, { event: e, src, med, camp, cont, ref, n: 1 });
    }

    // 新 visitor_stats_daily：每事件總數 + 各維度
    addStat(e, 'event', '');
    if (e === 'pageview') {
      addStat('pageview', 'page', path);
      addStat('pageview', 'section', sectionOf(path));
      addStat('pageview', 'country', country);
      addStat('pageview', 'device', device);
      addStat('pageview', 'browser', browser);
      addStat('pageview', 'os', os);
    } else if (e === 'play') {
      if (slug) addStat('play', 'slug', slug);
      if (line) addStat('play', 'line', line);
    } else if (e === 'search' || e === 'search_empty') {
      const q = String(p.q ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (q) addStat(e, 'search', q);
    } else if (e === 'fav_add') {
      if (slug) addStat('fav_add', 'slug', slug);
    } else if (e === 'line_fail' || e === 'line_switch') {
      if (line) addStat(e, 'line', line);
      if (slug) addStat(e, 'slug', slug);
    } else if (e.startsWith('spin_')) {
      const kind = String(p.kind ?? '').slice(0, 24);
      if (kind) addStat(e, 'kind', kind);
      if (slug) addStat(e, 'slug', slug);
    }
  }

  if (env.DB && traffic.size) {
    try {
      const day = hktDay();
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
      // traffic_daily 未 migrate 都唔好爆 500
    }
  }

  if (env.DB && visitor.size && valid) {
    try {
      const day = hktDay();
      const stmts = [...visitor.values()].map((v) =>
        env.DB!.prepare(
          `INSERT INTO visitor_stats_daily (day, metric, dimension, key, n)
           VALUES (?1, ?2, ?3, ?4, ?5)
           ON CONFLICT(day, metric, dimension, key)
           DO UPDATE SET n = n + excluded.n`
        ).bind(day, v.metric, v.dimension, v.key, v.n)
      );
      const vh = await visitorHash(request, env);
      stmts.push(env.DB.prepare('INSERT OR IGNORE INTO visitor_seen (day, visitor_hash) VALUES (?1, ?2)').bind(day, vh));
      await env.DB.batch(stmts);

      // 偶爾清走 120 日前舊資料（保留期足夠 dashboard 90 日）
      if (Math.random() < 0.005) {
        const cutoff = new Date(Date.now() + 8 * 3_600_000 - 120 * 86_400_000).toISOString().slice(0, 10);
        await env.DB.batch([
          env.DB.prepare('DELETE FROM visitor_stats_daily WHERE day < ?1').bind(cutoff),
          env.DB.prepare('DELETE FROM visitor_seen WHERE day < ?1').bind(cutoff),
        ]).catch(() => {});
      }
    } catch {
      // 0008 未 migrate 或 visitor tables 未 ready：唔影響現有 /track
    }
  }

  return new Response(null, { status: 204, headers: CORS });
};
