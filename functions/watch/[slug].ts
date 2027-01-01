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
import { rewriteSeoHead } from '../_seo';
import { buildEpisodeDisplays, packEpisodeMeta } from '../_episode-label';

interface Episode {
  n: number;
  label?: string;
  url: string;
}
interface Line {
  name: string;
  weight?: number;
  speed?: number;
  latency?: number;
  health?: 'ok' | 'dead';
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
  tv: '劇集',
  movie: '電影',
  short: '短劇',
  anime: '動漫',
  variety: '綜藝',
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
  const sizeNum = Number(size.replace('w', '')) || 342;
  if (p.startsWith('http')) return `/img/ext?u=${encodeURIComponent(p)}&w=${sizeNum}`;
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

/** 相關推薦：同 static 版一樣嘅評分（同題材 3／同地區 2／同年 1／同 kind 1，只留 ≥2 分）
 *  以前係「同一分塊內同 kind 頭 6 部」——兩部唔同片會推到一樣嘅推薦。
 *  分塊係 500 部一個，候選池細，所以順便按評分／新舊排，唔好出殘片。 */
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
    .slice(0, 6)
    .map((v) => v.x);
};

/** 選集範圍（照 static 版邏輯：60 一段） */
const ranges = (maxEp: number) => {
  const out: [number, number][] = [];
  for (let s = 1; s <= maxEp; s += 60) out.push([s, Math.min(s + 59, maxEp)]);
  return out;
};

/** ── 線路分組（iKanPP 式）— 同 src/lib/linegroup.ts 同邏輯（Functions 唔 import src，內嵌）── */
const PRETTY_LINE: Record<string, string> = {
  hym3u8: '4K極速', huya: '4K極速',
  jinyingm3u8: '高清專線', jinying: '高清專線',
  hnm3u8: '藍光專線', hongniu: '藍光專線',
  ffm3u8: '海外專線', feifan: '海外專線',
  bfzym3u8: '藍光備用', baofeng: '藍光備用',
  rym3u8: '如意線路', ruyi: '如意線路',
};
const prettyLine = (raw: string) => {
  const k = String(raw ?? '').trim();
  if (PRETTY_LINE[k]) return PRETTY_LINE[k];
  return k.replace(/m3u8$/i, '').replace(/[_-]+$/, '').trim() || k;
};
const isPrefLine = (l: { weight?: number }) => (l.weight ?? 5) >= 7;

/** 兩組線路 HTML（同 static Player.astro 完全相同結構） */
function renderLineGroups(all: Line[]) {
  const idx = all.map((l, i) => ({ l, i }));
  const pref = idx.filter(({ l }) => isPrefLine(l));
  const alt = idx.filter(({ l }) => !isPrefLine(l));
  const chip = ({ l, i }: { l: Line; i: number }, tag: boolean) =>
    `<button data-i="${i}" data-group="${tag ? 'pref' : 'alt'}" title="${esc(l.name)}"><span class="d"></span>${esc(prettyLine(l.name))}${tag ? '<span class="tag">官方直連</span>' : ''}<span class="ms" id="ms${i}"></span></button>`;
  let out = '';
  if (pref.length) {
    out += `<div class="lgroup"><div class="lghd"><b>官方無廣告線路</b><span class="cnt">${pref.length} 條</span></div><div class="row" data-group="pref" id="prefRow">${pref.map((x) => chip(x, true)).join('')}</div></div>`;
  }
  if (alt.length) {
    out += `<details class="lgroup alt"><summary class="lghd"><span class="tri">▾</span><b>普通採集線路</b><span class="cnt">${alt.length} 條</span><span class="tag-ad">含廣告 · 備用</span></summary><p class="lg-note">來自互聯網第三方採集源，部分含片頭跑馬燈廣告。</p><div class="row" data-group="alt" id="altRow">${alt.map((x) => chip(x, false)).join('')}</div></details>`;
  }
  return out;
}

