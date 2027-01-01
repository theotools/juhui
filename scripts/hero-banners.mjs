/**
 * Hero 橫向 banner 產生器（免 API key）
 *
 * 片源只提供豎版海報，冇 landscape 圖；呢個 script 幫首頁 hero 候選片整 16:9 橫圖：
 *   1) 優先 Douban 劇照（subject_suggest 搵 id → rexxar photos type=S，揀橫圖）
 *   2) 冇劇照就由第一集 m3u8 抽畫面（經自己 /m3u8 proxy 拎 playlist + TS，再餵 ffmpeg 出 JPEG）
 *   3) 都失敗就留返做 fallback（hero 會用海報 blur 底）
 *
 * 輸出：
 *   public/hero/<hash>.webp   — 1600×900 WebP
 *   src/data/hero-banners.json — { slug: { src: '/hero/xxx.webp', source, at } }
 *
 * 用法：
 *   node scripts/hero-banners.mjs
 *   HERO_BANNERS=20 node scripts/hero-banners.mjs
 *   FORCE=1 node scripts/hero-banners.mjs     # 舊圖都重新整
 */
import { readFile, writeFile, mkdir, readdir, rm, access } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createHash, createDecipheriv } from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';
import { loadTitleMeta, applyTitleMeta } from './title-meta.mjs';

const LIB = 'src/data/generated/library.json';
const OUT_DIR = 'public/hero';
const MANIFEST = 'src/data/hero-banners.json';
const SITE = (process.env.SITE_URL || 'https://juhuitv.app').replace(/\/$/, '');
const MAX = Math.max(1, Math.min(40, Number(process.env.HERO_BANNERS ?? 20) || 20));
const FORCE = process.env.FORCE === '1';
const ONLY = String(process.env.HERO_SLUGS ?? process.env.HERO_SLUG ?? '').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';

let lib = [];
try {
  lib = JSON.parse(await readFile(LIB, 'utf8'));
} catch {
  console.log('冇 library.json，跳過 hero-banners');
  process.exit(0);
}
if (!lib.length) {
  console.log('library.json 係空，跳過 hero-banners');
  process.exit(0);
}
// 同 index.astro 一樣：套用 title-meta 補 rating／genres，否則新片冇 rating 會被 heroOk 篩走
lib = applyTitleMeta(lib, await loadTitleMeta());

/* ---------- 揀候選：同 index.astro 一樣嘅 heroOk + heatScore，各 kind 平衡 ---------- */
const thisYear = new Date().getFullYear();
const yMin = thisYear - 6;
const heroOk = (t) => {
  if (!t.poster || t.year < yMin || t.year > thisYear) return false;
  if ((t.rating ?? 0) < 7 || (t.rating ?? 0) > 9.5) return false;
  if (/预告|預告|花絮|彩蛋|幕后|幕後|拍摄特辑|拍攝特輯|先导|先導/.test(t.name)) return false;
  if (t.name.trim().length < 2 || /合集|抢先|搶先|先行版|无修|無修|连载中$|連載中$/.test(t.name)) return false;
  const realLines = (t.lines ?? []).filter((l) => l.health !== 'dead' && l.episodes?.length);
  if (!realLines.length) return false;
  if (!realLines.some((l) => !!l.episodes[0]?.url)) return false;
  const maxEps = Math.max(...realLines.map((l) => l.episodes.length));
  if (realLines.length < 2 && maxEps < 3) return false;
  const recent = Math.max(t.updatedAt ?? 0, t.lastSeen ?? 0);
  return recent > Date.now() - 30 * 86400_000;
};
const heatScore = (t) => {
  const lines = (t.lines ?? []).filter((l) => l.health !== 'dead').length;
  const eps = Math.min(24, t.episodes ?? 1);
  const airing = !/(完結|完结|已完结|已完結|HD国语版|HD國語版|HD中字|正片)$/.test(t.status ?? '') ? 200 : 0;
  return lines * 10 + Math.round((t.views ?? 0) / 500) + eps + airing;
};
const byHeat = lib.filter(heroOk).sort(
  (a, b) => heatScore(b) - heatScore(a) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0)
);
const KINDS = ['tv', 'movie', 'anime', 'short', 'variety'];
const pools = Object.fromEntries(KINDS.map((k) => [k, []]));
for (const t of byHeat) {
  const arr = pools[t.kind] ?? (pools[t.kind] = []);
  if (arr.length < 8) arr.push(t);
}
const queue = [];
const seen = new Set();
for (let i = 0; i < 8; i++) {
  for (const k of KINDS) {
    const t = pools[k]?.[i];
    if (t && !seen.has(t.slug)) {
      seen.add(t.slug);
      queue.push(t);
    }
  }
}
const onlyList = ONLY.split(',').map((s) => s.trim()).filter(Boolean);
const libBySlug = new Map(lib.map((t) => [t.slug, t]));
const candidates = onlyList.length ? onlyList.map((s) => libBySlug.get(s)).filter(Boolean) : queue;
const maxMake = onlyList.length ? onlyList.length : MAX;

