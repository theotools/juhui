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

/**
 * 每個 CDN host 嘅防盜鏈偽裝表
 * =========================================================
 * 採集源嘅 m3u8 CDN 會校 Referer，用錯就 403/444。
 * 而家 proxy 用「同源 origin」做 Referer，但唔少源要「官網播放頁」先放行。
 *
 * 邊行填咩：host 匹配由上至下 first-match（endsWith 精確域＋子域）；
 * referer 要帶埋路徑都得（例如播放頁格式）；UA 可以覆蓋默認。
 *
 * 實測紀錄（2026-12）：
 *   ffzy-bofang / ffzy-play 系列 → 要 www.ffzyplay.com（200 OK 實測）
 *   rstu6.com (索尼 4K) → 官網全套 referer 都 403，疑似 IP 白名單，先記低
 *   fengbao14 / bvvvvvvvvv1f / ddbbffcdn (暴風) → 直鏈已 404（鏈接過期）
 *   xluuss / jisuzyv (極速) → 444，疑 IP 白名單
 *   ppqrrs.com (無盡) → 403
 *   bfikuncdn (iKun) → 唔設防，直連就得（proxy 冇必要過）
 */
type Spoof = { match: string; referer: string; ua?: string };
const SPOOF: Spoof[] = [
  // 非凡資源各 CDN — 實測 www.ffzyplay.com referer 由 403 變 200
  { match: 'ffzy-bofang.com', referer: 'https://www.ffzyplay.com/' },
  { match: 'ffzy-online', referer: 'https://www.ffzyplay.com/' },
  { match: 'ffzyplay.com', referer: 'https://www.ffzyplay.com/' },
  { match: 'ffzy-plays.com', referer: 'https://www.ffzyplay.com/' },
  // 索尼 4K（rstu6）— proxy 出口 IP 已解鎖（403→200 實測），referer 同步補上
  { match: 'rstu6.com', referer: 'https://suonizy.com/' },
  // 無盡資源（ppqrrs）— CF 出口對「子播放列表 path」會 403（master 就過），
  // 改行佢嘅鏡像域 adfg8.vip（見下面 MIRRORS），referer 照帶
  { match: 'ppqrrs.com', referer: 'https://wujinzy.com/' },
  // 電影天堂 — 官網域名
  { match: 'dyttzyv.com', referer: 'https://www.dyttzyv.com/' },
  { match: 'dytt-kan.com', referer: 'https://www.dyttzyv.com/' },
  { match: 'dytt-cinema.com', referer: 'https://www.dyttzyv.com/' },
  { match: 'dytt-cine.com', referer: 'https://www.dyttzyv.com/' },
  // 暴風資源
  { match: 'fengbao', referer: 'https://bfzy.tv/' },
  { match: 'bvvvvvvvvv1f.com', referer: 'https://bfzy.tv/' },
  { match: 'ddbbffcdn.com', referer: 'https://bfzy.tv/' },
  // 量子／藍奏系
  { match: 'lz-cdn', referer: 'https://lziapi.com/' },
  { match: 'lzcdn', referer: 'https://lziapi.com/' },
  { match: 'lfthirtytwo.com', referer: 'https://lziapi.com/' },
  // iKun — 唔設防，但保險都帶返官域
  { match: 'bfikuncdn.com', referer: 'https://ikunzyapi.com/' },
];

/** 幫 target URL 揾對應嘅偽裝設定（first-match endsWith） */
function spoofFor(target: URL): { referer: string; ua?: string } {
  const h = target.hostname.toLowerCase();
  for (const s of SPOOF) {
    if (h === s.match || h.endsWith(`.${s.match}`)) {
      return { referer: s.referer, ua: s.ua };
    }
  }
  // 冇配對就用舊邏輯：同源 origin
  return { referer: `${target.origin}/` };
}

/** 部分源對 CF 出口封「子 path」但鏡像域全通 — 呢啲 host 改行鏡像 */
const MIRRORS: { match: string; host: string }[] = [
  // 無盡 ppqrrs.com → adfg8.vip（2026-12-08 實測：sub playlist 由 403 變 200）
  { match: 'ppqrrs.com', host: 'adfg8.vip' },
];

/** 將 target 改寫做鏡像域（有的話） */
function mirrorOf(u: URL): URL {
  for (const m of MIRRORS) {
    if (u.hostname === m.match || u.hostname.endsWith(`.${m.match}`)) {
      const mu = new URL(u.href);
      // v11.ppqrrs.com → v11.adfg8.vip（保留子域前綴）
      const prefix = u.hostname.slice(0, u.hostname.length - m.match.length);
      mu.hostname = prefix + m.host;
      return mu;
    }
  }
  return u;
}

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
    target = mirrorOf(guard(src, env));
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
    const spoof = spoofFor(target);
    const tryFetch = (ref: string) =>
      fetch(target.href, {
        method: head ? 'HEAD' : 'GET',
        headers: {
          Referer: ref,
          Origin: new URL(ref).origin,
          'User-Agent': spoof.ua ?? request.headers.get('user-agent') ?? 'Mozilla/5.0',
          Accept: '*/*',
          ...(range ? { Range: range } : {}),
        },
        redirect: 'follow',
        cf: {
          cacheEverything: true,
          cacheTtlByStatus: { '200-299': 3600, '301-302': 60, '404': 30, '500-599': 10 },
        },
      } as RequestInit);

    up = await tryFetch(spoof.referer);

    // 播放列表子檔有時校「播放頁 referer」更嚴：403 就用 target 目錄／上層 URL 再試一次
    if (up.status === 403) {
      const alt = new URL('.', target.href).href;
      try {
        const retry = await tryFetch(alt);
        if (retry.ok || retry.status === 206) up = retry;
      } catch {}
    }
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
    // VOD playlist 唔會變（個檔係靜態清單）— cache 5 分鐘＋SWR，
    // 免得同一部片每個用戶每次播都打 Functions（quota 同速度都好）
    headers['cache-control'] = 'public, max-age=300, stale-while-revalidate=3600';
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
  // ⚠️ cache.put 唔收 206 Partial Content（miniflare 直接 throw 變 500）—
  // 部分源對無 Range 請求都會回 206，所以嚴格限 status===200 先寫入 cache
  if (!head && up.status === 200) {
    await cache.put(cacheKey, res.clone());
  }
  return res;
}
