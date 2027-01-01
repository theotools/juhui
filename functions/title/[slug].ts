/**
 * 長尾 title 型詳情頁（/title/<slug>）
 *
 * 同 functions/watch/[slug].ts 完全同構（shell＋replace main），差別只係 main 內容：
 *   詳情頁冇 player — 海報＋資訊＋選集列表＋「立即播放」大掣連去 /watch/<slug>。
 * iKanPP 模式：詳情頁係 SEO 收錄主力（indexable）、播放頁 noindex。
 *
 * static /title/<slug> 只預渲染 600 部熱門（同 static watch 同批片）；
 * 其餘幾萬部打嚟呢度讀 /lib/index.json＋chunk render。
 */
import staticSlugs from '../_static-slugs.json';
import { rewriteSeoHead } from '../_seo';
import { buildEpisodeDisplays } from '../_episode-label';

interface Episode {
  n: number;
  label?: string;
  url: string;
}
interface Line {
  name: string;
  episodes: Episode[];
}
interface Title {
  slug: string;
  kind: string;
  name: string;
  nameTw?: string;
  year: number;
  rating?: number;
  status?: string;
  episodes?: number;
  genres?: string[];
  lang?: string;
  quality?: string;
  region?: string;
  poster: string;
  synopsis?: string;
  introTw?: string;
  faq?: { q: string; a: string }[];
  director?: string[];
  actors?: string[];
  lines?: Line[];
  uplog?: { d: string; s: string }[];
}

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


const KIND_LABEL: Record<string, string> = {
  tv: '劇集',
  movie: '電影',
  short: '短劇',
  anime: '動漫',
  variety: '綜藝',
};

/** module-scope cache：layout 殼 + 片庫分塊（isolate 重用） */
let shellCache: string | null = null;
let indexCache: Record<string, number> | null = null;
let indexAt = 0; // isolate 常駐會食舊版 index（sync 每2-6小時刷新）— 5 分鐘過就重讀
const INDEX_TTL = 5 * 60_000;
const chunkCache = new Map<number, Title[]>();

const posterUrl = (p: string, size = 'w342') => {
  if (!p) return '/favicon.svg';
  const sizeNum = Number(size.replace('w', '')) || 342;
  if (p.startsWith('http')) return `/img/ext?u=${encodeURIComponent(p)}&w=${sizeNum}`;
  return `/img/tmdb/${size}/${p}`;
};

/** static title 頁做殼 — 沿用 watch 頁殼（module script 已由殼抽出，replace main 之後補返） */
let moduleScripts: string[] = [];
const shell = async (env: Env): Promise<string | null> => {
  if (shellCache) return shellCache;
  const first = staticSlugs[0];
  if (!first) return null;
  const res = await env.ASSETS.fetch(new URL(`https://internal/title/${first}/`));
  if (!res.ok) {
    // static title 頁未 build（舊部署）→ 退返用 watch 殼，照 render 詳情內容
    const w = await env.ASSETS.fetch(new URL(`https://internal/watch/${first}/`));
    if (!w.ok) return null;
    const html = await w.text();
    moduleScripts = [...html.matchAll(/<script type="module"[^>]*src="(\/_astro\/[^"]+\.js)"/g)].map((m) => m[1]);
    shellCache = html;
    return shellCache;
  }
  const html = await res.text();
  // 詳情頁殼唔會有 Player module script（Player 冇喺 title 頁用），但補抽機制照留 — 將來加組件唔怕剝走
  moduleScripts = [...html.matchAll(/<script type="module"[^>]*src="(\/_astro\/[^"]+\.js)"/g)].map((m) => m[1]);
  shellCache = html;
  return shellCache;
};

const chunkOf = async (env: Env, url: URL, slug: string): Promise<Title | null> => {
  if (!indexCache || Date.now() - indexAt > INDEX_TTL) {
    indexAt = Date.now();
    const res = await env.ASSETS.fetch(new URL('/lib/index.json', url));
    if (!res.ok) return null;
    indexCache = JSON.parse(await res.text()) as Record<string, number>;
  }
  const id = indexCache[slug];
  if (id === undefined) return null;
  let rows = chunkCache.get(id);
  if (!rows) {
    const res = await env.ASSETS.fetch(new URL(`/lib/chunk-${id}.json`, url));
    if (!res.ok) return null;
    rows = JSON.parse(await res.text()) as Title[];
    chunkCache.set(id, rows);
  }
  return rows.find((t) => t.slug === slug) ?? null;
};

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** 相關推薦：同 static 版一致嘅評分（同題材 3／同地區 2／同年 1／同 kind 1，只留 ≥2 分）。
 *  以前係「同一分塊內同 kind 頭 12 部」，同/唔同片都會推到一樣。 */