/* ---------- 小工具 ---------- */
const proxied = (u) => `${SITE}/m3u8?u=${encodeURIComponent(u)}`;
const exists = async (p) => {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
};
const normName = (s) =>
  String(s ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '');

/** 去掉畫質／語言後綴（4K、国语、粤语、中字…）再搵 Douban */
const cleanName = (s) => {
  let x = String(s ?? '').replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 5; i++) {
    const y = x
      .replace(/\s*(?:4K|1080P?|720P?|HD|BD|TS|国语版?|粤语版?|中字版?|中文字幕|国粤双语|双语|超清|高清|蓝光|完整版|电影版|剧场版)\s*$/i, '')
      .trim();
    if (y === x) break;
    x = y;
  }
  return x || String(s ?? '').trim();
};

async function fetchBuf(url, { referer = '', timeout = 20000 } = {}) {
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: '*/*', ...(referer ? { Referer: referer } : {}) },
      signal: AbortSignal.timeout(timeout),
    });
    if (!r.ok) return null;
    const b = Buffer.from(await r.arrayBuffer());
    return b.length > 800 ? b : null;
  } catch {
    return null;
  }
}

async function fetchText(url, timeout = 15000, headers = {}) {
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': UA, ...headers },
      signal: AbortSignal.timeout(timeout),
    });
    if (!r.ok) return null;
    return await r.text();
  } catch {
    return null;
  }
}

/* ---------- 1) Douban 劇照 ---------- */
async function findDoubanId(t) {
  const names = [...new Set([cleanName(t.name), String(t.name ?? '').trim()].filter(Boolean))];
  for (const q of names) {
    await sleep(500);
    const txt = await fetchText(
      `https://movie.douban.com/j/subject_suggest?q=${encodeURIComponent(q)}`,
      10000,
      { Referer: 'https://movie.douban.com/' }
    ).catch(() => null);
    if (!txt) continue;
    let arr = [];
    try {
      arr = JSON.parse(txt);
    } catch {
      continue;
    }
    if (!Array.isArray(arr) || !arr.length) continue;
    const want = normName(q);
    let best = null;
    let bestS = 0;
    for (const x of arr) {
      const tt = normName(x.title);
      if (!tt) continue;
      let s = 0;
      if (tt === want) s = 100;
      else if (tt.includes(want) || want.includes(tt)) s = 60;
      else if (x.sub_title && normName(x.sub_title) === normName(t.name)) s = 50;
      if (!s) continue;
      const yr = Number(String(x.year ?? '').slice(0, 4)) || 0;
      if (yr && t.year && Math.abs(yr - t.year) <= 1) s += 30;
      if (t.year && yr === t.year) s += 10;
      if ((x.type === 'movie') === (t.kind === 'movie')) s += 10;
      if (s > bestS) {
        bestS = s;
        best = x;
      }
    }
    if (best && bestS >= 70) return String(best.id);
    if (best) continue;
  }
  return '';
}

