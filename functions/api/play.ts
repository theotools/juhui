/**
 * 播放量記錄（D1）
 * 同一 IP + 同一部片 + 同一小時只記一次，防刷。
 */
import { checkRateLimit } from '../_rate';

interface Env {
  DB: D1Database;
}

const CORS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'POST,OPTIONS',
};

export const onRequestOptions = async () => new Response(null, { status: 204, headers: CORS });

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.DB) return new Response(null, { status: 204, headers: CORS });

  const rl = await checkRateLimit(request, env, 'play', 60, 60);
  if (!rl.ok) {
    return Response.json(
      { ok: false, error: 'rate_limited' },
      { status: 429, headers: { ...CORS, 'retry-after': String(rl.retryAfter), 'cache-control': 'no-store' } }
    );
  }

  let slug = '';
  let ep = 1;
  try {
    const body = (await request.json()) as { slug?: string; ep?: number };
    slug = String(body.slug ?? '').slice(0, 80);
    ep = Math.max(1, Math.min(9999, Number(body.ep) || 1));
  } catch {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (!slug) return new Response(null, { status: 204, headers: CORS });

  const ip = request.headers.get('cf-connecting-ip') ?? '0';
  const bucket = Math.floor(Date.now() / 3_600_000);
  const dk = `${ip}:${slug}:${bucket}`;
  const day = new Date().toISOString().slice(0, 10);

  try {
    const seen = await env.DB.prepare('SELECT 1 AS hit FROM dedupe WHERE key = ?1').bind(dk).first();
    if (seen) return new Response(null, { status: 204, headers: CORS });

    await env.DB.batch([
      env.DB.prepare('INSERT OR REPLACE INTO dedupe (key, at) VALUES (?1, ?2)').bind(dk, Date.now()),
      env.DB.prepare(
        `INSERT INTO plays (slug, ep, day, n) VALUES (?1, ?2, ?3, 1)
         ON CONFLICT (slug, ep, day) DO UPDATE SET n = n + 1`
      ).bind(slug, ep, day),
    ]);
  } catch {
    // 表未建好都唔好爆 500
  }

  return new Response(null, { status: 204, headers: CORS });
};
