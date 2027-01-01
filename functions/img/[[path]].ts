/**
 * 海報 / 圖片代理
 *
 *   /img/tmdb/w342/abc.jpg   → https://image.tmdb.org/t/p/w342/abc.jpg
 *   /img/ext?u=https://...   → 任意來源（帶 Referer，繞防盜鏈）
 *   /img?k=posters/x.jpg&w=  → R2（有 binding 時）＋可選 WebP 轉檔
 */
import { assertSafeUrl, fetchWithRedirects, parseAllowHosts } from '../_guard';

interface Env {
  POSTERS?: R2Bucket;
  TMDB_BASE?: string;
  PUBLIC_R2_BASE?: string;
  ALLOW_HOSTS?: string;
}

const CORS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,HEAD,OPTIONS',
};

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

const WIDTHS = [185, 342, 500, 780, 1280];

export const onRequestOptions = async () => new Response(null, { status: 204, headers: CORS });

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const path = url.pathname;
  const cache = (caches as unknown as { default: Cache }).default;

  /* ---------- 1. TMDB 路徑 ---------- */
  const allow = parseAllowHosts(env.ALLOW_HOSTS);

  if (path.startsWith('/img/tmdb/')) {
    const rest = path.slice('/img/tmdb/'.length); // w342/abc.jpg
    if (!rest || rest.includes('..')) return new Response('bad path', { status: 400, headers: CORS });
    const base = env.TMDB_BASE ?? 'https://image.tmdb.org/t/p';
    return proxyImage(`${base}/${rest}`, cache, request, allow);
  }

  /* ---------- 2. 外部來源 ---------- */
  if (path === '/img/ext' || path === '/img/ext/') {
    const raw = url.searchParams.get('u');
    if (!raw) return new Response('missing ?u=', { status: 400, headers: CORS });
    try {
      const t = assertSafeUrl(raw, allow);
      // 可選 ?w=342 → Cloudflare Image Resizing（未啟用時上游照回原圖，快取 key 會分清）
      const width = url.searchParams.get('w') ? pickWidth(url.searchParams.get('w')) : undefined;
      return proxyImage(t.href, cache, request, allow, width);
    } catch (e) {
      return new Response(`bad url: ${(e as Error).message}`, { status: 400, headers: CORS });
    }
  }

  /* ---------- 3. R2 ---------- */
  if (path === '/img' || path === '/img/') {
    const key = url.searchParams.get('k');
    if (!key || key.includes('..')) return new Response('missing ?k=', { status: 400, headers: CORS });

    const width = pickWidth(url.searchParams.get('w'));

    // 冇 R2 binding 但有公開網域 → 直接反代
    if (!env.POSTERS) {
      if (!env.PUBLIC_R2_BASE) return new Response('no R2', { status: 404, headers: CORS });
      return proxyImage(`${env.PUBLIC_R2_BASE.replace(/\/$/, '')}/${key}`, cache, request, allow, width);
    }

    const obj = await env.POSTERS.get(key);
    if (!obj) return new Response('not found', { status: 404, headers: CORS });

    const accept = request.headers.get('accept') ?? '';
    const format = accept.includes('image/avif') ? 'avif' : accept.includes('image/webp') ? 'webp' : 'auto';
    const etag = `${obj.httpEtag}-${width}-${format}`;

    const baseHeaders: Record<string, string> = {
      ...CORS,
      'cache-control': 'public, max-age=31536000, immutable',
      vary: 'Accept',
      etag,
    };

    if (request.headers.get('if-none-match') === etag) {
      return new Response(null, { status: 304, headers: baseHeaders });
    }

    const type = obj.httpMetadata?.contentType ?? 'image/jpeg';
    if ((type === 'image/webp' && width >= 780) || format === 'auto') {
      return new Response(obj.body, { headers: { ...baseHeaders, 'content-type': type } });
    }

    // 有 Image Resizing 權限就會轉檔；冇就 fallback 原圖
    try {
      const pub = (env.PUBLIC_R2_BASE ?? '').replace(/\/$/, '');
      if (!pub) throw new Error('no base');
      const res = await fetch(`${pub}/${key}`, {
        cf: { image: { width, quality: 78, format, fit: 'cover', metadata: 'none' } },
      } as RequestInit);
      if (!res.ok) throw new Error(String(res.status));
      return new Response(res.body, {
        headers: { ...baseHeaders, 'content-type': res.headers.get('content-type') ?? 'image/webp' },
      });
    } catch {
      return new Response(obj.body, { headers: { ...baseHeaders, 'content-type': type } });
    }
  }

  return new Response('not found', { status: 404, headers: CORS });
};