async function doubanStill(t) {
  let id = /^\d{5,}$/.test(String(t.douban ?? '')) ? String(t.douban) : '';
  if (!id) id = await findDoubanId(t);
  if (!id) return null;
  await sleep(450);
  const jtxt = await fetchText(
    `https://m.douban.com/rexxar/api/v2/movie/${id}/photos?type=S&count=30`,
    12000,
    {
      'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X)',
      Referer: `https://movie.douban.com/subject/${id}/`,
    }
  ).catch(() => null);
  if (!jtxt) return null;
  let j = null;
  try {
    j = JSON.parse(jtxt);
  } catch {
    return null;
  }
  const photos = (j?.photos ?? [])
    .map((p) => ({ url: p?.image?.large?.url, w: p?.image?.large?.width ?? 0, h: p?.image?.large?.height ?? 0 }))
    .filter((p) => p.url && p.w >= 1000 && p.w >= p.h * 1.45)
    .sort((a, b) => b.w - a.w);
  if (!photos.length) return null;
  for (const p of photos.slice(0, 3)) {
    const buf =
      (await fetchBuf(p.url, { referer: `https://movie.douban.com/subject/${id}/`, timeout: 35000 })) ||
      (await fetchBuf(`${SITE}/img/ext?u=${encodeURIComponent(p.url)}`, { timeout: 20000 }));
    if (buf) return buf;
  }
  return null;
}

