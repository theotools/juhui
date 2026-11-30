/**
 * m3u8 / TS 分段代理（Cloudflare Pages Function）
 *
 * 為咩要代理：
 *  1. 採集站有防盜鏈（Referer/Origin 檢查），直連 403
 *  2. m3u8 內部的 .ts / key / init segment 係相對路徑
 *  3. 需要 CORS 與邊緣快取
 *
 * SSRF 防護：擋私有 IP、可選 host 白名單。
 */
interface Env {
  ALLOW_HOSTS?: string;
}

const PRIVATE = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^0\./,
  /^\[?::1\]?$/,
  /\.local$/i,
];

const M3U8 = 'application/vnd.apple.mpegurl';
const CORS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'range,content-type,if-none-match',
  'access-control-allow-methods': 'GET,HEAD,OPTIONS',
  'access-control-expose-headers': 'content-length,content-range,accept-ranges,etag',
};

const enc = (u: string) => encodeURIComponent(u);
const proxied = (u: string) => `/m3u8?u=${enc(u)}`;

function guard(raw: string, env: Env): URL {
  const u = new URL(raw);
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('protocol');
  if (PRIVATE.some((re) => re.test(u.hostname))) throw new Error('private host');

  const allow = String(env.ALLOW_HOSTS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (allow.length) {
    const h = u.hostname.toLowerCase();
    if (!allow.some((a) => h === a || h.endsWith(`.${a}`))) throw new Error('host not allowed');
  }
  return u;
}

/** 改寫 m3u8：URI="..." 同所有非註解行（分包 / key / init） */
function rewrite(text: string, base: string): string {
  return text
    .replace(/URI="([^"]+)"/g, (_m, uri: string) => {
      try {
        return `URI="${proxied(new URL(uri, base).href)}"`;
      } catch {
        return `URI="${uri}"`;
      }
    })
    .split('\n')
    .map((line) => {
      const l = line.trim();
      if (!l || l.startsWith('#')) return line;
      try {
        return proxied(new URL(l, base).href);
      } catch {
        return line;
      }
    })
    .join('\n');
}

export const onRequestOptions: PagesFunction<Env> = async () => new Response(null, { status: 204, headers: CORS });

export const onRequestHead: PagesFunction<Env> = async (ctx) => handle(ctx, true);

export const onRequestGet: PagesFunction<Env> = async (ctx) => handle(ctx, false);

async function handle({ request, env }: Parameters<PagesFunction<Env>>[0], head: boolean): Promise<Response> {
  const url = new URL(request.url);
  const src = url.searchParams.get('u');
  if (!src) return new Response('missing ?u=', { status: 400, headers: CORS });

  let target: URL;
  try {
    target = guard(src, env);
  } catch (e) {
    return new Response(`bad target: ${(e as Error).message}`, { status: 400, headers: CORS });
  }

  const range = request.headers.get('range') ?? '';
  const cache = (caches as unknown as { default: Cache }).default;
  const cacheKey = new Request(`${target.href}#${range}`, { method: 'GET' });

  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  let up: Response;
  try {
    up = await fetch(target.href, {
      method: head ? 'HEAD' : 'GET',
      headers: {
        Referer: `${target.origin}/`,
        Origin: target.origin,
        'User-Agent': request.headers.get('user-agent') ?? 'Mozilla/5.0',
        Accept: '*/*',
        ...(range ? { Range: range } : {}),
      },
      redirect: 'follow',
      cf: {
        cacheEverything: true,
        cacheTtlByStatus: { '200-299': 3600, '301-302': 60, '404': 30, '500-599': 10 },
      },
    } as RequestInit);
  } catch {
    return new Response('upstream error', { status: 502, headers: CORS });
  }

  if (!up.ok && up.status !== 206) {
    return new Response(`upstream ${up.status}`, { status: up.status, headers: CORS });
  }

  const type = up.headers.get('content-type') ?? '';
  const looksPlaylist = type.includes('mpegurl') || /\.m3u8?($|\?)/i.test(target.pathname + target.search);

  const headers: Record<string, string> = { ...CORS };

  if (looksPlaylist) {
    const text = head ? '' : rewrite(await up.text(), target.href);
    headers['content-type'] = M3U8;
    headers['cache-control'] = 'public, max-age=15';
    if (head) headers['content-length'] = up.headers.get('content-length') ?? '0';

    const res = new Response(head ? null : text, { status: up.status, headers });
    if (!head) await cache.put(cacheKey, res.clone());
    return res;
  }

  headers['content-type'] = type || 'application/octet-stream';
  headers['cache-control'] = 'public, max-age=21600, immutable';
  for (const k of ['content-range', 'content-length', 'accept-ranges', 'etag']) {
    const v = up.headers.get(k);
    if (v) headers[k] = v;
  }

  const res = new Response(head ? null : up.body, { status: up.status, headers });
  if (!head && (!range || up.status === 200)) {
    await cache.put(cacheKey, res.clone());
  }
  return res;
}
