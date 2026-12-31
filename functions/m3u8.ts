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
import { assertSafeUrl, fetchWithRedirects, parseAllowHosts, type FetchInit } from './_guard';

interface Env {
  ALLOW_HOSTS?: string;
}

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
 *   xluuss / jisuzyv (極速) → proxy 對部分片 444；Player 已改 vv.jisuzyv.com 直連 playlist 優先，TS p.jisuts.com 直連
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
  // 巨量 jimaoys94.com 2026-12-31 起全部 playback 回 403 access_denied（4,852 條線受影響）；
  // 同一 playback path 喺 jimaoys92.com／88／90／96 全部 200，改行 92 鏡像
  { match: 'jimaoys94.com', host: 'jimaoys92.com' },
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

/**
 * 已驗 CORS／Range 直連嘅 TS host（2026-12-30 實測 206 + ACAO *，唔使帶原站 Referer）。
 * 只影響 m3u8 入面嘅 TS 分段／fMP4；playlist 本身、key／init URI 一樣經 /m3u8 proxy。
 * 加新 host 前先用 `node scripts/check-direct-ts.mjs` 驗過；Player 亦可以用 `&ts=proxy` 強制回首 proxy。
 */
const DIRECT_TS_PATTERNS: RegExp[] = [
  /(^|\.)bfikuncdn\.com$/i, // iKun
  /(^|\.)lzcdn\d+\.com$/i, // 量子／藍奏系
  /(^|\.)lz-cdn\d+\.com$/i,
  /(^|\.)ryiplay\d+\.com$/i, // 如意
  /(^|\.)ryplay\d+\.com$/i,
  /^gs\.gszyi\.com$/i, // 光速
  /(^|\.)baisiweiting\.com$/i, // 虎牙 CDN
  /(^|\.)jisuts\.com$/i, // 極速 jisu（m3u8 由 Player 直連，TS 同樣 CORS * / 206）
  /^v\.fengbao15\.com$/i, // 巨量部分片（如《新聊齋》《豆腐媽媽》）segment；CF proxy 404、browser 直連 206 + ACAO *
  /(^|\.)wujintsbf\.com$/i, // 無盡 gghhij CDN 嘅 segment host（直連 CORS 限我們 origin，Range 206）
  /(^|\.)(?:[^.]*yzzy[^.]*|yyzy[^.]*|high\d+-playback|power34play|vvvip-plays\d+|vipzyk-video)\./i, // 1080zyk segments
  /(^|\.)(?:[^.]+\.)?(?:lzcdn\d*|lzcdnv\d+|lzcdn\d+v\d+|cdnlz\d+|lz-cdn\d*|lzfile\d+|lzv\d+|lfthirtytwo|lz15uu)\.com$/i, // lzm3u8 segments
  /(^|\.)(?:[^.]+\.)?(?:rstu6|tscjzy)\.com$/i, // snm3u8（索尼）segments（tscjzy CORS 限我們 origin）
  /(^|\.)(?:[^.]+\.)?(?:ddbbffcdn|rrcdnbf\d+|bfllvip|baofeng\d+|bfeng\d+|b8bf|fengbao\d+)\.com$/i, // bfzym3u8 segments
  /(^|\.)[^.]*bvvv[^.]*\.com$/i, // bfzym3u8 bvvv CDN segments
  /(^|\.)(?:[^.]+\.)?(?:hhwenjian|xlzyd)\.com$/i, // hhyun／subyun segment hosts
];

function isDirectTsHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return DIRECT_TS_PATTERNS.some((re) => re.test(h));
}

const enc = (u: string) => encodeURIComponent(u);
const proxied = (u: string, proxySegments = false) =>
  `/m3u8?u=${enc(u)}${proxySegments ? '&ts=proxy' : ''}`;

function guard(raw: string, env: Env): URL {
  return assertSafeUrl(raw, parseAllowHosts(env.ALLOW_HOSTS));
}

/** 改寫 m3u8：URI="..." 同所有非註解行（分包 / key / init）
 *  - 子 playlist（.m3u8）一律留 proxy，並保留 ts=proxy，令 fallback 一層層生效
 *  - TS/fMP4 分段：whitelist host + 冇 ts=proxy → 直接絕對 URL，否則 /m3u8 proxy */
function rewrite(text: string, base: string, directTs = true, proxySegments = false): string {
  return text
    .replace(/URI="([^"]+)"/g, (_m, uri: string) => {
      try {
        return `URI="${proxied(new URL(uri, base).href, proxySegments)}"`;
      } catch {
        return `URI="${uri}"`;
      }
    })
    .split('\n')
    .map((line) => {
      const l = line.trim();
      if (!l || l.startsWith('#')) return line;
      try {
        const abs = new URL(l, base);
        const isNestedPlaylist = /\.m3u8?$/i.test(abs.pathname);
        if (!isNestedPlaylist && directTs && !proxySegments && isDirectTsHost(abs.hostname)) return abs.href;
        return proxied(abs.href, proxySegments);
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
  const forceProxySegments = url.searchParams.get('ts') === 'proxy';
  const cache = (caches as unknown as { default: Cache }).default;
  // ⚠️ fragment（#）唔可靠／容易撞 key；用 query 區分 direct vs ts=proxy 同 range
  const cacheUrl = new URL(target.href);
  cacheUrl.searchParams.set('__m3u8_variant', forceProxySegments ? 'tsproxy' : 'direct');
  if (range) cacheUrl.searchParams.set('__m3u8_range', range);
  const cacheKey = new Request(cacheUrl.href, { method: 'GET' });

  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  let up: Response;
  let finalUrl = target;
  try {
    const spoof = spoofFor(target);
    const allow = parseAllowHosts(env.ALLOW_HOSTS);
    const tryFetch = (ref: string) =>
      fetchWithRedirects(
        target.href,
        {
          method: head ? 'HEAD' : 'GET',
          headers: {
            Referer: ref,
            Origin: new URL(ref).origin,
            'User-Agent': spoof.ua ?? request.headers.get('user-agent') ?? 'Mozilla/5.0',
            Accept: '*/*',
            ...(range ? { Range: range } : {}),
          },
          cf: {
            cacheEverything: true,
            cacheTtlByStatus: { '200-299': 3600, '301-302': 60, '404': 30, '500-599': 10 },
          },
        } as FetchInit,
        allow
      );

    let out = await tryFetch(spoof.referer);

    // 播放列表子檔有時校「播放頁 referer」更嚴：403 就用 target 目錄／上層 URL 再試一次
    if (out.res.status === 403) {
      const alt = new URL('.', target.href).href;
      try {
        const retry = await tryFetch(alt);
        if (retry.res.ok || retry.res.status === 206) out = retry;
      } catch {}
    }
    up = out.res;
    finalUrl = out.url;
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === 'private host' || msg === 'host not allowed' || msg === 'protocol' || msg === 'bad url') {
      return new Response(`bad target: ${msg}`, { status: 400, headers: CORS });
    }
    return new Response('upstream error', { status: 502, headers: CORS });
  }

  if (!up.ok && up.status !== 206) {
    return new Response(`upstream ${up.status}`, { status: up.status, headers: CORS });
  }

  const type = up.headers.get('content-type') ?? '';
  const looksPlaylist = type.includes('mpegurl') || /\.m3u8?($|\?)/i.test(target.pathname + target.search);

  const headers: Record<string, string> = { ...CORS };

  if (looksPlaylist) {
    const text = head ? '' : rewrite(await up.text(), finalUrl.href, !forceProxySegments, forceProxySegments);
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
