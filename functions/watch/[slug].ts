/**
 * 長尾 watch 頁（方案 B 輕量版）
 *
 * static /watch/<slug> 只預渲染 600 部熱門；其餘 6 萬部打嚟呢度：
 *   1. slug 喺 static 名單 → env.ASSETS.fetch() 直出 static 頁（唔好自己 render）
 *   2. 否則讀 /lib/index.json（slug→分塊）＋ /lib/chunk-N.json，攞到片資料
 *   3. 拎一頁 static watch 頁做「layout 殼」（header/footer/CSS/player JS 全部照用）
 *      replace <main> 內容 → 完整 watch 頁
 *   4. 搵唔到片 → 404 頁
 *
 * 冇新 dependency，全部 Pages Functions 原生。
 */
import staticSlugs from '../_static-slugs.json';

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
  director?: string[];
  actors?: string[];
  lines?: Line[];
}

interface Env {
  ASSETS: Fetcher;
  TMDB_BASE?: string;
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
  tv: '剧集',
  movie: '电影',
  short: '短剧',
  anime: '动漫',
  variety: '综艺',
};

/** module-scope cache：layout 殼 + 片庫分塊（isolate 重用，唔使每 request 都 fetch） */
let shellCache: string | null = null;
let indexCache: Record<string, number> | null = null;
let indexAt = 0; // isolate 常駐會食舊版 index（sync 每 2-6 小時刷新片庫）— 5 分鐘過就重讀
const INDEX_TTL = 5 * 60_000;
const chunkCache = new Map<number, Title[]>();

/** 海報 URL（照 catalog.ts posterUrl 規則：TMDB 檔名走 /img/tmdb/，http 直連走 /img/ext/） */
const posterUrl = (p: string, size = 'w342') => {
  if (!p) return '/favicon.svg';
  if (p.startsWith('http')) return `/img/ext?u=${encodeURIComponent(p)}`;
  return `/img/tmdb/${size}/${p}`;
};