function pickWidth(v: string | null): number {
  const n = Math.min(1600, Math.max(100, Number(v) || 342));
  return WIDTHS.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
}

async function proxyImage(
  src: string,
  cache: Cache,
  request: Request,
  allowHosts: string[] = [],
  width?: number
): Promise<Response> {
  const range = request.headers.get('range') ?? '';
  const key = new Request(`${src}#${range}#${width ?? 0}`, { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;

  const fetchUp = (useResize: boolean) =>
    fetchWithRedirects(
      src,
      {
        headers: {
          Referer: `${new URL(src).origin}/`,
          'User-Agent': 'Mozilla/5.0',
          Accept: 'image/avif,image/webp,image/*,*/*;q=0.8',
          ...(range ? { Range: range } : {}),
        },
        cf: {
          cacheEverything: true,
          ...(useResize && width ? { image: { width, quality: 78, format: 'auto', fit: 'cover', metadata: 'none' } } : {}),
        },
      } as RequestInit,
      allowHosts
    );

  let up: Response | null = null;
  try {
    const out = await fetchUp(!!width);
    up = out.res;
    if (width && !up.ok && up.status !== 206) {
      try {
        await up.body?.cancel();
      } catch {}
      up = (await fetchUp(false)).res;
    }
  } catch (e) {
    if (width) {
      try {
        up = (await fetchUp(false)).res;
      } catch (e2) {
        const msg = (e2 as Error).message;
        if (msg === 'private host' || msg === 'host not allowed' || msg === 'protocol' || msg === 'bad url') {
          return new Response(`bad url: ${msg}`, { status: 400, headers: CORS });
        }
        return new Response('upstream error', { status: 502, headers: CORS });
      }
    } else {
      const msg = (e as Error).message;
      if (msg === 'private host' || msg === 'host not allowed' || msg === 'protocol' || msg === 'bad url') {
        return new Response(`bad url: ${msg}`, { status: 400, headers: CORS });
      }
      return new Response('upstream error', { status: 502, headers: CORS });
    }
  }
  if (!up) return new Response('upstream error', { status: 502, headers: CORS });

  if (!up.ok && up.status !== 206) {
    return new Response(`upstream ${up.status}`, { status: up.status, headers: CORS });
  }

  const type = up.headers.get('content-type') ?? '';
  const cleanType = type.split(';')[0].trim().toLowerCase();
  if (cleanType && !cleanType.startsWith('image/') && cleanType !== 'application/octet-stream') {
    try {
      await up.body?.cancel();
    } catch {}
    return new Response('upstream is not an image', { status: 415, headers: CORS });
  }
  const len = Number(up.headers.get('content-length') ?? 0);
  if (Number.isFinite(len) && len > MAX_IMAGE_BYTES) {
    try {
      await up.body?.cancel();
    } catch {}
    return new Response('image too large', { status: 413, headers: CORS });
  }

  const headers: Record<string, string> = {
    ...CORS,
    'content-type': cleanType || 'image/jpeg',
    'cache-control': 'public, max-age=604800, stale-while-revalidate=86400',
    vary: 'Accept',
  };
  const etag = up.headers.get('etag');
  if (etag) headers.etag = etag;

  const res = new Response(up.body, { status: up.status, headers });
  if (up.status === 200 || up.status === 206) await cache.put(key, res.clone());
  return res;
}
