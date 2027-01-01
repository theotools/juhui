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
import { createHash } from 'node:crypto';
import path from 'node:path';
import { computeSourceHealth, writeSourceHealth } from './source-health.mjs';
import { loadTitleMeta, applyTitleMeta } from './title-meta.mjs';
import { twRow } from './tw.mjs';

const LIB = 'src/data/generated/library.json';
const PUB = 'public/lib';
const DIST_LIB = 'dist/lib';
const DIST_WATCH = 'dist/watch';
const SEED_SLUGS = 'src/data/generated/static-watch.json';

/** 每個分塊目標大小：CF Pages 單檔硬上限 25 MiB；用 8 MiB 留位俾未來片庫增長。
 *  以前固定 500 部／塊，但每部可以好大（長簡介＋多線多集），full sync 後 chunk-0 會爆 27 MiB。 */
const CHUNK_BYTES = Math.max(1, Number(process.env.LIB_CHUNK_BYTES ?? 8 * 1024 * 1024) || 8 * 1024 * 1024);

const run = async () => {
  // ── 1. 讀採集庫 ──────────────────────────────────────────────
  // 冇 library.json（本機未 sync／smoke build）都要出索引 — 至少種子片要搜到。
  let rows = [];
  try {
    rows = JSON.parse(await readFile(LIB, 'utf8'));
  } catch {
    console.log('postbuild: 冇 library.json — 索引只用種子片');
  }
  rows = applyTitleMeta(rows, await loadTitleMeta()).map(twRow);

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
  let maxChunkBytes = 0;
  let cur = [];
  let curBytes = 2; // "[]"
  const flush = async () => {
    if (!cur.length) return;
    for (const t of cur) if (t?.slug) index[t.slug] = nChunks;
    const body = JSON.stringify(cur);
    const name = `chunk-${nChunks}.json`;
    await writeFile(path.join(PUB, name), body);
    await writeFile(path.join(DIST_LIB, name), body);
    maxChunkBytes = Math.max(maxChunkBytes, Buffer.byteLength(body));
    nChunks++;
    cur = [];
    curBytes = 2;
  };
  for (const row of rows) {
    const rowBytes = Buffer.byteLength(JSON.stringify(row));
    if (cur.length && curBytes + rowBytes + 1 > CHUNK_BYTES) await flush();
    cur.push(row);
    curBytes += rowBytes + 1;
  }
  await flush();
  console.log(`postbuild: 片庫分塊 ${rows.length} 部 → ${nChunks} 塊（最大 ${(maxChunkBytes / 1048576).toFixed(2)} MiB）`);
  const idxBody = JSON.stringify(index);
  await writeFile(path.join(PUB, 'index.json'), idxBody);
  await writeFile(path.join(DIST_LIB, 'index.json'), idxBody);

  // 源 speed/health ranking（每次 build 都由 library 現有 probe 資料重算）
  await writeSourceHealth(computeSourceHealth(rows), { publicLib: PUB, distLib: DIST_LIB });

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
  // row 格式（2026-12-29 v3 十三欄）：[slug,name,year,region,genres,rating,status,poster,views,lang,quality,episodes,updatedAt]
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
      if (/国语|國語|普通话|普通話|中文/.test(s)) return '國語';
      if (/粤语|粵語|粤配|粵配|港配/.test(s)) return '粵語';
      if (/英语|英語|英文版/.test(s)) return '英語';
      if (/日语|日語|日文版/.test(s)) return '日語';
      if (/韩语|韓語|韩文版/.test(s)) return '韓語';
      // region 兜底
      const r = String(t.region ?? '');
      if (r === '韩国' || r === '韓國') return '韓語';
      if (r === '日本') return '日語';
      if (r === '欧美' || r === '歐美') return '英語';
      if (r === '华语' || r === '華語') return '國語';
      return '';
    })(t),
    (function inferQ(t) {
      if (t.quality) return t.quality;
      const s = String(t.status ?? '') + (t.lines ?? []).map((l) => l.name).join(' ');
      if (/4K|2160/i.test(s)) return '4K';
      if (/蓝光|藍光|BD\b/i.test(s)) return '藍光';
      if (/1080|1080zyk/.test(s)) return '1080P';
      return '';
    })(t),
    t.episodes || 0,
    t.updatedAt || 0,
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

  // ── 3.55 客戶端索引（2026-12-18）：/search、/rank 以前將全庫 inline 落 HTML ──
  //   /search 21.5 MB、/rank 16.7 MB（HTML 本身），手機一撳就轉圈。
  //   改為：HTML 只留幾十 KB 殼，索引做獨立 immutable asset（browser 快取、gzip/br 壓縮好）。
  //   dist/lib/idx/<hash>/meta.json + search-N.json + rank.json
  //   row = [slug,name,nameTw,kind,year,posterEnc,status,rating,actors,region,genres,alias]
  //   posterEnc = `${hostIdx}/${path}` | `c:${cfImageId}` | ``（URL 拆開，比原文短 40%）
  //   alias = 簡繁/英文別名（macCMS vod_sub + vod_en，俾搜尋英文名／拼音用）
  {
    const hash = createHash('sha1')
      .update(`${rows.length}:${rows[0]?.slug ?? ''}:${rows[rows.length - 1]?.slug ?? ''}:${Date.now()}`)
      .digest('hex')
      .slice(0, 8);
    const idxDir = path.join(DIST_LIB, 'idx');
    // 舊 build 目錄：如果 dist 有幸留住就先清舊（astro build 通常會清空 dist，
    // 所以實際多數只會有一個）。真正防 deploy 斷鏈係靠兩樣：
    //   1. /lib/idx-meta.json 唔畀邊緣快取（s-maxage=0）
    //   2. loadChunk 見到 404 會清 cache 再讀一次
    try {
      const olds = (await readdir(idxDir)).sort();
      for (const o of olds.slice(0, Math.max(0, olds.length - 3))) await rm(path.join(idxDir, o), { recursive: true, force: true });
    } catch {}
    const outDir = path.join(idxDir, hash);
    await mkdir(outDir, { recursive: true });

    const hosts = [];
    const hostIx = new Map();
    const encPoster = (p) => {
      const s = String(p ?? '');
      if (!s) return '';
      if (s.startsWith('cfimg:')) return `c:${s.slice(6)}`;
      try {
        const u = new URL(s);
        let i = hostIx.get(u.host);
        if (i === undefined) {
          i = hosts.length;
          hosts.push(u.host);
          hostIx.set(u.host, i);
        }
        return `${i}${u.pathname}${u.search}`;
      } catch {
        return '';
      }
    };

    const SEARCH_CHUNK = 2000;
    /** 手寫種子片（24 部 hero／精選主力）唔喺 library.json — build 期由 /lib/seed.json 帶入，
     *  排最前面（搜尋同名時種子版優先），之後刪走個臨時檔。 */
    let seeds = [];
    try {
      seeds = JSON.parse(await readFile(path.join(DIST_LIB, 'seed.json'), 'utf8'));
    } catch {}
    const allRows = [...seeds, ...rows];
    const encRows = allRows.map((t) => [
      t.slug,
      String(t.name ?? '').slice(0, 40),
      String(t.nameTw ?? '').slice(0, 40),
      t.kind,
      t.year || 0,
      encPoster(t.poster),
      String(t.status ?? '').slice(0, 14),
      t.rating || 0,
      [...(t.director ?? []), ...(t.actors ?? [])].slice(0, 5).join('|').slice(0, 56),
      String(t.region ?? '').slice(0, 8),
      (t.genres ?? []).slice(0, 2).join('|').slice(0, 20),
      String(t.alias ?? '').slice(0, 120),
    ]);
    let nSearch = 0;
    for (let i = 0; i < encRows.length; i += SEARCH_CHUNK) {
      await writeFile(path.join(outDir, `search-${nSearch}.json`), JSON.stringify(encRows.slice(i, i + SEARCH_CHUNK)));
      nSearch++;
    }
    // 後台片庫清單（/admin 唔再 inline 全庫 JSON；每塊 50,000 部，避免 HTML 超 CF Pages 25MiB 單檔上限）
    const ADMIN_CHUNK = 50000;
    let nAdmin = 0;
    for (let i = 0; i < allRows.length; i += ADMIN_CHUNK) {
      const slice = allRows.slice(i, i + ADMIN_CHUNK).map((t) => [
        t.slug,
        String(t.name ?? '').slice(0, 60),
        String(t.nameTw ?? '').slice(0, 60),
        t.kind,
        String(t.status ?? '').slice(0, 24),
        String(t.poster ?? ''),
      ]);
      await writeFile(path.join(DIST_LIB, `admin-${nAdmin}.json`), JSON.stringify(slice));
      nAdmin++;
    }
    await writeFile(path.join(DIST_LIB, 'admin-index.json'), JSON.stringify({ n: nAdmin, total: allRows.length }));
    // 種子片一定要喺第一個 chunk（搜尋第一塊就有），上面 allRows 已排最前，唔使特別處理
    try {
      await rm(path.join(DIST_LIB, 'seed.json'));
    } catch {}
    // 榜單補名用（全部 slug → 名／類／年／圖／分）：14 MB → 8.2 MB raw
    await writeFile(
      path.join(outDir, 'rank.json'),
      JSON.stringify(encRows.map((r) => [r[0], r[1], r[2], r[3], r[4], r[5], r[7]]))
    );
    // 追劇更新提醒用（slug → status）：以前 1.85 MB inline 落首頁，改為按需 fetch
    await writeFile(
      path.join(outDir, 'status.json'),
      JSON.stringify(Object.fromEntries(allRows.map((t) => [t.slug, String(t.status ?? '').slice(0, 14)])))
    );
    // 指標檔刻意寫兩份：目錄內一份（debug 用）、/lib/idx-meta.json 一份（前端實際讀）。
    // 放喺 hash 目錄之外，係為咗唔想食到 /lib/idx/* 嘅 immutable 快取。
    await writeFile(
      path.join(outDir, 'meta.json'),
      JSON.stringify({ dir: `/lib/idx/${hash}`, n: nSearch, total: encRows.length, hosts })
    );
    await writeFile(
      path.join(DIST_LIB, 'idx-meta.json'),
      JSON.stringify({ dir: `/lib/idx/${hash}`, n: nSearch, total: encRows.length, hosts })
    );
  }

  // ── 3.57 老虎機／今晚睇乜 候選索引（2026-12-20 Phase 1）──
  //   dist/lib/spin-<kind>-<n>.json — 每行 12 欄，同 facet 一樣 500 部一塊：
  //     [slug, name, nameTw, year, region, genres(join|), rating, status, poster, aliveLines, episodes, hook]
  //   只收「真可播」候選：有海報、有評分（>= 5）、年份 1990–今年、至少一條非 dead 且有 URL 嘅線路、
  //   名稱唔係預告／花絮、唔係單字垃圾名。其餘長尾留返 /search。
  //   spin-index.json — { kind: [塊數, 總數] }，幾百 bytes，前端開頁只 fetch 呢個 + 用嗰個 kind 嘅塊。
  {
    for (const dir of [PUB, DIST_LIB]) {
      try {
        for (const f of await readdir(dir)) if (/^spin-(\w+-\d+|index)\.json$/.test(f)) await rm(path.join(dir, f));
      } catch {}
    }
    const thisYear = new Date().getFullYear();
    const spinIndex = {};
    const spinRow = (t) => {
      const alive = (t.lines ?? []).filter(
        (l) => l.health !== 'dead' && l.episodes?.length && l.episodes.some((e) => e && e.url)
      );
      return [
        t.slug,
        String(t.name ?? '').slice(0, 40),
        String(t.nameTw ?? '').slice(0, 40),
        t.year || 0,
        String(t.region ?? '').slice(0, 8),
        (t.genres ?? []).slice(0, 3).join('|').slice(0, 24),
        Number(t.rating) || 0,
        String(t.status ?? '').slice(0, 14),
        t.poster || '',
        alive.length,
        t.episodes || 0,
        String(t.synopsis ?? '')
          .replace(/<[^>]+>/g, '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 72),
      ];
    };
    const spinOk = (t) => {
      if (!t?.poster || !(Number(t.rating) >= 5)) return false;
      if (!t.year || t.year < 1990 || t.year > thisYear) return false;
      const nm = String(t.name ?? '').trim();
      if (nm.length < 2 || /预告|花絮|彩蛋|幕后|拍摄特辑|先导|抢先/.test(nm)) return false;
      const alive = (t.lines ?? []).filter(
        (l) => l.health !== 'dead' && l.episodes?.length && l.episodes.some((e) => e && e.url)
      );
      return alive.length > 0;
    };
    for (const kind of ['tv', 'movie', 'anime', 'variety', 'short']) {
      const items = rows.filter((t) => t?.kind === kind && spinOk(t));
      if (!items.length) continue;
      let n = 0;
      for (let i = 0; i < items.length; i += FACET_SIZE) {
        const body = JSON.stringify(items.slice(i, i + FACET_SIZE).map(spinRow));
        const name = `spin-${kind}-${n}.json`;
        await writeFile(path.join(PUB, name), body);
        await writeFile(path.join(DIST_LIB, name), body);
        n++;
      }
      spinIndex[kind] = [n, items.length];
    }
    const spinIdxBody = JSON.stringify(spinIndex);
    await writeFile(path.join(PUB, 'spin-index.json'), spinIdxBody);
    await writeFile(path.join(DIST_LIB, 'spin-index.json'), spinIdxBody);
  }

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
  // sitemap 只收 ≥3 部作品嘅演員（2 部作品頁仍可訪問但 noindex,follow，減少 thin pages 食 crawl budget）
  const starSitemapNames = starNames.filter((n) => (starMap.get(n)?.length ?? 0) >= 3);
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

  // ── 5. 演員 sitemap（/star/<名> 只收 ≥3 部作品，2 部作品頁 noindex — 拆 5 萬一檔）──
  const STAR_CAP = 50_000;
  const nStarFiles = Math.ceil(starSitemapNames.length / STAR_CAP);
  for (let i = 0; i < nStarFiles; i++) {
    const entries = starSitemapNames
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

  // ── 6. CF Pages 單檔 25 MiB 保險（以前 chunk-0 27.4 MiB 要 deploy 到一半先爆）──
  const { stat } = await import('node:fs/promises');
  const LIMIT = 24 * 1024 * 1024;
  const oversized = [];
  const stack = ['dist'];
  while (stack.length) {
    const dir = stack.pop();
    let ents = [];
    try {
      ents = await readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of ents) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) stack.push(p);
      else {
        try {
          const st = await stat(p);
          if (st.size > LIMIT) oversized.push(`${p} (${(st.size / 1048576).toFixed(1)} MiB)`);
        } catch {}
      }
    }
  }
  if (oversized.length) {
    throw new Error(`dist 有檔案超過 24 MiB（CF Pages 上限 25 MiB）：\n  ${oversized.join('\n  ')}`);
  }

  console.log(
    `postbuild: ${rows.length} 部 → ${nChunks} 個分塊 · static watch 頁 ${staticSlugs.length} 部 · sitemap-tail ${tail.length} 條 URL（${nFiles} 檔）· 演員 sitemap ${starSitemapNames.length}/${starAll} 名（≥3 部；chunks ${starChunks.length} / ${nStarFiles} 檔）`
  );
};

run();