const relName = (n: string) =>
  String(n ?? '').replace(/[-·]?(粤语|粤語|国语|國語|粤语版|粵語版|国语版|國語版|粤配|粵配|国配|國配|中字|双语|雙語)[-·]?/g, '');
const related = (t: Title, chunk: Title[]) => {
  const g = new Set(t.genres ?? []);
  const self = relName(t.name);
  return chunk
    .filter((x) => x.slug !== t.slug && relName(x.name) !== self)
    .map((x) => {
      let s = 0;
      for (const xg of x.genres ?? []) if (g.has(xg)) s += 3;
      if (t.region && x.region === t.region) s += 2;
      if (t.year && Math.abs((x.year ?? 0) - t.year) <= 1) s += 1;
      if (x.kind === t.kind) s += 1;
      return { x, s };
    })
    .filter((v) => v.s >= 2)
    .sort((a, b) => b.s - a.s || (b.x.rating ?? 0) - (a.x.rating ?? 0))
    .slice(0, 12)
    .map((v) => v.x);
};

/** 更新進度卡 HTML — 冇 log 就空字串 */
function renderUplog(t: Title) {
  const log = (t.uplog ?? []).slice(0, 8);
  if (!log.length) return '';
  return `<div class="updbox">
        <h3>更新進度</h3>
        <p class="updhead">《${esc(t.name)}》${esc(t.status ?? '')}，最近更新如下。</p>
        <ul class="updlist">
          ${log.map((u) => `<li><span class="d">${esc(u.d)}</span><span class="s">${esc(u.s)}</span></li>`).join('')}
        </ul>
        <p class="updnote">日期是本站记录到片源更新的日期（北京时间），可能晚于首播。</p>
      </div>`;
}

