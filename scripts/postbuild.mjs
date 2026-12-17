/**
 * Build 後處理（方案 B 輕量版動態 watch 頁）
 *
 * astro build 之後跑，做兩件事：
 *  1. 將採集庫（library.json）拆做細分塊 → dist/lib/chunk-NNN.json
 *     每塊 STATIC_CHUNK 部，邊緣 cache 友好；另寫 slug→分塊 index（dist/lib/index.json）
 *  2. 掃 dist/watch/ 目錄列出「已預渲染」嘅 watch slug → functions/_static-slugs.json
 *     Pages Function 用佢分辨：static 有頁 → env.ASSETS.fetch() 直出；
 *     冇頁（長尾）→ 讀分塊 render 動態 watch 頁
 *
 * 唔使加任何 dependency：全部 Node 內建。
 */
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';

const LIB = 'src/data/generated/library.json';
const PUB = 'public/lib';
const DIST_LIB = 'dist/lib';
const DIST_WATCH = 'dist/watch';
const SEED_SLUGS = 'src/data/generated/static-watch.json';

/** 每個分塊幾多部片（≈600KB 一塊，edge cache 甜區） */
const CHUNK_SIZE = 500;

const run = async () => {
  // ── 1. 讀採集庫 ──────────────────────────────────────────────
  let rows = [];
  try {
    rows = JSON.parse(await readFile(LIB, 'utf8'));
  } catch {
    console.log('postbuild: 冇 library.json，跳過分塊');
    return;
  }

  // seed-links / db 呢啲 merge 完嘅嘢唔入分塊 — 分塊只收採集庫
  // （watch Function 會將種子片交俾 static 頁，唔會行到呢度）

  // ── 2. 拆分塊 ────────────────────────────────────────────────
  await mkdir(PUB, { recursive: true });
  await mkdir(DIST_LIB, { recursive: true });
  // 舊分塊清走（數量會變，殘留檔案會浪費部署額度）
  const { rm } = await import('node:fs/promises');
  for (const dir of [PUB, DIST_LIB]) {
    try {
      for (const f of await readdir(dir)) if (/^chunk-\d+\.json$/.test(f)) await rm(path.join(dir, f));
    } catch {}
  }

  /** slug → chunk id 映射（index.json，Function 常駐 bundle 外、經 ASSETS 拎） */
  const index = {};
  let nChunks = 0;
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const slice = rows.slice(i, i + CHUNK_SIZE);
    for (const t of slice) if (t?.slug) index[t.slug] = nChunks;
    const body = JSON.stringify(slice);
    const name = `chunk-${nChunks}.json`;
    await writeFile(path.join(PUB, name), body);
    await writeFile(path.join(DIST_LIB, name), body);
    nChunks++;
  }
  const idxBody = JSON.stringify(index);
  await writeFile(path.join(PUB, 'index.json'), idxBody);
  await writeFile(path.join(DIST_LIB, 'index.json'), idxBody);

  // ── 3. 列出 static watch slugs（astro build 已預渲染嗰啲）─────
  let staticSlugs = [];
  try {
    staticSlugs = (await readFile(SEED_SLUGS, 'utf8')) ? JSON.parse(await readFile(SEED_SLUGS, 'utf8')) : [];
  } catch {
    staticSlugs = [];
  }
  // 以 build 產物為準（dist/watch/<slug>/ 實際存在先算）：目錄名即 slug
  try {
    const built = await readdir(DIST_WATCH);
    if (built.length) staticSlugs = built.filter((d) => !d.startsWith('_'));
  } catch {}

  await writeFile('functions/_static-slugs.json', JSON.stringify(staticSlugs));
  await writeFile('dist/_static-slugs.json', JSON.stringify(staticSlugs));

  // ── 3.5 分類篩選 facet chunks（2026-12-16 層2：跨頁全庫篩選）──────  // 分類頁 chip 篩選以前只喺當前頁 24 張入面 show/hide — 「欧美」得 4 部咁滯。
  // 而家生成精簡 facet 檔（每 kind 多塊，~600KB 一塊同 watch chunk 口徑一致）：
  //   dist/lib/facet-{kind}-{n}.json — row = [slug, name, year, region, genres, rating, status, poster]
  //   dist/lib/facet-index.json     — { kind: [chunk 數, 總數] }
  // 前端篩選時並行 fetch 全部相關塊（immutable、browser 永久 cache），全庫即時過濾。
  const FACET_SIZE = 500;
  const facetIndex = {};
  // row 格式（2026-12-17 v2 十二欄）：[slug,name,year,region,genres,rating,status,poster,views,lang,quality,episodes]
  const slimRow = (t) => [
    t.slug,
    String(t.name ?? '').slice(0, 30),
    t.year || 0,
    t.region || '',
    (t.genres ?? []).slice(0, 3),
    t.rating || 0,
    String(t.status ?? '').slice(0, 12),
    t.poster || '',
    t.views || 0,
    (function inferLang(t) {
      if (t.lang) return String(t.lang).slice(0, 10);
      const s = String(t.status ?? '');
      if (/国语|普通话|中文/.test(s)) return '国语';
      if (/粤语|粤配|港配/.test(s)) return '粤语';
      if (/英语|英文版/.test(s)) return '英语';
      if (/日语|日文版/.test(s)) return '日语';
      if (/韩语|韩文版/.test(s)) return '韩语';
      // region 兜底
      const r = String(t.region ?? '');
      if (r === '韩国') return '韩语';
      if (r === '日本') return '日语';
      if (r === '欧美') return '英语';
      if (r === '华语') return '国语';
      return '';
    })(t),
    (function inferQ(t) {
      if (t.quality) return t.quality;
      const s = String(t.status ?? '') + (t.lines ?? []).map((l) => l.name).join(' ');
      if (/4K|2160/i.test(s)) return '4K';
      if (/蓝光|BD\b/i.test(s)) return '蓝光';
      if (/1080|1080zyk/.test(s)) return '1080P';
      return '';
    })(t),
    t.episodes || 0,
  ];
  for (const kind of ['movie', 'tv', 'anime', 'variety', 'short']) {
    const items = rows.filter((t) => t?.kind === kind);
    if (!items.length) continue;
    let n = 0;
    for (let i = 0; i < items.length; i += FACET_SIZE) {
      const body = JSON.stringify(items.slice(i, i + FACET_SIZE).map(slimRow));
      const name = `facet-${kind}-${n}.json`;
      await writeFile(path.join(PUB, name), body);
      await writeFile(path.join(DIST_LIB, name), body);
      n++;
    }
    facetIndex[kind] = { n, total: items.length };
  }
  const facetIdxBody = JSON.stringify(facetIndex);
  await writeFile(path.join(PUB, 'facet-index.json'), facetIdxBody);
  await writeFile(path.join(DIST_LIB, 'facet-index.json'), facetIdxBody);

  // ── 3.6 演員 filmography chunks（2026-12-16：演員人名 SEO 頁 /star/<名>）──
  // 61,726 uniq 名（平均 ≈3.6 部片/名）— 動態 Function 頁讀呢批資料 render filmography。
  //   dist/lib/star-index.json  { 名 → chunkId }（isolate cache 常駐）
  //   dist/lib/star-N.json      [名, rows] 陣列 — rows = [slug, name, year, status, poster, kind]
  // 舊檔案清走（chunk 數量會變）
  for (const dir of [PUB, DIST_LIB]) {
    try {
      for (const f of await readdir(dir)) if (/^star-(\d+|index)\.json$/.test(f) && f !== 'star-index.json') await rm(path.join(dir, f));
    } catch {}
  }
  const STAR_CHUNK = 2000; // 每塊 2000 個演員 ≈ 600KB 甜區
  const starMap = new Map(); // 名 → rows[]
  const slimCast = (t) => [
    t.slug,
    String(t.name ?? '').slice(0, 30),
    t.year || 0,
    String(t.status ?? '').slice(0, 12),
    t.poster || '',
    t.kind || 'tv',
  ];
  for (const t of rows) {
    for (const n of [...(t.actors ?? []), ...(t.director ?? [])]) {
      const k = String(n ?? '').trim();
      // 垃圾名唔入庫：「暂无」「未知」「???」採集源亂填
      if (!k || k.length < 2 || k.length > 20 || /^(暂无|未知|\?+|待定|暂未有|none|—|-)$/.test(k)) continue;
      let arr = starMap.get(k);
      if (!arr) starMap.set(k, (arr = []));
      // 同名同片去重（director 同 actor 撞名）
      if (!arr.some((r) => r[0] === t.slug)) arr.push(slimCast(t));
    }
  }
  const starIndex = {};
  /** sitemap 只收 ≥2 部作品嘅演員（2026-12-17）：87,881 名之中 56,612 個只演 1 部 —
   *  薄頁塞爆 sitemap 會食晒 crawl budget，拖累 title 頁收錄。1 部作品嘅 /star/ 頁仍然行得通，只係唔餵 sitemap。 */
  const starNames = [...starMap.keys()].filter((n) => (starMap.get(n)?.length ?? 0) >= 2);
  const starAll = starMap.size;
  const starChunks = [];
  for (let i = 0; i < starNames.length; i += STAR_CHUNK) {
    const names = starNames.slice(i, i + STAR_CHUNK);
    const body = JSON.stringify(names.map((n) => [n, starMap.get(n)]));
    const name = `star-${Math.floor(i / STAR_CHUNK)}.json`;
    await writeFile(path.join(PUB, name), body);
    await writeFile(path.join(DIST_LIB, name), body);
    for (const n of names) starIndex[n] = Math.floor(i / STAR_CHUNK);
    starChunks.push(name);
  }
  const starIdxBody = JSON.stringify(starIndex);
  await writeFile(path.join(PUB, 'star-index.json'), starIdxBody);
  await writeFile(path.join(DIST_LIB, 'star-index.json'), starIdxBody);


  // ── 4. 長尾 sitemap（動態 title 詳情頁 — iKanPP 模式：收錄主力係 /title/，播放頁 noindex）──
  // astro sitemap 只收 static build 嘅 600 部 /title/；其餘幾萬部喺度補
  // sitemap 協議單檔上限 50,000 URL — 拆 5 萬一檔
  // ⚠️ lastmod 一定要用片庫真實 updatedAt：build 時間會令 Google 日日重爬晒全部條目（燒爆 quota）
  const staticSet = new Set(staticSlugs);
  const tail = rows.filter((t) => t?.slug && !staticSet.has(t.slug));
  const SITE = process.env.PUBLIC_SITE ?? 'https://juhuitv.app';
  const cap = 50_000;
  const nFiles = Math.ceil(tail.length / cap);
  for (let i = 0; i < nFiles; i++) {
    const entries = tail
      .slice(i * cap, (i + 1) * cap)
      // loc 指 /title/（詳情頁 — indexable）；播放頁 /watch/ 已 noindex，唔好再入 sitemap
      .map((t) => {
        // lastmod 用片庫真實更新日（日子精度），唔好用 build 時間 ——
        // 之前每次 CI build 都將幾萬條 lastmod 全刷做「今日」，Google 當全站日日更新狂爬，直頭燒爆 Functions quota
        const lm = t.updatedAt ? new Date(t.updatedAt).toISOString().slice(0, 10) : '';
        return `<url><loc>${SITE}/title/${encodeURIComponent(t.slug)}</loc>${lm ? `<lastmod>${lm}</lastmod>` : ''}</url>`;
      })
      .join('');
    await writeFile(`dist/sitemap-tail-${i}.xml`, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`);
  }
  // sitemap-index 加 tail entries
  // （index 條 lastmod 保持 build 日 — 佢代表「分塊有變」，tail 內部條條用真實 updatedAt）
  const idxPath = 'dist/sitemap-index.xml';
  try {
    let idx = await readFile(idxPath, 'utf8');
    const today = new Date().toISOString();
    // index 條 lastmod 保留今日（佢代表「呢個分塊有變」），但 tail 內部用真實 updatedAt
    const add = Array.from({ length: nFiles }, (_, i) => `<sitemap><loc>${SITE}/sitemap-tail-${i}.xml</loc><lastmod>${today}</lastmod></sitemap>`).join('');
    idx = idx.replace('</sitemapindex>', `${add}</sitemapindex>`);
    await writeFile(idxPath, idx);
  } catch {}

  // ── 5. 演員 sitemap（/star/<名> 全部動態頁 — 61k 條拆 5 萬一檔）──
  const STAR_CAP = 50_000;
  const nStarFiles = Math.ceil(starNames.length / STAR_CAP);
  for (let i = 0; i < nStarFiles; i++) {
    const entries = starNames
      .slice(i * STAR_CAP, (i + 1) * STAR_CAP)
      // 演員片庫會日日變，lastmod 用 build 日（呢批頁冇片庫級 updatedAt 可言）— 每月級更新就好
      .map((n) => `<url><loc>${SITE}/star/${encodeURIComponent(n)}</loc></url>`)
      .join('');
    await writeFile(`dist/sitemap-star-${i}.xml`, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`);
  }
  // star sitemap 埋入 sitemap-index
  try {
    let idx = await readFile(idxPath, 'utf8');
    const today = new Date().toISOString();
    const add = Array.from({ length: nStarFiles }, (_, i) => `<sitemap><loc>${SITE}/sitemap-star-${i}.xml</loc><lastmod>${today}</lastmod></sitemap>`).join('');
    idx = idx.replace('</sitemapindex>', `${add}</sitemapindex>`);
    await writeFile(idxPath, idx);
  } catch {}

  console.log(
    `postbuild: ${rows.length} 部 → ${nChunks} 個分塊 · static watch 頁 ${staticSlugs.length} 部 · sitemap-tail ${tail.length} 條 URL（${nFiles} 檔）· 演員 sitemap ${starNames.length}/${starAll} 名（≥2 部；${starChunks.length} 塊 / ${nStarFiles} 檔）`
  );
};

run();