/** static watch 頁做殼（揀名單第一個 — 一定存在） */
let moduleScripts: string[] = [];
const shell = async (env: Env): Promise<string | null> => {
  if (shellCache) return shellCache;
  const first = staticSlugs[0];
  if (!first) return null;
  const res = await env.ASSETS.fetch(new URL(`https://internal/watch/${first}/`));
  if (!res.ok) return null;
  const html = await res.text();
  // ⭐ 2026-12-16 fix：Astro 將 Player／WatchButton module script tag 放喺 <main> 入面，
  // replace <main> 時成個剝走 → 長尾頁冇 Player JS 就「完全停低」。呢度先抽出 src，render 完補返。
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

/** html 轉義（防片名有 <> 爆版面） */
const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** 相關推薦：同一分塊入面同 kind 嘅其他片（平、快、唔使多 fetch） */
const related = (t: Title, chunk: Title[]) => {
  const same = chunk.filter((x) => x.slug !== t.slug && (x.kind === t.kind || x.region === t.region));
  return same.slice(0, 6);
};

/** 選集範圍（照 static 版邏輯：60 一段） */
const ranges = (maxEp: number) => {
  const out: [number, number][] = [];
  for (let s = 1; s <= maxEp; s += 60) out.push([s, Math.min(s + 59, maxEp)]);
  return out;
};

const renderMain = (t: Title, chunk: Title[], site: string) => {
  const kindLabel = KIND_LABEL[t.kind] ?? '剧集';
  const lines = (t.lines ?? []).filter((l) => l.episodes?.length);
  const maxEp = Math.max(1, t.episodes || lines.reduce((m, l) => Math.max(m, l.episodes.length), 1) || 1);
  const rel = related(t, chunk);
  const poster = posterUrl(t.poster, 'w780');

  const payload = JSON.stringify(
    lines.map((l) => ({
      name: l.name,
      url: l.episodes[0]?.url ?? '',
      eps: Object.fromEntries(l.episodes.map((e) => [e.n, e.url])),
      // 源 weight＋probe 測速（KB/s）— 同 static 頁一致
      weight: (l as { weight?: number }).weight,
      speed: (l as { speed?: number }).speed,
    }))
  ).replace(/</g, '\\u003c');

  const thumb = `${site}/img/ext?u=${encodeURIComponent(t.poster)}`;
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': t.kind === 'movie' ? 'Movie' : 'TVSeries',
    name: t.name,
    alternateName: t.nameTw || undefined,
    url: `${site}/watch/${t.slug}`,
    // 縮圖用自己 /img 代理（採集源直鏈有防盜鏈，Google 抓唔到 → GSC「無法取得縮圖」）
    image: thumb,
    datePublished: t.year ? `${t.year}-01-01` : undefined,
    genre: t.genres ?? [],
    inLanguage: 'zh-Hans',
    description: t.synopsis || undefined,
  }).replace(/</g, '\\u003c');

  // VideoObject — GSC 影片索引核心 schema（同 static watch 頁一致）
  const videoLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: t.name,
    alternateName: t.nameTw || undefined,
    description: t.synopsis || `${t.name} 高清线上看`,
    thumbnailUrl: [thumb],
    uploadDate: new Date((t as { updatedAt?: number }).updatedAt ?? Date.parse(`${t.year || '2026'}-01-01`)).toISOString(),
    embedUrl: `${site}/watch/${t.slug}`,
    url: `${site}/watch/${t.slug}`,
    inLanguage: 'zh-Hans',
  }).replace(/</g, '\\u003c');

  const eps = Array.from({ length: Math.min(maxEp, 60) }, (_, i) => i + 1);

  return `
  <div class="crumb">
    <a href="/">首页</a><span>/</span>
    <a href="/${t.kind}">${kindLabel}</a><span>/</span>
    <span style="color:rgba(255,255,255,.7)">${esc(t.name)}</span>
  </div>

  <div class="stage" data-slug="${esc(t.slug)}" data-ep="1"
    data-name="${esc(t.name)}" data-nametw="${esc(t.nameTw ?? '')}"
    data-kind="${esc(t.kind)}" data-year="${esc(t.year ?? '')}"
    data-posterpath="${esc(t.poster)}" data-status="${esc(t.status ?? '')}">
    <video id="v" poster="${poster}" playsinline controls preload="metadata"></video>
    <div class="top">
      <span id="epNow">正片 · 第 1 集</span>
      <span class="tools">
        <span id="st">待機</span>
        <button id="fsBtn" aria-label="放大至全螢幕" title="放大（全螢幕）">⛶</button>
      </span>
    </div>
    <div class="msg" id="msg">選擇線路開始播放</div>
    <!-- 掃描 overlay（同 static 頁一致）：Player module script 控制 fadeout -->
    <div class="scanbox" id="scanbox">
      <div class="card">
        <div class="hd">
          <div class="ring"></div>
          <div style="min-width:0">
            <p class="t1">正在掃描可用播放節點…</p>
            <p class="t2">實時檢測直連通道，為你匹配最流暢線路</p>
          </div>
        </div>
        <div class="chips" id="scanChips"></div>
      </div>
    </div>
  </div>
  <div class="lines">
    <div class="lb">播放線路</div>
    <div class="row" id="lineRow">
      ${lines.map((l, i) => `<button data-i="${i}" title="${esc(l.name)}"><span class="d"></span>${esc(l.name)}<span class="ms" id="ms${i}"></span></button>`).join('')}
      <button id="routeBtn" title="切換直連 / 代理"><span class="d"></span><span id="routeTxt">代理</span></button>
      <button id="switchBtn" title="播放卡頓時撳呢度即刻轉下一條可用線路" style="margin-left:auto">⇄ 卡頓換線</button>
    </div>
  </div>
  <script type="application/json" id="lineData">${payload}</script>

  <!-- iKanPP 式雙欄：同 static watch 頁一致；Function 頁冇廣告 config，側欄得相關推薦 -->
  <div class="wgrid">
    <div class="wmain">
      <div class="wtitle">
        <h1 data-tw="${esc(t.nameTw ?? '')}">${esc(t.name)}</h1>
        <div class="sub">
          ${t.rating ? `<span class="star">★ ${t.rating.toFixed(1)}</span>` : ''}
          <span>${esc(t.year ?? '')}</span><span>·</span>
          <span>${esc((t.genres ?? []).join(' · '))}</span>
          ${t.status ? `<span class="pill">${esc(t.status)}</span>` : ''}
          ${t.region ? `<span class="pill">${esc(t.region)}</span>` : ''}
          <span class="pill">${lines.length || 1} 條線路</span>
        </div>
        <p class="syn">${esc(t.synopsis ?? '')}</p>
        <div class="tagrow">
          ${(t.genres ?? []).map((g) => `<a href="/search?q=${encodeURIComponent(g)}">${esc(g)}</a>`).join('')}
          ${t.year ? `<a href="/${t.kind}">${esc(t.year)}</a>` : ''}
        </div>
        ${((t.director ?? []).length || (t.actors ?? []).length) ? `<div class="castbox">
          ${(t.director ?? []).length ? `<p><span class="lab">导演</span>${(t.director ?? []).map((d) => `<a href="/search?q=${encodeURIComponent(d)}">${esc(d)}</a>`).join('<i> / </i>')}</p>` : ''}
          ${(t.actors ?? []).length ? `<p><span class="lab">主演</span>${(t.actors ?? []).slice(0, 8).map((a) => `<a href="/search?q=${encodeURIComponent(a)}">${esc(a)}</a>`).join('<i> / </i>')}</p>` : ''}
        </div>` : ''}
      </div>

      <div class="epbox">
        <div class="ephd"><h2>选集</h2><span class="cnt">共 ${maxEp} 集</span></div>
        <div class="eps" id="eps">
          ${eps.map((n) => `<a href="/watch/${esc(t.slug)}?ep=${n}" data-n="${n}">${n}</a>`).join('')}
        </div>
      </div>
    </div>

    <aside class="wside">
      <div class="sidebox">
        <h3>相关推荐</h3>
        ${rel.length ? rel.map((r) => `<a class="sitem" href="/watch/${esc(r.slug)}">
          <img src="${posterUrl(r.poster)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'" />
          <span class="m"><span class="t" data-tw="${esc(r.nameTw ?? '')}">${esc(r.name)}</span>
          <span class="s">${esc(r.year ?? '')} · ${esc(r.status ?? '')}</span></span></a>`).join('') : ''}
      </div>
    </aside>
  </div>

  <script type="application/ld+json">${ld}</script>
  <script type="application/ld+json">${videoLd}</script>
  <script>
    // 動態頁都要行 Player 邏輯 — module script（hls.js）已由 layout 殼載入，
    // 呢度只做「第 1 集 URL 換成 ?ep= 指定集」＋ 選集連結 refresh
    (function () {
      var q = new URLSearchParams(location.search).get('ep');
      if (!q || q === '1') return;
      var slugEl = document.querySelector('.stage');
      var stage = slugEl;
      var slug = stage ? stage.dataset.slug : '';
      var data = JSON.parse((document.getElementById('lineData') || {}).textContent || '[]');
      for (var i = 0; i < data.length; i++) {
        var u = data[i].eps && data[i].eps[q];
        if (u) data[i].url = u;
        document.getElementById('lineData').textContent = JSON.stringify(data);
      }
      var now = document.getElementById('epNow');
      if (now) now.textContent = '正片 · 第 ' + q + ' 集';
      // tab title 同步（同 static 頁 Player 邏輯一致）
      try {
        var nm = stage.dataset.name;
        if (nm && q > 1) document.title = nm + ' 第' + q + '集 — 剧汇 JUHUI';
      } catch (e) {}
      document.querySelectorAll('.eps a[data-n]').forEach(function (a) {
        a.setAttribute('aria-current', a.getAttribute('data-n') === q ? 'true' : 'false');
      });
      stage.dataset.ep = q;
    })();
  </script>`;
};

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;
  // params.slug 喺 wrangler runtime 係 URL 編碼形式，中文 slug 一定要 decode
  const slug = decodeURIComponent(String(params.slug ?? ''));
  const url = new URL(request.url);

  // 1. static 已預渲染 → 直接交返 asset（照正常 serving）
  if (staticSlugs.includes(slug)) {
    const asset = await env.ASSETS.fetch(new URL(`https://internal/watch/${slug}/`));
    return asset;
  }

  // 2. 讀片
    const title = await chunkOf(env, url, slug);
  if (!title) {
    // 真冇呢部片 → 照 static 404
    return notFound(env);
  }

  // 3. 殼 + 內容
  const s = await shell(env);
  if (!s) return env.ASSETS.fetch(new URL(`https://internal/watch/${slug}/`));
  // 分塊（相關推薦用）— chunkOf 已 cache，直接攞返
  const idx = indexCache?.[slug] ?? -1;
  const chunk = idx >= 0 ? chunkCache.get(idx) ?? [] : [];
  const main = renderMain(title, chunk, url.origin);

  // replace title / desc / main；並補 og:image／twitter:image（static 頁由 Base.astro image prop 出，呢邊手動同步）
  const thumb = `${url.origin}/img/ext?u=${encodeURIComponent(title.poster)}`;
  // iKanPP 模式：播放頁 noindex＋canonical 指向 title 型詳情頁（收錄主力喺 /title/）
  const seoMeta = `<meta name="robots" content="noindex,nofollow" />\n<link rel="canonical" href="${url.origin}/title/${encodeURIComponent(slug)}" />`;
  const ogMeta = `<meta property="og:image" content="${thumb}" />\n<meta name="twitter:image" content="${thumb}" />`;
  // 補返被 replace <main> 剝走嘅 module script（Player/WatchButton）— 冇就停低播唔到
  const modTags = moduleScripts.map((src) => `<script type="module" src="${src}"></script>`).join("\n");
  let html = s
    .replace(/<title>.*?<\/title>/, `<title>${esc(title.name)} 线上观看 — 剧汇 JUHUI</title>`)
    .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${esc(title.synopsis || `${title.name} 高清线上观看`)}"`)
    .replace(/<link rel="canonical" href="[^"]*"/, seoMeta)
    .replace(/<meta name="twitter:card" content="summary_large_image" \/>/, `<meta name="twitter:card" content="summary_large_image" />\n${ogMeta}`)
    .replace(/<main>([\s\S]*?)<\/main>/, `<main>${main}${modTags}</main>`);

  return new Response(html, {
    headers: {
      'content-type': 'text/html;charset=UTF-8',
      // 動態頁都 cache 一陣：同片重複訪問唔會逐次 render（edge cache）
      'cache-control': 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800',
    },
  });
};