const renderMain = (t: Title, chunk: Title[], site: string) => {
  const kindLabel = KIND_LABEL[t.kind] ?? '劇集';
  const lines = (t.lines ?? []).filter((l) => l.episodes?.length);
  const maxEp = Math.max(1, t.episodes || lines.reduce((m, l) => Math.max(m, l.episodes.length), 1) || 1);
  const rel = related(t, chunk);
  const poster = posterUrl(t.poster, 'w780');

  const payload = JSON.stringify(
    lines.map((l) => ({
      name: prettyLine(l.name),
      url: l.episodes.find((e) => e.n === 1)?.url ?? '',
      eps: Object.fromEntries(l.episodes.map((e) => [e.n, e.url])),
      // 源 weight＋probe 測速（KB/s）／TTFB／health — 同 static 頁一致
      weight: (l as { weight?: number }).weight,
      speed: (l as { speed?: number }).speed,
      latency: (l as { latency?: number }).latency,
      health: (l as { health?: string }).health,
    }))
  ).replace(/</g, '\\u003c');

  // 側欄贊助卡（同 components/AdSlot.astro watchSide 版位同款 — Function 冇 ad config，內嵌）
  // UTM 一定要同 ads.ts 一致，否則 /api/adstats 同聯盟報表對唔上。
  const sideAd = `<div class="adbox in-side sticky-ad" data-adbox="watchSide">
      <a class="ad adcard" href="https://go.nordvpn.net/aff_c?offer_id=15&amp;aff_id=162924&amp;url_id=22500&amp;utm_source=juhui&amp;utm_medium=card&amp;utm_campaign=watchSide" target="_blank" rel="noopener nofollow sponsored" aria-label="NordVPN — 加密上網，跨境睇劇唔卡頓（贊助連結，另開新視窗）">
        <span class="t">睇劇唔卡頓，上網要加密</span>
        <span class="d">NordVPN 6 機同用，跨境劇源直連，限時 75% 折扣。30 日退款保證。</span>
        <span class="cta">攞 75% 折扣 ›</span>
      </a>
      <span class="adtag">贊助</span>
    </div>`;
  // watchSide2／watchBelow：同 src/data/ads.ts 同步（Function 唔可以 import src，所以內嵌）
  const sideAd2 = `<div class="adbox in-side" data-adbox="watchSide2">
      <a class="ad adcard" href="/advertise?utm_source=juhui&amp;utm_medium=card&amp;utm_campaign=watchSide2" aria-label="播放頁側欄第二格招租 — 同第一格並排，適合同類比較">
        <span class="t">呢格招租</span>
        <span class="d">同 NordVPN 並排，適合 VPN／播放器／影視 App 做 A/B。每月 USD 50。</span>
        <span class="cta">睇版位報價 ›</span>
      </a>
      <span class="adtag">贊助</span>
    </div>`;
  const belowAd = `<div class="adbox" data-adbox="watchBelow">
      <a class="ad adcard" href="/advertise?utm_source=juhui&amp;utm_medium=card&amp;utm_campaign=watchBelow" aria-label="播放頁選集下版位招租 — 影視 App、播放器、網盤推廣">
        <span class="t">呢格招租</span>
        <span class="d">睇完片先見到，轉化最高。適合影視 App、播放器、網盤推廣。每月 USD 70。</span>
        <span class="cta">睇版位報價 ›</span>
      </a>
      <span class="adtag">贊助</span>
    </div>`;

  const thumb = `${site}/img/ext?u=${encodeURIComponent(t.poster)}`;
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': t.kind === 'movie' ? 'Movie' : 'TVSeries',
    name: t.name,
    alternateName: t.nameTw || undefined,
    url: `${site}/title/${t.slug}`,
    // 縮圖用自己 /img 代理（採集源直鏈有防盜鏈，Google 抓唔到 → GSC「無法取得縮圖」）
    image: thumb,
    genre: t.genres ?? [],
    inLanguage: 'zh-Hant',
    description: t.synopsis || undefined,
    publisher: { '@id': `${site}/#organization` },
  }).replace(/</g, '\\u003c');

  // VideoObject — GSC 影片索引核心 schema（同 static watch 頁一致）
  const videoLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: t.name,
    alternateName: t.nameTw || undefined,
    description: t.synopsis || `${t.name} 高清線上睇`,
    thumbnailUrl: [thumb],
    uploadDate: new Date((t as { updatedAt?: number }).updatedAt ?? Date.parse(`${t.year || '2026'}-01-01`)).toISOString(),
    embedUrl: `${site}/watch/${t.slug}`,
    url: `${site}/title/${t.slug}`,
    inLanguage: 'zh-Hant',
    publisher: { '@id': `${site}/#organization` },
  }).replace(/</g, '\\u003c');

  const eps = Array.from({ length: Math.min(maxEp, 60) }, (_, i) => i + 1);
  const epDisplays = buildEpisodeDisplays(lines, t.kind, maxEp);
  const epMetaJson = JSON.stringify(packEpisodeMeta(epDisplays)).replace(/</g, '\\u003c');
  const displayOf = (n: number) => epDisplays[n] ?? { n, main: String(n), full: `第${n}集`, wide: false };
  const epAnchor = (n: number, current: number) => {
    const d = displayOf(n);
    return `<a href="/watch/${esc(t.slug)}?ep=${n}" data-n="${n}"${d.wide ? ' class="wide"' : ''} title="${esc(d.full)}" aria-label="${esc(d.full)} — 播放"${n === current ? ' aria-current="true"' : ''}><span class="epn">${esc(d.main)}</span>${d.note ? `<span class="epnote">${esc(d.note)}</span>` : ''}</a>`;
  };
  const epsHtml = eps.map((n) => epAnchor(n, 1)).join('');
  const epNowInitial = displayOf(1).full;

  return `
  <div class="crumb">
    <a href="/">首頁</a><span>/</span>
    <a href="/${t.kind}/">${kindLabel}</a><span>/</span>
    <span style="color:rgba(255,255,255,.7)">${esc(t.name)}</span>
  </div>

  <div class="wgrid">
    <div class="wmain">
  <div class="stage" data-slug="${esc(t.slug)}" data-ep="1"
    data-name="${esc(t.name)}" data-nametw="${esc(t.nameTw ?? '')}"
    data-kind="${esc(t.kind)}" data-year="${esc(t.year ?? '')}"
    data-posterpath="${esc(t.poster)}" data-status="${esc(t.status ?? '')}" data-maxep="${maxEp}">
    <video id="v" poster="${poster}" playsinline controls preload="metadata"></video>
    <div class="top">
      <span id="epNow">正片 · ${esc(epNowInitial)}</span>
      <span class="tools">
        <span id="st">待機</span>
        <select id="qualitySel" aria-label="畫質" title="畫質" hidden></select>
        <button id="rateBtn" aria-label="播放速度" title="播放速度">1×</button>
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
        <div class="lb">播放線路 <span class="lbcnt">${lines.length} 條</span></div>
    <div class="curline" id="curline">
      <div class="cl-meta">
        <span class="lab">當前線路</span>
        <span class="badge-ok" id="curBadge">官方直連</span>
        <b id="curName">—</b>
        <span class="ms-big" id="curMs"></span>
      </div>
      <div class="cl-acts">
        <button id="routeBtn" class="mini" title="切換直連 / 代理"><span id="routeTxt">代理</span></button>
        <button id="switchBtn" title="播放卡頓？點這裡立即切換下一條可用線路">⇄ 卡頓？換一條</button>
      </div>
    </div>
    ${renderLineGroups(lines)}
  </div>
  <script type="application/json" id="lineData">${payload}</script>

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
        ${t.introTw ? `<div class="guidebox"><h3>廣東話導睇</h3><p>${esc(t.introTw)}</p></div>` : ''}
        ${(t.faq ?? []).length ? `<div class="faqbox"><h3>常見問題</h3>${(t.faq ?? []).map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div>` : ''}
        <div class="wacts">
          <button class="watchbtn inline" aria-pressed="false" aria-label="追劇：${esc(t.name)}" title="加入追劇"
            data-entry="${esc(JSON.stringify({ slug: t.slug, name: t.name, nameTw: t.nameTw || '', kind: t.kind, year: t.year, poster: t.poster, status: t.status, ep: 1 }))}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg><span>加入追劇</span>
          </button>
          <button id="shareBtn">
            <svg viewBox="0 0 24 24"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v13M8 7l4-4 4 4"></path></svg>
            分享
          </button>
          <a href="/title/${esc(t.slug)}">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4M12 8h.01"></path></svg>
            詳情頁
          </a>
        </div>
        <div class="tagrow">
          ${(t.genres ?? []).map((g) => `<a href="/search?q=${encodeURIComponent(g)}">${esc(g)}</a>`).join('')}
          ${t.year ? `<a href="/${t.kind}">${esc(t.year)}</a>` : ''}
        </div>
        ${((t.director ?? []).length || (t.actors ?? []).length) ? `<div class="castbox">
          ${(t.director ?? []).length ? `<p><span class="lab">導演</span>${(t.director ?? []).map((d) => `<a href="/star/${encodeURIComponent(d)}">${esc(d)}</a>`).join('<i> / </i>')}</p>` : ''}
          ${(t.actors ?? []).length ? `<p><span class="lab">主演</span>${(t.actors ?? []).slice(0, 8).map((a) => `<a href="/star/${encodeURIComponent(a)}">${esc(a)}</a>`).join('<i> / </i>')}</p>` : ''}
        </div>` : ''}
      </div>

      <div class="epbox">
        <div class="ephd">
          <h2>選集</h2><span class="cnt">共 ${maxEp} 集</span>
          ${
            ranges(maxEp).length > 1
              ? `<div class="rng">${ranges(maxEp)
                  .map(([a, b], i) => `<button class="${i === 0 ? 'on' : ''}" data-from="${a}">${a}-${b}</button>`)
                  .join('')}<button id="revBtn" data-rev="1">倒序</button></div>`
              : ''
          }
        </div>
        <div class="eps" id="eps">
          ${epsHtml}
        </div>
      </div>
      <script type="application/json" id="epMeta">${epMetaJson}</script>

      <div>${sideAd.replace('in-side sticky-ad', 'msponsor')}</div>
      <div>${belowAd}</div>
    </div>

    <aside class="wside">
      <div>${sideAd}</div>
      <div>${sideAd2}</div>
      <div class="sidebox">
        <h3>相關推薦</h3>
        ${rel.length ? rel.map((r) => `<a class="sitem" href="/title/${esc(r.slug)}">
          <img src="${posterUrl(r.poster)}" alt="" width="342" height="513" loading="lazy" onerror="this.style.visibility='hidden'" />
          <span class="m"><span class="t" data-tw="${esc(r.nameTw ?? '')}">${esc(r.name)}</span>
          <span class="s">${esc(r.year ?? '')} · ${esc(r.status ?? '')}</span></span></a>`).join('') : ''}
      </div>
    </aside>
  </div>

  <script type="application/ld+json">${ld}</script>
  <script type="application/ld+json">${videoLd}</script>
  <script>
    // 動態頁附屬行為（唔關播放事）——純 DOM，唔用 module：
    //  1) ?ep= 換集時同步 lineData／標題／高亮（Player module 負責真正播放）
    //  2) 加入追劇（同 components/WatchButton.astro 同邏輯，Function 唔可以 import src）
    //  3) 分享
    //  4) 選集範圍／倒序（同 static 頁一致 — 357 集嘅劇唔可以只出頭 60 集）
    (function () {
      var q = new URLSearchParams(location.search).get('ep');
      var stage = document.querySelector('.stage');
      var slug = stage ? stage.dataset.slug : '';
      var maxEp = Number((document.querySelector('.epbox .cnt') || {}).textContent.replace(/\\D/g, '')) || 60;
      var epMeta = JSON.parse((document.getElementById('epMeta') || {}).textContent || '{}');
      var escEp = function (s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
      };
      var epFull = function (n) {
        var m = epMeta[String(n)];
        return m ? m[2] : '第' + n + '集';
      };
      var epAnchor = function (n, current) {
        var m = epMeta[String(n)];
        var main = m ? m[0] : String(n);
        var note = m ? m[1] : '';
        var full = m ? m[2] : '第' + n + '集';
        var wide = m ? m[3] : 0;
        return (
          '<a href="/watch/' + slug + '?ep=' + n + '" data-n="' + n + '"' +
          (wide ? ' class="wide"' : '') +
          ' title="' + escEp(full) + '" aria-label="' + escEp(full) + ' — 播放"' +
          (n === current ? ' aria-current="true"' : '') +
          '><span class="epn">' + escEp(main) + '</span>' +
          (note ? '<span class="epnote">' + escEp(note) + '</span>' : '') +
          '</a>'
        );
      };
      var currentEp = 1;
      if (q && Number(q) >= 1) currentEp = Math.min(Number(q), maxEp);

      if (q && q !== '1') {
        var data = JSON.parse((document.getElementById('lineData') || {}).textContent || '[]');
        var fullQ = epFull(currentEp);
        for (var i = 0; i < data.length; i++) {
          var u = data[i].eps && data[i].eps[q];
          data[i].url = u || '';
        }
        document.getElementById('lineData').textContent = JSON.stringify(data);
        // 冇當前集嘅線路 disable＋灰，唔好俾 Player fallback 去第 1 集
        var noep = 0;
        document.querySelectorAll('.lines button[data-i]').forEach(function (btn) {
          var bi = Number(btn.dataset.i);
          var ok = !!(data[bi] && data[bi].eps && data[bi].eps[q]);
          btn.disabled = !ok;
          btn.classList.toggle('noep', !ok);
          if (!ok) {
            noep++;
            btn.title = '此線路未提供' + fullQ;
            btn.setAttribute('aria-disabled', 'true');
            var ms = document.getElementById('ms' + bi);
            if (ms) { ms.textContent = '未更新'; ms.className = 'ms bad'; }
          } else {
            btn.removeAttribute('aria-disabled');
          }
        });
        if (noep) {
          var cnt = document.querySelector('.lbcnt');
          if (cnt) cnt.textContent = (data.length - noep) + ' / ' + data.length + ' 條有' + fullQ;
        }
        var now = document.getElementById('epNow');
        if (now) now.textContent = '正片 · ' + fullQ;
        // tab title 同步（同 static 頁 Player 邏輯一致）
        try {
          var nm = stage.dataset.name;
          if (nm && Number(q) > 1) document.title = nm + ' ' + fullQ + ' — 劇匯 JUHUI';
        } catch (e) {}
        document.querySelectorAll('.eps a[data-n]').forEach(function (a) {
          a.setAttribute('aria-current', a.getAttribute('data-n') === String(currentEp) ? 'true' : 'false');
        });
        stage.dataset.ep = String(currentEp);
      }

      // ---- 加入追劇 ----
      // 唔喺度重複實作：殼頁已有 WatchButton module script，佢會綁晒所有 .watchbtn
      // （data-entry 喺 HTML 已寫好），撳落去由 watchlist.ts 統一處理。

      // ---- 分享 ----
      var shareBtn = document.getElementById('shareBtn');
      if (shareBtn) {
        shareBtn.addEventListener('click', function () {
          var url = location.href;
          if (navigator.share) {
            navigator.share({ title: document.title, url: url }).catch(function () {});
            return;
          }
          if (navigator.clipboard) {
            navigator.clipboard.writeText(url).then(function () {
              shareBtn.textContent = '已複製連結';
              setTimeout(function () {
                shareBtn.textContent = '分享';
              }, 1600);
            });
          }
        });
      }

      // ---- 選集範圍／倒序 ----
      var eps = document.getElementById('eps');
      var rng = document.querySelector('.ephd .rng');
      var rev = false;
      var from = currentEp > 60 ? Math.floor((currentEp - 1) / 60) * 60 + 1 : 1;
      var renderEps = function () {
        if (!eps) return;
        var list = [];
        for (var n = from; n < from + 60 && n <= maxEp; n++) list.push(n);
        if (rev) list.reverse();
        eps.innerHTML = list
          .map(function (n) {
            return epAnchor(n, currentEp);
          })
          .join('');
      };
      if (rng) {
        rng.addEventListener('click', function (e) {
          var b = e.target.closest('button');
          if (!b) return;
          if (b.dataset.rev) {
            rev = !rev;
            b.classList.toggle('on', rev);
            renderEps();
            return;
          }
          from = Number(b.dataset.from) || 1;
          rng.querySelectorAll('button[data-from]').forEach(function (x) {
            x.classList.remove('on');
          });
          b.classList.add('on');
          renderEps();
        });
      }
      // 當前集喺第二段之後：直接 render 對應範圍（server  initial HTML 只出頭 60 集）
      if (currentEp > 60 && rng) {
        var initBtn = rng.querySelector('button[data-from="' + from + '"]');
        if (initBtn) {
          rng.querySelectorAll('button[data-from]').forEach(function (x) {
            x.classList.remove('on');
          });
          initBtn.classList.add('on');
          renderEps();
        }
      }

      // ---- 播放速度＋記住上次線路（同 static Player.astro 同步；怠惰）----
      (function () {
        var video = document.getElementById('v');
        var rateBtn = document.getElementById('rateBtn');
        var RATES = [0.75, 1, 1.25, 1.5, 2];
        var rate = 1;
        try {
          var r = Number(localStorage.getItem('juhui_rate'));
          if (RATES.indexOf(r) > -1) rate = r;
        } catch (e) {}
        function paintRate() {
          if (rateBtn) rateBtn.textContent = rate + '×';
          if (video) {
            video.defaultPlaybackRate = rate;
            video.playbackRate = rate;
          }
        }
        paintRate();
        if (rateBtn) {
          rateBtn.addEventListener('click', function () {
            rate = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
            try {
              localStorage.setItem('juhui_rate', String(rate));
            } catch (e) {}
            paintRate();
          });
        }
        // 播放器 mount 完（Player module 會叫 video.play）→ 套返速度；換線路都保持
        if (video) {
          video.addEventListener('play', paintRate);
          video.addEventListener('loadedmetadata', paintRate);
        }
        var curLine = document.getElementById('curName');
        if (curLine) {
          new MutationObserver(function () {
            var nm = curLine.textContent || '';
            if (!nm || nm === '—' || !slug) return;
            try {
              var m = JSON.parse(localStorage.getItem('juhui_lastline') || '{}');
              m[slug] = nm;
              var keys = Object.keys(m);
              for (var k = 0; k < keys.length - 120; k++) delete m[keys[k]];
              localStorage.setItem('juhui_lastline', JSON.stringify(m));
            } catch (e) {}
          }).observe(curLine, { childList: true, characterData: true, subtree: true });
        }
      })();

      // 當前線路卡同步（同 static Player 一致：badge 跟組別、名同 ms 由播放邏輯寫）
      (function () {
        function paintCur() {
          var on = document.querySelector('.lines button.on');
          if (!on) return;
          var nm = document.getElementById('curName');
          var bg = document.getElementById('curBadge');
          var ms = document.getElementById('curMs');
          if (nm) nm.textContent = (on.textContent || '').replace('官方直連', '').trim();
          if (bg) bg.textContent = on.dataset.group === 'pref' ? '官方直連' : '採集備用';
          if (ms) ms.textContent = '';
        }
        document.querySelector('.lines')?.addEventListener('click', function (e) {
          if (e.target.closest('button[data-i]')) setTimeout(paintCur, 0);
        });
        setTimeout(paintCur, 300);
      })();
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

  // replace title / desc / canonical / schema / og；並補 og:image／twitter:image
  const thumb = `${url.origin}/img/ext?u=${encodeURIComponent(title.poster)}`;
  const canonical = `${url.origin}/title/${encodeURIComponent(slug)}`;
  const metaTitle = `${title.name} 線上看 — 劇匯 JUHUI`;
  const metaDesc = title.synopsis || `${title.name} 高清線上睇`;
  // 補返被 replace <main> 剝走嘅 module script（Player/WatchButton）— 冇就停低播唔到
  const modTags = moduleScripts.map((src) => `<script type="module" src="${src}"></script>`).join("\n");
  // iKanPP 模式：播放頁 noindex＋canonical 指向 title 型詳情頁（收錄主力喺 /title/）
  let html = rewriteSeoHead(s, { title: metaTitle, desc: metaDesc, canonical, image: thumb, noindex: true });
  html = html.replace(/<main>([\s\S]*?)<\/main>/, () => `<main>${main}${modTags}</main>`);

  return new Response(html, {
    headers: {
      'content-type': 'text/html;charset=UTF-8',
      // 動態頁都 cache 一陣：同片重複訪問唔會逐次 render（edge cache）
      'cache-control': 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800',
    },
  });
};









