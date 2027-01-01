/**
 * 演員人名頁（/star/<名>）— programmatic SEO
 *
 * 61k+ uniq 演員名，filmography 頁面（海報 grid ＋ 內文列表）係收錄主力：
 *   1. 讀 /lib/star-index.json（名 → chunkId）＋ /lib/star-N.json（[名, rows]）
 *   2. 拎一頁 static title 頁做殼 → replace <main> 為 filmography 內容
 *   3. 搵唔到名 → 404
 */
import staticSlugs from '../_static-slugs.json';
import { stripStaleSchema } from '../_seo';

interface Env {
  ASSETS: Fetcher;
}
/** 真 404 status（唔好直接回 ASSETS.fetch 404.html — 佢會係 200，Google 當軟 404） */
const notFound = async (env: Env): Promise<Response> => {
  const r = await env.ASSETS.fetch(new URL('https://internal/404.html'));
  return new Response(r.body, {
    status: 404,
    headers: { 'content-type': 'text/html;charset=UTF-8', 'cache-control': 'public, max-age=0, s-maxage=3600' },
  });
};


let shellCache: string | null = null;
let starIndex: Record<string, number> | null = null;
let starIndexAt = 0;
const STAR_TTL = 5 * 60_000;
const chunkCache = new Map<number, [string, Row[]][]>();

/** rows = [slug, name, year, status, poster, kind] */
type Row = [string, string, number, string, string, string];

const posterUrl = (p: string, size = 'w342') => {
  if (!p) return '/favicon.svg';
  const sizeNum = Number(size.replace('w', '')) || 342;
  if (p.startsWith('http')) return `/img/ext?u=${encodeURIComponent(p)}&w=${sizeNum}`;
  return `/img/tmdb/${size}/${p}`;
};

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const KIND_LABEL: Record<string, string> = {
  tv: '劇集',
  movie: '電影',
  short: '短劇',
  anime: '動漫',
  variety: '綜藝',
};

/** static title 頁做殼（layout header/footer/CSS 照用） */
const shell = async (env: Env): Promise<string | null> => {
  if (shellCache) return shellCache;
  // 用第一個 static watch slug 做殼（同 watch Function 一致 — /watch/ 根目錄冇 asset，會回 404）
  let first = '';
  try {
    first = staticSlugs[0] ?? '';
  } catch {}
  if (!first) return null;
  const res = await env.ASSETS.fetch(new URL(`https://internal/watch/${encodeURIComponent(first)}/`));
  if (!res.ok) return null;
  shellCache = await res.text();
  return shellCache;
};

const filmographyOf = async (env: Env, url: URL, name: string): Promise<Row[] | null> => {
  if (!starIndex || Date.now() - starIndexAt > STAR_TTL) {
    starIndexAt = Date.now();
    const res = await env.ASSETS.fetch(new URL('/lib/star-index.json', url));
    if (!res.ok) return null;
    starIndex = JSON.parse(await res.text()) as Record<string, number>;
  }
  const id = starIndex![name];
  if (id === undefined) return null;
  let rows = chunkCache.get(id);
  if (!rows) {
    const res = await env.ASSETS.fetch(new URL(`/lib/star-${id}.json`, url));
    if (!res.ok) return null;
    rows = JSON.parse(await res.text()) as [string, Row[]][];
    chunkCache.set(id, rows);
  }
  return rows.find(([n]) => n === name)?.[1] ?? null;
};

const renderMain = (name: string, rows: Row[], site: string) => {
  // 相同名排前（新片先：year 降序）
  const filmo = [...rows].sort((a, b) => (b[2] || 0) - (a[2] || 0));
  const n = filmo.length;

  const personUrl = `${site}/star/${encodeURIComponent(name)}`;
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: {
      '@type': 'Person',
      name,
      url: personUrl,
    },
  }).replace(/</g, '\\u003c');
  const bcLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '首頁', item: `${site}/` },
      { '@type': 'ListItem', position: 2, name, item: personUrl },
    ],
  }).replace(/</g, '\\u003c');

  return `
  <div class="crumb">
    <a href="/">首頁</a><span>/</span>
    <span style="color:rgba(255,255,255,.7)">${esc(name)}</span>
  </div>

  <div class="starhead">
    <h1>${esc(name)}</h1>
    <p>全站收錄 ${esc(name)} 參與演出／執導嘅作品共 ${n} 部 — 全部免費線上看。下列片單按年份排列，點海報即入詳情頁開播。</p>
  </div>

  <div class="grid stargrid">
    ${filmo
      .map(
        ([slug, tname, year, status, poster, kind]) => `<div class="card" data-year="${year || 0}">
      <a class="cardlink" href="/title/${encodeURIComponent(slug)}" aria-label="${esc(tname)}${year ? `（${year}）` : ''} — 睇詳情">
        <span class="poster-wrap">
          <span class="ph"><span class="top"><span class="kind">${KIND_LABEL[kind] ?? '剧集'}</span><span class="yr">${year || ''}</span></span><span class="tt">${esc(tname)}</span></span>
          <img src="${posterUrl(poster)}" alt="${esc(tname)}" width="342" height="513" loading="lazy" onerror="this.style.display='none'" />
          <span class="ov"><span class="badge">${esc(status)}</span><span class="t">${esc(tname)}</span><span class="r"><span>${year || ''}</span></span></span>
        </span>
        <span class="cap"><span class="n">${esc(tname)}</span><span class="y"><span>${year || ''}</span><span style="color:rgba(255,255,255,.42)">${KIND_LABEL[kind] ?? '剧集'}</span></span></span>
      </a>
    </div>`
      )
      .join('')}
  </div>

  <script type="application/ld+json">${ld}</script>
  <script type="application/ld+json">${bcLd}</script>`;
};

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;
  const name = decodeURIComponent(String(params.name ?? ''));
  const url = new URL(request.url);

  const rows = await filmographyOf(env, url, name);
  if (!rows?.length) return notFound(env);

  const s = await shell(env);
  if (!s) return notFound(env);
  const main = renderMain(name, rows, url.origin);

  // 殼係第一個 static /watch/ 頁：清走佢嘅 TVSeries／VideoObject／Breadcrumb schema，
  // 保留 WebSite／Organization，避免 43k 個 star 頁都漏出同一套無關劇集資料
  let html = stripStaleSchema(s)
    .replace(/<title>.*?<\/title>/, `<title>${esc(name)} 演過嘅戲 — 全部作品線上看 — 劇匯 JUHUI</title>`)
    .replace(
      /<meta name="description" content="[^"]*"/,
      `<meta name="description" content="${esc(name)} 參與演出／執導嘅作品共 ${rows.length} 部，全部免費高清線上看：${esc(rows.slice(0, 4).map((r) => r[1]).join('、'))} 等。"`
    )
    .replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${url.origin}/star/${encodeURIComponent(name)}"`)
    // 殼係 /watch/ 頁（本身 noindex）→ 要覆蓋返 robots；≥3 部作品先 index，2 部作品 thin 頁 noindex,follow
    .replace(
      /<meta name="robots" content="[^"]*"\s*\/?>/,
      `<meta name="robots" content="${rows.length >= 3 ? 'index,follow' : 'noindex,follow'}">`
    )
    .replace(/<main>([\s\S]*?)<\/main>/, `<main>${main}</main>`);

  return new Response(html, {
    headers: {
      'content-type': 'text/html;charset=UTF-8',
      'cache-control': 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800',
    },
  });
};
