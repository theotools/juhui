/**
 * 輕量固定窗口限流（Pages Functions）
 * - 有 D1 + rate_limit 表：跨 isolate 用 bucket（scope + IP 雜湊 + 分鐘）原子計數
 * - 冇 D1／表未 migrate／查詢失敗：退回 isolate 記憶體計數，唔會拖死 API
 * - D1 只存 IP 雜湊同窗口計數，唔存 raw IP
 */
export interface RateLimitEnv {
  DB?: D1Database;
}

export interface RateLimitResult {
  ok: boolean;
  /** 建議 Retry-After 秒數（下一個窗口） */
  retryAfter: number;
}

const encoder = new TextEncoder();
const memory = new Map<string, { start: number; n: number }>();

async function hashIp(ip: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`juhui-rl|${ip}`));
  return [...new Uint8Array(digest)]
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function memoryHit(key: string, windowStart: number, limit: number, retryAfter: number): RateLimitResult {
  const cur = memory.get(key);
  const rec = !cur || cur.start !== windowStart ? { start: windowStart, n: 0 } : cur;
  rec.n += 1;
  memory.set(key, rec);

  // 防止長期運行嘅 isolate 記憶體無限增長
  if (memory.size > 4096) {
    for (const [k, v] of memory) {
      if (v.start !== windowStart) memory.delete(k);
    }
    if (memory.size > 4096) memory.clear();
  }

  return { ok: rec.n <= limit, retryAfter };
}

export async function checkRateLimit(
  request: Request,
  env: RateLimitEnv,
  scope: string,
  limit: number,
  windowSec = 60
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowMs = Math.max(1, windowSec) * 1000;
  const bucket = Math.floor(now / windowMs);
  const windowStart = bucket * windowMs;
  const retryAfter = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));

  const ip = request.headers.get('cf-connecting-ip') ?? '0';
  const hash = await hashIp(ip);
  const key = `${scope}:${hash}:${bucket}`;

  if (env.DB) {
    try {
      const row = await env.DB.prepare(
        `INSERT INTO rate_limit (bucket, window_start, n) VALUES (?1, ?2, 1)
         ON CONFLICT(bucket) DO UPDATE SET n = n + 1
         RETURNING n`
      )
        .bind(key, windowStart)
        .first<{ n: number }>();
      const n = Number(row?.n);
      if (row && Number.isFinite(n)) {
        // 偶爾清走一日前嘅窗口，唔使長期養大張表
        if (Math.random() < 0.01) {
          await env.DB.prepare('DELETE FROM rate_limit WHERE window_start < ?1')
            .bind(now - 86_400_000)
            .run()
            .catch(() => {});
        }
        return { ok: n <= limit, retryAfter };
      }
    } catch {
      // rate_limit 未 migrate 或 D1 暫時失敗 → 用 isolate 記憶體 fallback
    }
  }

  return memoryHit(key, windowStart, limit, retryAfter);
}