/* ---------- 2) 影片抽幀（經自己 proxy 拎 playlist + TS，餵 ffmpeg） ---------- */
function parseAttrs(s) {
  const out = {};
  for (const m of String(s).matchAll(/([A-Z-]+)=("[^"]*"|[^,]*)/g)) {
    out[m[1]] = m[2].replace(/^"|"$/g, '');
  }
  return out;
}

async function loadMediaPlaylist(epUrl) {
  let cur = proxied(epUrl);
  let txt = await fetchText(cur);
  if (!txt || !txt.includes('#EXTM3U')) return null;
  // master → 揀最高 bandwidth 嘅子 playlist
  if (/#EXT-X-STREAM-INF/.test(txt)) {
    const lines = txt.split(/\r?\n/).map((s) => s.trim());
    let best = null;
    for (let i = 0; i < lines.length; i++) {
      if (!lines[i].startsWith('#EXT-X-STREAM-INF')) continue;
      const bw = Number(parseAttrs(lines[i].slice(lines[i].indexOf(':') + 1)).BANDWIDTH ?? 0);
      for (let k = i + 1; k < lines.length; k++) {
        if (lines[k] && !lines[k].startsWith('#')) {
          if (!best || bw > best.bw) best = { uri: lines[k], bw };
          break;
        }
      }
    }
    if (!best) return null;
    cur = new URL(best.uri, cur).href;
    txt = await fetchText(cur);
    if (!txt || !txt.includes('#EXTM3U')) return null;
  }
  const lines = txt.split(/\r?\n/).map((s) => s.trim());
  const segs = [];
  let dur = 0;
  let key = null;
  let keyUrl = null;
  let seq = Number((txt.match(/#EXT-X-MEDIA-SEQUENCE:(\d+)/) ?? [])[1] ?? 0);
  for (const l of lines) {
    if (l.startsWith('#EXT-X-KEY:')) {
      const a = parseAttrs(l.slice('#EXT-X-KEY:'.length));
      if ((a.METHOD || '').toUpperCase() === 'AES-128' && a.URI) {
        key = { uri: new URL(a.URI, cur).href, iv: a.IV || '' };
      } else if ((a.METHOD || '').toUpperCase() === 'NONE') {
        key = null;
      }
    } else if (l.startsWith('#EXTINF:')) {
      dur = parseFloat(l.slice('#EXTINF:'.length)) || 0;
    } else if (l && !l.startsWith('#')) {
      segs.push({ url: new URL(l, cur).href, dur, seq, key });
      seq++;
      dur = 0;
    }
  }
  if (!segs.length) return null;
  return {
    segs,
    total: segs.reduce((s, x) => s + x.dur, 0),
    getKey: async (sg) => {
      if (!sg.key) return null;
      if (keyUrl !== sg.key.uri) keyUrl = sg.key.uri;
      const kb = await fetchBuf(sg.key.uri, { timeout: 10000 });
      return kb ? { key: kb, ivHex: sg.key.iv, seq: sg.seq } : null;
    },
  };
}

function decryptSegment(buf, k, seq) {
  try {
    const iv = k.ivHex
      ? Buffer.from(k.ivHex.replace(/^0x/i, '').padStart(32, '0'), 'hex')
      : Buffer.from(seq.toString(16).padStart(32, '0'), 'hex');
    const d = createDecipheriv('aes-128-cbc', k.key.subarray(0, 16), iv);
    return Buffer.concat([d.update(buf), d.final()]);
  } catch {
    return null;
  }
}

function tsFrame(tsBuf, timeout = 20000) {
  return new Promise((resolve) => {
    const ff = spawn(
      'ffmpeg',
      ['-hide_banner', '-loglevel', 'error', '-f', 'mpegts', '-i', 'pipe:0', '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'mjpeg', 'pipe:1'],
      { stdio: ['pipe', 'pipe', 'pipe'] }
    );
    const out = [];
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      resolve(v);
    };
    const timer = setTimeout(() => {
      try { ff.kill('SIGKILL'); } catch {}
      finish(null);
    }, timeout);
    ff.stdout.on('data', (d) => out.push(d));
    ff.stderr.on('data', () => {});
    ff.on('error', () => {
      clearTimeout(timer);
      finish(null);
    });
    ff.on('close', (code) => {
      clearTimeout(timer);
      const b = Buffer.concat(out);
      finish(code === 0 && b.length > 2000 ? b : null);
    });
    ff.stdin.on('error', () => {});
    ff.stdin.end(tsBuf);
  });
}

/** 抽幀可能帶上下黑邊（letterbox）— 自動裁走先，hero 滿版會好睇啲 */
async function trimLetterbox(buf) {
  try {
    const img = sharp(buf);
    const meta = await img.metadata();
    const w = meta.width ?? 0;
    const h = meta.height ?? 0;
    if (!w || !h) return buf;
    const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
    const ch = info.channels;
    const sx = Math.max(1, Math.floor(w / 80));
    const sy = Math.max(1, Math.floor(h / 80));
    const rowBright = (y) => {
      let s = 0;
      let n = 0;
      for (let x = 0; x < w; x += sx) {
        const i = (y * w + x) * ch;
        s += (data[i] + data[i + 1] + data[i + 2]) / 3;
        n++;
      }
      return s / n;
    };
    const colBright = (x) => {
      let s = 0;
      let n = 0;
      for (let y = 0; y < h; y += sy) {
        const i = (y * w + x) * ch;
        s += (data[i] + data[i + 1] + data[i + 2]) / 3;
        n++;
      }
      return s / n;
    };
    let top = 0;
    while (top < h * 0.25 && rowBright(top) < 10) top++;
    let bottom = h - 1;
    while (bottom > h * 0.75 && rowBright(bottom) < 10) bottom--;
    let left = 0;
    while (left < w * 0.15 && colBright(left) < 8) left++;
    let right = w - 1;
    while (right > w * 0.85 && colBright(right) < 8) right--;
    if (top || bottom < h - 1 || left || right < w - 1) {
      const cw = Math.max(1, right - left + 1);
      const ch2 = Math.max(1, bottom - top + 1);
      if (cw >= w * 0.5 && ch2 >= h * 0.5) {
        return await sharp(buf).extract({ left, top, width: cw, height: ch2 }).toBuffer();
      }
    }
  } catch {}
  return buf;
}

async function frameScore(buf) {
  try {
    const st = await sharp(buf).stats();
    const ch = st.channels ?? [];
    const mean = ch.length ? ch.reduce((s, c) => s + c.mean, 0) / ch.length : 128;
    const ent = st.entropy ?? (ch.length ? ch.reduce((s, c) => s + c.stdev, 0) / ch.length : 0);
    if (mean < 18 || mean > 240) return -1;
    return ent;
  } catch {
    return -1;
  }
}

async function videoFrame(t) {
  const lines = (t.lines ?? []).filter((l) => l.health !== 'dead' && l.episodes?.length && l.episodes[0]?.url);
  for (const line of lines.slice(0, 3)) {
    const pl = await loadMediaPlaylist(line.episodes[0].url);
    if (!pl || pl.total < 20) continue;
    // 揀 3 個時間點（避開片頭）
    const fracs = [0.16, 0.34, 0.52];
    let best = null;
    let bestS = -1;
    for (const f of fracs) {
      const target = pl.total * f;
      let acc = 0;
      let seg = null;
      for (const sg of pl.segs) {
        acc += sg.dur;
        if (acc >= target) {
          seg = sg;
          break;
        }
      }
      if (!seg) continue;
      let buf = await fetchBuf(seg.url, { timeout: 20000 });
      if (!buf) continue;
      if (seg.key) {
        const k = await pl.getKey(seg);
        if (!k) continue;
        buf = decryptSegment(buf, k, seg.seq);
        if (!buf) continue;
      }
      const jpg = await tsFrame(buf);
      if (!jpg) continue;
      const clean = await trimLetterbox(jpg);
      const s = await frameScore(clean);
      if (s > bestS) {
        bestS = s;
        best = clean;
      }
    }
    if (best) return best;
  }
  return null;
}

/* ---------- 主流程 ---------- */
await mkdir(OUT_DIR, { recursive: true });
let prev = {};
try {
  prev = JSON.parse(await readFile(MANIFEST, 'utf8'));
} catch {}

// 保留舊有 banner（檔案仍在），避免每日 incremental run 清走唔喺今輪 queue 嘅 hero 圖
const next = {};
for (const [slug, v] of Object.entries(prev)) {
  if (v?.src && (await exists(path.join(OUT_DIR, path.basename(v.src))))) next[slug] = v;
}
let made = 0;
for (const t of candidates) {
  if (made >= maxMake) break;
  const hash = createHash('sha1').update(t.slug).digest('hex').slice(0, 10);
  const file = `${hash}.webp`;
  const outFile = path.join(OUT_DIR, file);
  if (!FORCE && prev[t.slug] && (await exists(outFile))) {
    next[t.slug] = prev[t.slug];
    made++;
    console.log(`= [keep] ${t.slug}`);
    continue;
  }
  let buf = null;
  let source = '';
  try {
    buf = await doubanStill(t);
    if (buf) source = 'douban';
  } catch {}
  if (!buf) {
    try {
      buf = await videoFrame(t);
      if (buf) source = 'frame';
    } catch {}
  }
  if (!buf) {
    console.log(`✗ 冇橫圖：${t.slug}`);
    continue;
  }
  try {
    await sharp(buf)
      .resize(1600, 900, { fit: 'cover', position: 'attention' })
      .webp({ quality: 78 })
      .toFile(outFile);
    next[t.slug] = { src: `/hero/${file}`, source, at: new Date().toISOString().slice(0, 10) };
    made++;
    console.log(`✓ [${source}] ${t.slug}`);
  } catch (e) {
    console.log(`✗ 寫入失敗 ${t.slug}: ${e.message}`);
  }
  await sleep(250);
}

// 清走唔再用嘅舊 banner file（保持 public/hero 細）
try {
  const keep = new Set(Object.values(next).map((v) => path.basename(v.src)));
  for (const f of await readdir(OUT_DIR)) {
    if (f.endsWith('.webp') && !keep.has(f)) await rm(path.join(OUT_DIR, f), { force: true });
  }
} catch {}

await mkdir(path.dirname(MANIFEST), { recursive: true });
await writeFile(MANIFEST, JSON.stringify(next, null, 2) + '\n');
console.log(`\n✓ hero banners：${Object.keys(next).length} 部 → ${MANIFEST}`);
