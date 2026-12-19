/**
 * B2B／版位查詢（M3，2026-12-20）
 *   POST /api/lead  { name, email, site?, slot?, message?, hp? }
 *
 * - hp（蜜罐）有值 = bot，靜靜回 ok 唔寫入
 * - 每人每日最多 5 條（ip_hash + day 計數）；用 dedupe 表唔存 raw IP
 * - D1 未建表／冇 DB 都回 200 { ok:true, stored:false }，唔會令表單白屏
 * - 失敗一律短訊息，唔回 stack
 */
interface Env {
  DB?: D1Database;
}

const CORS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'POST,OPTIONS',
};

export const onRequestOptions = async () => new Response(null, { status: 204, headers: CORS });

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { ...CORS, 'cache-control': 'no-store' } });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SLOTS = new Set(['', 'homeTop', 'watchSide', 'watchSide2', 'watchBelow', 'api', 'build', 'other']);

async function ipHash(ip: string, day: string) {
  const data = new TextEncoder().encode(`lead|${ip}|${day}`);
  const digest = await crypto.subtle.digest('SHA-1', data);
  return [...new Uint8Array(digest)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'bad-json' }, 400);
  }

  const str = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
  // 蜜罐：正常人見唔到，bot 會填
  if (str(body.hp, 80)) return json({ ok: true, stored: false });

  const name = str(body.name, 60);
  const email = str(body.email, 120).toLowerCase();
  const site = str(body.site, 200);
  const slot = str(body.slot, 20);
  const message = str(body.message, 1200);

  if (name.length < 1) return json({ ok: false, error: '請填稱呼' }, 400);
  if (!EMAIL_RE.test(email)) return json({ ok: false, error: 'Email 格式唔啱' }, 400);
  if (site && !/^https?:\/\/[^\s]+$/i.test(site)) return json({ ok: false, error: '網址要 https:// 開頭' }, 400);
  if (!SLOTS.has(slot)) return json({ ok: false, error: '版位選項唔啱' }, 400);
  if (message.length < 5) return json({ ok: false, error: '請寫多少少查詢內容（至少 5 個字）' }, 400);

  if (!env.DB) return json({ ok: true, stored: false, note: 'DB 未接，請直接 email ads [at] juhuitv [dot] app' });

  const ip = request.headers.get('cf-connecting-ip') ?? '0';
  const day = new Date().toISOString().slice(0, 10);
  const hash = await ipHash(ip, day);

  try {
    const cnt = await env.DB.prepare('SELECT COUNT(*) AS n FROM leads WHERE ip_hash = ?1 AND day = ?2')
      .bind(hash, day)
      .first<{ n: number }>();
    if ((cnt?.n ?? 0) >= 5) return json({ ok: false, error: '今日查詢次數已滿，聽日再試或直接 email' }, 429);

    await env.DB.prepare(
      `INSERT INTO leads (at, day, ip_hash, name, email, site, slot, message, ua)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`
    )
      .bind(
        new Date().toISOString(),
        day,
        hash,
        name,
        email,
        site || null,
        slot || null,
        message,
        str(request.headers.get('user-agent'), 200) || null
      )
      .run();
    return json({ ok: true, stored: true });
  } catch {
    // 表未建好：照回成功但講明未存，並俾 email fallback
    return json({ ok: true, stored: false, note: '暫時未能寫入，請直接 email ads [at] juhuitv [dot] app' });
  }
};