const renderMain = (t: Title, chunk: Title[], site: string) => {
  const kindLabel = KIND_LABEL[t.kind] ?? '劇集';
  const lines = (t.lines ?? []).filter((l) => l.episodes?.length);
  const maxEp = Math.max(1, t.episodes || lines.reduce((m, l) => Math.max(m, l.episodes.length), 1) || 1);
  const rel = related(t, chunk);
  const thumb = `${site}/img/ext?u=${encodeURIComponent(t.poster)}`;

  // titleLd — 詳情頁係收錄主力，Movie/TVSeries schema 只保留真實可證欄位（同 static 版一致）
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': t.kind === 'movie' ? 'Movie' : 'TVSeries',
    name: t.name,
    alternateName: t.nameTw || undefined,
    url: `${site}/title/${t.slug}`,
    image: thumb,
    genre: t.genres ?? [],
    inLanguage: 'zh-Hant',
    description: t.synopsis || `${t.name} 高清線上看`,
    publisher: { '@id': `${site}/#organization` },
  }).replace(/</g, '\\u003c');

  const breadcrumb = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '首頁', item: `${site}/` },
      { '@type': 'ListItem', position: 2, name: kindLabel, item: `${site}/${t.kind}` },
      { '@type': 'ListItem', position: 3, name: t.name, item: `${site}/title/${t.slug}` },
    ],
  }).replace(/</g, '\\u003c');

  const faqLd = (t.faq ?? []).length
    ? JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        url: `${site}/title/${encodeURIComponent(t.slug)}`,
        mainEntity: (t.faq ?? []).map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      }).replace(/</g, '\\u003c')
    : '';

  // VideoObject 放喺 indexable 嘅 title 頁（watch 頁係 noindex）
  const videoLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: t.name,
    alternateName: t.nameTw || undefined,
    description: t.synopsis || `${t.name} 高清線上看`,
    thumbnailUrl: [thumb],
    uploadDate: new Date((t as { updatedAt?: number }).updatedAt ?? Date.parse(`${t.year || '2026'}-01-01`)).toISOString(),
    embedUrl: `${site}/watch/${t.slug}`,
    url: `${site}/title/${t.slug}`,
    inLanguage: 'zh-Hant',
    publisher: { '@id': `${site}/#organization` },
  }).replace(/</g, '\\u003c');

  const epDisplays = buildEpisodeDisplays(lines, t.kind, maxEp);
  // 日期式綜藝快速選集顯示最新 24 集；普通劇集維持頭 24 集
  const hasDatedEpisodes = Object.values(epDisplays).some((d) => /\d{8}期/.test(d.full));
  const quickStart = hasDatedEpisodes ? Math.max(1, maxEp - 23) : 1;
  const quickEps = Array.from({ length: Math.min(maxEp, 24) }, (_, i) => quickStart + i);
  const quickHtml = quickEps
    .map((n) => {
      const d = epDisplays[n] ?? { n, main: String(n), full: `第${n}集`, wide: false };
      return `<a href="/watch/${encodeURIComponent(t.slug)}?ep=${n}" data-n="${n}"${d.wide ? ' class="wide"' : ''} title="${esc(d.full)}" aria-label="${esc(d.full)} — 播放"><span class="epn">${esc(d.main)}</span>${d.note ? `<span class="epnote">${esc(d.note)}</span>` : ''}</a>`;
    })
    .join('');

  return `
  <div class="crumb">
    <a href="/">首頁</a><span>/</span>
    <a href="/${t.kind}/">${kindLabel}</a><span>/</span>
    <span style="color:rgba(255,255,255,.7)">${esc(t.name)}</span>
  </div>

  <div class="tgrid">
    <div class="tposter">
      <img src="${posterUrl(t.poster, 'w500')}" alt="${esc(t.name)}" width="500" height="750" onerror="this.style.visibility='hidden'" />
    </div>
    <div class="tinfo">
      <h1 data-tw="${esc(t.nameTw ?? '')}">${esc(t.name)}</h1>
      <div class="sub">
        ${t.rating ? `<span class="star">★ ${t.rating.toFixed(1)}</span>` : ''}
        <span>${esc(t.year ?? '')}</span><span>·</span>
        <span>${esc((t.genres ?? []).join(' · '))}</span>
        ${t.status ? `<span class="pill">${esc(t.status)}</span>` : ''}
        ${t.region ? `<span class="pill">${esc(t.region)}</span>` : ''}
        <span class="pill">${maxEp > 1 ? `共 ${maxEp} 集` : '單集'}</span>
      </div>
      <p class="syn">${esc(t.synopsis || `${esc(t.name)} 高清線上看。`)}</p>
      ${t.introTw ? `<div class="guidebox"><h3>廣東話導睇</h3><p>${esc(t.introTw)}</p></div>` : ''}
      ${(t.faq ?? []).length ? `<div class="faqbox"><h3>常見問題</h3>${(t.faq ?? []).map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div>` : ''}
      ${((t.director ?? []).length || (t.actors ?? []).length) ? `<div class="castbox">
        ${(t.director ?? []).length ? `<p><span class="lab">導演</span>${(t.director ?? []).map((d) => `<a href="/star/${encodeURIComponent(d)}">${esc(d)}</a>`).join('<i> / </i>')}</p>` : ''}
        ${(t.actors ?? []).length ? `<p><span class="lab">主演</span>${(t.actors ?? []).slice(0, 8).map((a) => `<a href="/star/${encodeURIComponent(a)}">${esc(a)}</a>`).join('<i> / </i>')}</p>` : ''}
      </div>` : ''}
      <div class="tacts">
        <a class="playbig" href="/watch/${encodeURIComponent(t.slug)}" title="播放《${esc(t.name)}》第 1 集">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"></path></svg>
          立即播放
        </a>
        <button class="watchbtn inline" aria-pressed="false" aria-label="追劇：${esc(t.name)}" title="加入追劇"
          data-entry="${esc(JSON.stringify({ slug: t.slug, name: t.name, nameTw: t.nameTw || '', kind: t.kind, year: t.year, poster: t.poster, status: t.status, ep: 1 }))}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg><span>加入追劇</span>
        </button>
        <span class="tlines">${lines.length || 1} 條線路 · 免費高清</span>
      </div>
      ${maxEp > 1 ? `<div class="epbox" style="margin-top:14px">
        <div class="ephd"><h2>選集</h2><span class="cnt">共 ${maxEp} 集</span></div>
        <div class="eps">
          ${quickHtml}
        </div>
        ${maxEp > 24 ? '<p class="tmore">更多集數喺播放頁入面揀 →</p>' : ''}
      </div>` : ''}
      <div class="tagrow">
        ${(t.genres ?? []).map((g) => `<a href="/search?q=${encodeURIComponent(g)}">${esc(g)}</a>`).join('')}
        ${t.year ? `<a href="/${t.kind}">${esc(t.year)}</a>` : ''}
      </div>
        ${renderUplog(t)}
    </div>
  </div>

  <div class="tgrel">
    <h2>相關推薦</h2>
    <div class="grid">
      ${rel
        .map(
          (r) => `<div class="card"
        data-genres="${esc((r.genres ?? []).join(','))}"
        data-region="${esc(r.region ?? '')}"
        data-year="${r.year ?? 0}"
        data-rating="${r.rating ?? 0}"
        data-views="0"
        data-lang="${esc(r.lang ?? '')}"
        data-quality="${esc(r.quality ?? '')}">
        <a class="cardlink" href="/title/${encodeURIComponent(r.slug)}" aria-label="${esc(r.name)}${r.year ? `（${r.year}）` : ''} — 睇詳情">
          <span class="poster-wrap">
            <span class="ph"><span class="top"><span class="kind">${KIND_LABEL[r.kind] ?? '劇集'}</span><span class="yr">${esc(r.year ?? '')}</span></span><span class="tt" data-tw="${esc(r.nameTw ?? '')}">${esc(r.name)}</span></span>
            <img src="${posterUrl(r.poster)}" alt="${esc(r.name)}" width="342" height="513" loading="lazy" onerror="this.style.display='none'" />
            <span class="ov"><span class="badge">${esc(r.status ?? '')}</span><span class="t" data-tw="${esc(r.nameTw ?? '')}">${esc(r.name)}</span>
              <span class="r"><span>${esc(r.year ?? '')}</span>${r.rating ? `<b>★ ${r.rating.toFixed(1)}</b>` : ''}</span>
            </span>
          </span>
          <span class="cap"><span class="n" data-tw="${esc(r.nameTw ?? '')}">${esc(r.name)}</span><span class="y"><span>${esc(r.year ?? '')}</span>${r.rating ? `<b>★ ${r.rating.toFixed(1)}</b>` : ''}</span></span>
        </a>
        <button class="watchbtn card" data-entry="${esc(JSON.stringify({ slug: r.slug, name: r.name, nameTw: r.nameTw || '', kind: r.kind, year: r.year, poster: r.poster, status: r.status || '', ep: 1 }))}" data-variant="card" aria-pressed="false" aria-label="追劇：${esc(r.name)}" title="加入追劇"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg><span>加入追劇</span></button>
      </div>`
        )
        .join('')}
      ${rel.length === 0 ? '<div class="empty" style="padding:16px 0">暫時冇相關推薦</div>' : ''}
    </div>
  </div>

  <script type="application/ld+json">${ld}</script>
  <script type="application/ld+json">${videoLd}</script>
  <script type="application/ld+json">${breadcrumb}</script>${faqLd ? `\n  <script type="application/ld+json">${faqLd}</script>` : ''}`;
};

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;
  const slug = decodeURIComponent(String(params.slug ?? ''));
  const url = new URL(request.url);

  // 1. static 已預渲染 → 直接交返 asset
  if (staticSlugs.includes(slug)) {
    return env.ASSETS.fetch(new URL(`https://internal/title/${slug}/`));
  }

  // 2. 讀片
  const title = await chunkOf(env, url, slug);
  if (!title) return notFound(env);

  // 3. 殼 + 內容
  const s = await shell(env);
  if (!s) return env.ASSETS.fetch(new URL(`https://internal/title/${slug}/`));
  const idx = indexCache?.[slug] ?? -1;
  const chunk = idx >= 0 ? chunkCache.get(idx) ?? [] : [];
  const main = renderMain(title, chunk, url.origin);

  const thumb = `${url.origin}/img/ext?u=${encodeURIComponent(title.poster)}`;
  const canonical = `${url.origin}/title/${encodeURIComponent(slug)}`;
  const metaTitle = `${title.name}${title.year ? ` (${title.year})` : ''} 線上看 — 劇匯 JUHUI`;
  const metaDesc = title.synopsis || `${title.name} 高清線上看`;
  // 補返被 replace <main> 剝走嘅 module script（同 watch Function 同一機制）
  const modTags = moduleScripts.map((src) => `<script type="module" src="${src}"></script>`).join('\n');
  let html = rewriteSeoHead(s, { title: metaTitle, desc: metaDesc, canonical, image: thumb });
  html = html.replace(/<main>([\s\S]*?)<\/main>/, () => `<main>${main}${modTags}</main>`);

  return new Response(html, {
    headers: {
      'content-type': 'text/html;charset=UTF-8',
      'cache-control': 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800',
    },
  });
};
