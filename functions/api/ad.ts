/**
 * 廣告成效寫入（M0 量度，2026-12-19）
 *
 *   POST /api/ad  { slot, ev, slug? }
 *   slot  版位：homeTop / watchSide / watchBelow / watchSide2
 *   ev    imp（曝光）／click（撳）
 *
 * 每日累加 + 同 visitor 去重：
 *  - 曝光每 session 每 slot 只記一次（前端自己控制，呢邊再做多層保險）
 *  - 用 hash(ip + day + slot + ev) 做去重鍵，唔存 raw IP
 *
 * 只記「有 D1、表存在」嘅情況，失敗一律靜靜回 204，唔會拖慢頁面。
 */
import { checkRateLimit } from '../_rate';

interface Env {
  DB: D1Database;
}

const SLOTS = new Set(['homeTop', 'watchSide', 'watchSide2', 'watchBelow', 'vpnHint']);
const EVENTS = new Set(['imp', 'click']);

const CORS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'POST,OPTIONS',
};

export const onRequestOptions = async () => new Response(null, { status: 204, headers: CORS });

/** 短 hash：IP + 日 + 版位 + 事件 → 同一個人同一日同一版位只算一次曝光 */
async function dedupeKey(ip: string, day: string, slot: string, ev: string) {
  const data = new TextEncoder().encode(`${ip}|${day}|${slot}|${ev}`);
  const digest = await crypto.subtle.digest('SHA-1', data);
  return [...new Uint8Array(digest)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.DB) return new Response(null, { status: 204, headers: CORS });

  const rl = await checkRateLimit(request, env, 'ad', 60, 60);
  if (!rl.ok) {
    return Response.json(
      { ok: false, error: 'rate_limited' },
      { status: 429, headers: { ...CORS, 'retry-after': String(rl.retryAfter), 'cache-control': 'no-store' } }
    );
  }

  let slot = '';
  let ev = '';
  try {
    const body = (await request.json()) as { slot?: string; ev?: string };
    slot = String(body.slot ?? '').slice(0, 20);
    ev = String(body.ev ?? '').slice(0, 6);
  } catch {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (!SLOTS.has(slot) || !EVENTS.has(ev)) return new Response(null, { status: 204, headers: CORS });

  const ip = request.headers.get('cf-connecting-ip') ?? '0';
  const day = new Date().toISOString().slice(0, 10);

  try {
    // 曝光去重：同 IP 同 slot 同日只算一次；click 唔去重（同一個人可以撳幾次都係真興趣）
    if (ev === 'imp') {
      const key = `ad:${await dedupeKey(ip, day, slot, ev)}`;
      const seen = await env.DB.prepare('SELECT 1 AS hit FROM dedupe WHERE key = ?1').bind(key).first();
      if (seen) return new Response(null, { status: 204, headers: CORS });
      await env.DB.batch([
        env.DB.prepare('INSERT OR REPLACE INTO dedupe (key, at) VALUES (?1, ?2)').bind(key, Date.now()),
        env.DB.prepare(
          `INSERT INTO ad_daily (day, slot, event, n) VALUES (?1, ?2, ?3, 1)
           ON CONFLICT (day, slot, event) DO UPDATE SET n = n + 1`
        ).bind(day, slot, ev),
      ]);
    } else {
      await env.DB.prepare(
        `INSERT INTO ad_daily (day, slot, event, n) VALUES (?1, ?2, ?3, 1)
         ON CONFLICT (day, slot, event) DO UPDATE SET n = n + 1`
      )
        .bind(day, slot, ev)
        .run();
    }
  } catch {
    // 表未建好都唔好 500
  }

  return new Response(null, { status: 204, headers: CORS });
};
