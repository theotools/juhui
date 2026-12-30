import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { Converter } from 'opencc-js';

/**
 * macCMS 採集：多源抓取 → 以「片名+年份」去重 → 同片多源合併線路
 *
 *   npm run sync
 *   MAX_PAGES=10 npm run sync
 *   STALE_DAYS=0 npm run sync     # 唔要舊片清理
 */
const CFG = await import('./sources.mjs').catch(() => null);
if (!CFG) {
  console.error('✗ 找唔到 scripts/sources.mjs');
  process.exit(1);
}

const { sources, IMAGE_PROXY, STALE_DAYS } = CFG;
const MAX_PAGES = Number(process.env.MAX_PAGES ?? CFG.DEFAULT_MAX_PAGES ?? 40);
/** DEEP_IDS 指定嘅深度源抓幾頁（經典片大庫）；未設就用返 MAX_PAGES */
const DEEP_PAGES = Number(process.env.DEEP_PAGES ?? MAX_PAGES);
/** 只跑指定源（逗號分隔），用嚟做深庫 backfill 唔使重跑全部源 */
const ONLY_IDS = new Set(
  String(process.env.ONLY_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);
/** 深庫 archive 模式：指定源抓晒所有頁（配合 ONLY_IDS / ARCHIVE_PAGES），新片 keep:true 保留舊片 */
const ARCHIVE_IDS = new Set(
  String(process.env.ARCHIVE_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);
const ARCHIVE_PAGES = Math.max(1, Number(process.env.ARCHIVE_PAGES ?? 20000) || 20000);
/** 年份向深庫：ARCHIVE_YEARS=1950-2015（或 1990,1995,2000）→ 對支援 year filter 嘅源逐年抓晒舊片 */
const ARCHIVE_YEARS = (() => {
  const raw = String(process.env.ARCHIVE_YEARS ?? '').trim();
  if (!raw) return [];
  const out = [];
  for (const part of raw.split(',')) {
    const m = /^(\d{4})\s*-\s*(\d{4})$/.exec(part.trim());
    if (m) {
      const a = Number(m[1]);
      const b = Number(m[2]);
      for (let y = Math.min(a, b); y <= Math.max(a, b); y++) out.push(y);
    } else if (/^\d{4}$/.test(part.trim())) out.push(Number(part.trim()));
  }
  return [...new Set(out)].sort((a, b) => b - a);
})();
const OUT = 'src/data/generated/library.json';
const STATUS = 'src/data/generated/source-status.json';
const CONCURRENCY = Math.max(1, Math.min(8, Number(process.env.CONCURRENCY ?? 3) || 3));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!sources.length) {
  console.warn('⚠️ scripts/sources.mjs 冇任何源，唔會寫入新資料。');
  console.warn('   加返一兩個 macCMS 接口再跑 npm run sync。');
  process.exit(0);
}

/** 主分類 regex（順序有意義；tv 用「剧$」避免把「剧情」誤判成劇集） */
const KIND_RULES = [
  [/短剧|竖屏|微短/, 'short'],
  [/动漫|动画|番/, 'anime'],
  [/综艺|真人秀|记录片?|纪录片|演唱会/, 'variety'],
  [/电影|片$|剧场版/, 'movie'],
  [/剧$|连续|電視|电视/, 'tv'],
];
/** 短劇子分類（mangguo 等源冇 type_pid，只可以靠名認；唔加就會跌返 tv） */
const SHORT_EXTRA =
  /都市脑洞|女恋总裁|闪婚离婚|现代言情|反转爽文|古装仙侠|重生民国|穿越年代|女频恋爱|漫剧|爽文短剧|反转爽剧|年代穿越|脑洞悬疑|现代都市|言情总裁|重生|闪婚|穿越/;
/** 唔要嘅類型：體育／倫理／寫真／福利／預告／解說／擦邊 等 */
const EXCLUDE_TYPE = /伦理|理论|写真|福利|两性|体育|足球|篮球|台球|斯诺克|网球|赛事|预告|解说|新闻|资讯|擦边|片花|花絮/;

/** 回傳 kind | 'exclude' | null */
const classifyName = (t = '') => {
  const s = String(t ?? '').trim();
  if (!s) return null;
  if (EXCLUDE_TYPE.test(s)) return 'exclude';
  if (SHORT_EXTRA.test(s)) return 'short';
  for (const [re, k] of KIND_RULES) if (re.test(s)) return k;
  return null;
};
const kindByName = (t) => {
  const k = classifyName(t);
  return k && k !== 'exclude' ? k : null;
};

/**
 * 備援 API 域：src.api 係主域，src.apis 係已實測嘅備份域。
 * 任何一個 network error／timeout／HTTP 非 2xx／唔係合法 JSON(XML) 就試下一個，
 * 今輪成功嘅域記入 workingApi，之後嘅頁數優先打返佢（唔會拖慢正常情況）。
 */
const workingApi = new Map();
function apiBases(src) {
  const all = [src.api, ...(Array.isArray(src.apis) ? src.apis : [])].filter(Boolean);
  const w = workingApi.get(src.id);
  return w && all.includes(w) ? [w, ...all.filter((x) => x !== w)] : all;
}
function parseJsonLoose(text) {
  try {
    return JSON.parse(text);
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    throw new Error('not json');
  }
}

/**
 * 由 macCMS `?ac=list` 嘅 class 表建 type_id → kind（連子分類）。
 * 咁就唔使逐個子分類開 cat job（每次 sync 可省幾百個 request），
 * 亦可以準確過濾 體育／倫理／寫真／福利 等雜類；mangguo 呢類冇 type_pid 嘅就用名 regex。
 */
async function fetchTypeKinds(src) {
  for (const base of apiBases(src)) {
    try {
      const u = new URL(base);
      u.searchParams.set('ac', 'list');
      u.searchParams.set('pg', '1');
      if (src.key) u.searchParams.set('key', src.key);
      const r = await fetch(u.href, {
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) continue;
      const text = await r.text();
      let j = null;
      try {
        j = parseJsonLoose(text);
      } catch {
        continue;
      }
      workingApi.set(src.id, base);
      const classes = j?.class;
      if (!Array.isArray(classes) || !classes.length) return new Map();

    const byId = new Map(classes.map((c) => [Number(c.type_id), c]));
    const rootOf = (id) => {
      let c = byId.get(Number(id));
      let guard = 0;
      while (c && Number(c.type_pid) > 0 && byId.has(Number(c.type_pid)) && guard++ < 6) {
        c = byId.get(Number(c.type_pid));
      }
      return c;
    };
    const out = new Map();
    for (const c of classes) {
      const own = classifyName(c.type_name);
      let k = null;
      if (own === 'exclude') k = null;
      else if (own) k = own;
      else {
        const rk = classifyName(rootOf(c.type_id)?.type_name);
        k = rk && rk !== 'exclude' ? rk : null;
      }
      out.set(Number(c.type_id), k);
    }
    return out;
  } catch {
    continue;
  }
  }
  return new Map();
}

const strip = (h = '') =>
  String(h)
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

/** macCMS vod_sub（又名／英文原名）＋ vod_en（拼音／英文）→ 搜尋別名（俾搜尋頁食） */
const cleanAlias = (s = '') =>
  String(s ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;#0*39;|&#0*39;|&#x27;|&apos;/gi, "'")
    .replace(/&amp;quot;/gi, '"')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
const aliasOf = (v) => {
  const sub = cleanAlias(v?.vod_sub);
  const en = cleanAlias(v?.vod_en);
  return [sub, en].filter(Boolean).join(' / ').slice(0, 120);
};

const slugify = (name, year) =>
  `${String(name)
    .replace(/[^\p{Script=Han}\w]+/gu, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)}-${year || 0}`;

/** 種子片名 normalize —— 用嚟同採集做「跨源片名合併」對比 */
const normTitle = (s) =>
  String(s ?? '')
    // 去掉「第N季」「第N集」「S1」「Season X」等後綴
    .replace(/第[一二三四五六七八九十\d]+[季集]/g, '')
    .replace(/Season\s*\d+/gi, '')
    .replace(/\s+/g, '')
    .replace(/[\s·・:：,，.。·\-—_()（）\[\]【】]/g, '')
    .toLowerCase();

/**
 * 跨源合併 key（2026-12-22）：
 *  - 源有提供 vod_douban_id → 用豆瓣 ID 做 key（最準）
 *  - 否則用「簡繁統一 + NFKC + 去標點/空格 + lowercase」片名 + 年份；保留季數，避免 S1/S2 誤合
 *  - 只做 exact normalized match，唔做 fuzzy
 */
const t2s = Converter({ from: 't', to: 'cn' });
const mergeName = (s) =>
  t2s(String(s ?? ''))
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '');
const mergeKeyOf = (name, year, douban) => {
  const d = String(douban ?? '').trim();
  if (/^\d{4,}$/.test(d)) return `db:${d}`;
  const nm = mergeName(name);
  if (!nm) return '';
  return `t:${nm}|${Number(year) || 0}`;
};

/** 同片多源／重複舊資料：按 URL 去重併入線路，撞線名加 source 後綴 */
function addLines(target, lines, sourceId) {
  if (!Array.isArray(target.lines)) target.lines = [];
  const seenNames = new Set(target.lines.map((l) => l.name));
  const seenUrls = new Set(target.lines.flatMap((l) => (l.episodes ?? []).map((e) => e.url)).filter(Boolean));
  for (const raw of lines ?? []) {
    const urls = (raw.episodes ?? []).map((e) => e.url).filter(Boolean);
    if (!urls.length || urls.every((u) => seenUrls.has(u))) continue;
    let nm = raw.name;
    if (seenNames.has(nm)) nm = `${nm} (${sourceId})`;
    while (seenNames.has(nm)) nm += '²';
    target.lines.push({ ...raw, name: nm });
    seenNames.add(nm);
    for (const u of urls) seenUrls.add(u);
  }
}

const posterOf = (url) => (IMAGE_PROXY && url ? `${IMAGE_PROXY}${encodeURIComponent(url)}` : url);

/**
 * 播放 URL normalize：
 * - 红牛(hnm3u8)/金鹰(jinyingm3u8) 嘅 play URL 係 /play/xxx 短鏈，
 *   要補 /index.m3u8 先係真 HLS（2026-12-16 實測，唔補會播唔到）
 */
function normalizePlayUrl(url, lineName = '') {
  let u = String(url ?? '').trim();
  if (/\/play\/[a-zA-Z0-9]+$/.test(u)) u += '/index.m3u8';
  return u;
}

/**
 * Region 歸類 — 採集源嘅 vod_area 係原始國家名（美国/英国/法国/香港…），
 * 分類頁「欧美/华语/日韩」chip 要歸好類先對得中。
 * 2026-12-16 bug：电影揀「欧美」得 4 部，其實有 3,481 部收咗美英法…冇人歸類！
 */
const WEST_REGIONS = [
  '美国', '英国', '英', '法国', '德国', '德', '加拿大', '意大利', '西班牙', '俄罗斯', '苏联',
  '澳大利亚', '荷兰', '瑞典', '挪威', '丹麦', '芬兰', '爱尔兰', '比利时', '瑞士',
  '奥地利', '波兰', '捷克', '希腊', '葡萄牙', '乌克兰', '匈牙利', '罗马尼亚',
  '新西兰', '巴西', '阿根廷', '墨西哥', '南非', '土耳其', '冰岛', '黑山',
];
export function bucketOf(region) {
  const r = String(region ?? '').trim();
  if (!r) return '';
  // 华语：大陸/香港/台灣/內地/國產/港台/澳門（含混合如「中国大陆 / 中国香港」）
  if (/(大陆|内地|香港|台湾|国产|华语|港台|澳门)/.test(r)) return '华语';
  // 日韓分兩桶：tv 頁有「韩国」「日本」獨立 chip，fanbase 想分開揀
  if (r === '日韩' || r === '日本' || /^(日本)/.test(r)) return '日本';
  if (r === '韩国' || r === '韩' || /^(韩国)/.test(r)) return '韩国';
  if (WEST_REGIONS.some((w) => r.includes(w))) return '欧美';
  // 其他（泰国/印度等）：保留原值，前端顯示 raw、篩選當「其他」
  return r;
}

/** 演職員：macCMS 的 vod_director / vod_actor，用「,、/」切 */
const splitCast = (raw, max) =>
  String(raw ?? '')
    .split(/[,，、\/]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, max);

/** vod_play_from / vod_play_url → Line[] */
function parseLines(from, urls, weight, onlyLines = null) {
  const allow = Array.isArray(onlyLines) && onlyLines.length ? new Set(onlyLines.map((s) => String(s).toLowerCase())) : null;
  const froms = String(from ?? '').split('$$$').filter(Boolean);
  const groups = String(urls ?? '').split('$$$');
  return froms
    .map((rawName, i) => {
      const episodes = String(groups[i] ?? '')
        .split('#')
        .map((seg, n) => {
          const idx = seg.indexOf('$');
          if (idx < 0) {
            // 有啲源（例如如意部分片）第一集冇「集名$」前綴，直接係 URL
            const url = normalizePlayUrl(seg.trim(), rawName);
            if (!url || !/\.(m3u8|mp4)(\?|$)/i.test(url)) return null;
            return { n: n + 1, label: String(n + 1), url };
          }
          const label = seg.slice(0, idx).trim();
          const url = normalizePlayUrl(seg.slice(idx + 1).trim(), rawName);
          if (!url || !/\.(m3u8|mp4)(\?|$)/i.test(url)) return null;
          return { n: n + 1, label: label || String(n + 1), url };
        })
        .filter(Boolean);
      return {
        name: rawName.replace(/\s+/g, ' ').trim().slice(0, 24) || `線路 ${String.fromCharCode(65 + i)}`,
        weight,
        episodes,
      };
    })
    .filter((l) => l.episodes.length && (!allow || allow.has(l.name.toLowerCase())));
}

/**
 * yzzy（最大資源）係 XML-only：解析 <rss><list><video> 做成同 JSON 一樣嘅 shape。
 * macCMS XML 欄位映射：name→vod_name、pic→vod_pic、year→vod_year、note→vod_remarks、
 * area→vod_area、type→type_name、dl>dd flag+CDATA→vod_play_from/url、des→vod_content。
 */
function xmlToJson(text) {
  const videos = [...String(text).matchAll(/<video>([\s\S]*?)<\/video>/g)];
  const list = [];
  for (const [, block] of videos) {
    const cdata = (tag) => {
      const m = block.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`));
      return m ? m[1] : '';
    };
    const dds = [...block.matchAll(/<dd flag="([^"]*)"><!\[CDATA\[([\s\S]*?)\]\]><\/dd>/g)];
    list.push({
      vod_name: cdata('name'),
      type_name: cdata('type'),
      vod_year: cdata('year'),
      vod_area: cdata('area'),
      vod_score: cdata('score') || undefined,
      vod_remarks: cdata('note'),
      vod_pic: cdata('pic'),
      vod_content: cdata('des'),
      vod_class: cdata('class'),
      vod_actor: cdata('actor'),
      vod_director: cdata('director'),
      // 紅線：唔同 flag 用 $$$ 連接（同 vod_play_from 格式一致）
      vod_play_from: dds.map((d) => d[1]).join('$$$'),
      vod_play_url: dds.map((d) => d[2]).join('$$$'),
    });
  }
  return { list };
}

async function fetchPage(src, page, catId, year) {
  let lastErr = null;
  for (const base of apiBases(src)) {
    try {
      const u = new URL(base);
      // yzzy XML 源用 ac=videolist（一頁已包齊 actor/director/dl 播放欄位，唔使逐條 ac=detail）
      u.searchParams.set('ac', src.xml ? 'videolist' : 'detail');
      u.searchParams.set('pg', String(page));
      if (catId) u.searchParams.set('t', String(catId));
      if (year) u.searchParams.set('year', String(year));
      if (src.key) u.searchParams.set('key', src.key);
      // INCREMENTAL_HOURS：只抓最近 N 小時更新（增量模式 — 快速 sync 用，幾分鐘跑完）
      const hours = Number(process.env.INCREMENTAL_HOURS ?? 0);
      if (hours > 0) u.searchParams.set('h', String(hours));

      const r = await fetch(u, {
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: src.xml ? 'application/xml, text/xml' : 'application/json' },
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const text = await r.text();
      if (src.xml) {
        const json = xmlToJson(text);
        if (!json.list.length && !/recordcount="(\d+)"/.test(text)) throw new Error('not xml');
        workingApi.set(src.id, base);
        return json;
      }
      // 有些站會包 JSONP 或前面有 BOM
      const json = parseJsonLoose(text);
      workingApi.set(src.id, base);
      return json;
    } catch (e) {
      lastErr = e;
      if (workingApi.get(src.id) === base) workingApi.delete(src.id);
    }
  }
  throw lastErr ?? new Error('no api');
}

const now = Date.now();
const lib = new Map();
const deadSources = [];
/** mergeKey → canonical slug（跨源合併：片名有標點／簡繁差異但係同一部片） */
const mergeIndex = new Map();
let mergedDupes = 0;

// DEEP_IDS=wujin 之類（逗號分隔）→ 指定源深度抓（經典片，配合 MAX_PAGES 抓幾千頁）
const deepIds = new Set(
  String(process.env.DEEP_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);

const archivedSlugs = new Set();

// 源健康狀態（actions/cache 會同 library.json 一齊傳）：backup API 記住上次成功域，連續 3 次失敗 quarantine 24h
let sourceStatus = {};
try {
  sourceStatus = JSON.parse(await readFile(STATUS, 'utf8')) || {};
} catch {}
for (const [id, st] of Object.entries(sourceStatus)) {
  if (st?.workingApi) workingApi.set(id, st.workingApi);
}

for (const src of sources) {
  if (ONLY_IDS.size && !ONLY_IDS.has(src.id)) continue;
  const prevSt = sourceStatus[src.id] ?? {};
  if (!ONLY_IDS.size && !ARCHIVE_IDS.size && (prevSt.failCount ?? 0) >= 3 && Date.now() < (prevSt.quarantinedUntil ?? 0)) {
    console.log(`[${src.id}] quarantine 中（連續失敗 ${prevSt.failCount} 次：${prevSt.lastError || 'unknown'}）— 今輪略過`);
    continue;
  }
  let ok = 0;
  let srcPagesOk = 0;
  let srcErr = '';
  // deep 源：嗰條 job 打 keep 旗，佢啲片唔受 STALE_DAYS 誤殺（舊片採集首頁見唔到）
  if (deepIds.has(src.id)) src.deep = true;
  const typeKinds = await fetchTypeKinds(src);
  // 源可以指定 cats（只抓某啲分類，例如索尼 4K 專區），冇就全站
  const catJobs = src.cats?.length ? src.cats.map((c) => ({ ...src, catId: c.t, label: `${c.name}(t=${c.t})` })) : [{ ...src, catId: undefined, label: '全部' }];

  for (const job of catJobs) {
    // 多頁並行抓（CONCURRENCY 控制同時開幾個 request），但逐頁順序併入 lib 保持穩定
    // 深源用 DEEP_PAGES；新源可以用 job.pages 自訂；MAX_PAGES_OVERRIDE 方便本機快速試
    const isArchive = ARCHIVE_IDS.has(job.id);
    if (isArchive) job.archive = true;
    const pageCap = isArchive
      ? ARCHIVE_PAGES
      : Number(process.env.MAX_PAGES_OVERRIDE ?? 0) || job.pages || (job.deep ? DEEP_PAGES : MAX_PAGES);
    const pages = Array.from({ length: Math.min(isArchive ? 30000 : 500, Math.max(1, pageCap)) }, (_, i) => i + 1);
    const fetched = new Map();
    const fetchedList = [];

    let useYears = isArchive && ARCHIVE_YEARS.length > 0;
    if (useYears) {
      // 年份向深庫：逐年抓晒（只適用支援 year filter 嘅源；唔支援會 fallback 普通 archive 頁）
      for (const y of ARCHIVE_YEARS) {
        let first;
        try {
          first = await fetchPage(job, 1, job.catId, y);
        } catch (e) {
          console.warn(`  ${job.id} year ${y} 讀取失敗：${e.reason?.message ?? e.message}`);
          continue;
        }
        if (!first?.list?.length) continue;
        const matches = first.list.filter((v) => Number(String(v.vod_year ?? '').slice(0, 4)) === y).length;
        if (matches < Math.min(3, first.list.length)) {
          console.log(`  ${job.id} 唔支援 year filter（year=${y}）→ 改用普通 archive 頁`);
          fetchedList.length = 0;
          useYears = false;
          break;
        }
        fetchedList.push(first);
        srcPagesOk++;
        const pc = Math.min(Number(first.pagecount) || 1, 5000);
        for (let p = 2; p <= pc; p += CONCURRENCY) {
          const slice = [];
          for (let q = p; q < p + CONCURRENCY && q <= pc; q++) slice.push(q);
          const results = await Promise.allSettled(slice.map((pg) => fetchPage(job, pg, job.catId, y)));
          for (const r of results) {
            if (r.status === 'fulfilled' && r.value?.list?.length) {
              fetchedList.push(r.value);
              srcPagesOk++;
            }
          }
          await sleep(80);
        }
        if (pc > 20) console.log(`  … ${job.id} year ${y}: ${pc} 頁`);
      }
    }
    if (!useYears) {
      for (let i = 0; i < pages.length; i += CONCURRENCY) {
        if (isArchive && i > 0 && i % 1000 === 0) console.log(`  … ${job.id} ${i}/${pages.length} 頁（已併入 ${lib.size} 部）`);
        const slice = pages.slice(i, i + CONCURRENCY);
        const results = await Promise.allSettled(slice.map((pg) => fetchPage(job, pg, job.catId)));
        let stop = false;

        results.forEach((r, k) => {
          const pg = slice[k];
          if (r.status === 'rejected') {
            const reason = String(r.reason?.message ?? r.reason ?? 'page error');
            if (!srcErr) srcErr = reason;
            if (pg === 1) deadSources.push(`${job.id}/${job.label}: ${reason}`);
            stop = true;
            return;
          }
          if (!r.value?.list?.length) {
            stop = true;
            return;
          }
          fetched.set(pg, r.value);
          srcPagesOk++;
        });

        if (stop) break;
        await sleep(120);
      }
    }

    const batches = fetchedList.length
      ? fetchedList
      : [...fetched.keys()].sort((a, b) => a - b).map((k) => fetched.get(k));
    for (const json of batches) {
      for (const v of json?.list ?? []) {
        if (!v?.vod_name || !v?.vod_play_url) continue;
        const tid = Number(v.type_id);
        const kind = typeKinds.size
          ? (typeKinds.has(tid) ? typeKinds.get(tid) : kindByName(v.type_name))
          : kindByName(v.type_name);
        if (!kind) continue;
        const lines = parseLines(v.vod_play_from, v.vod_play_url, job.weight ?? 5, src.onlyLines);
        if (!lines.length) continue;

        const year = Number(String(v.vod_year ?? '').slice(0, 4)) || 0;
        const key = slugify(v.vod_name, year);
        const eps = Math.max(...lines.map((l) => l.episodes.length));
        const dbId = String(v.vod_douban_id ?? '').trim();
        const alias = aliasOf(v);
        const mkey = mergeKeyOf(v.vod_name, year, dbId);

        let prev = lib.get(key);
        if (!prev && mkey) {
          const targetSlug = mergeIndex.get(mkey);
          if (targetSlug && targetSlug !== key) {
            prev = lib.get(targetSlug);
            if (prev) mergedDupes++;
          }
        }
        if (prev) {
          if (mkey) mergeIndex.set(mkey, prev.slug);
          if (job.archive) archivedSlugs.add(prev.slug);
          // 同片多源：按 URL 去重（聚合源／重複抓同一條線唔好再 push），撞名才加後綴
          addLines(prev, lines, src.id);
          const newEps = Math.max(prev.episodes ?? 0, eps);
          const newStatus = String(v.vod_remarks ?? '').slice(0, 40);
          const changed = newEps > (prev.episodes ?? 0) || (newStatus && newStatus !== prev.status && !!prev.status);
          prev.episodes = newEps;
          if (Number(v.vod_hits) || 0) prev.views = Math.max(prev.views ?? 0, Number(v.vod_hits));
          // ── 更新進度日誌（iKanPP 式「更新进度」卡）：status 變化先記，最多 10 條 ──
          // archive backfill 只係補舊片，唔係今日真有新集；唔好寫假更新日誌污染標題頁
          if (!job.archive) {
            if (newStatus && newStatus !== prev.status && prev.status) {
              const day = new Date(Date.now() + 8 * 3_600_000).toISOString().slice(5, 10).replace('-', '月') + '日';
              const log = Array.isArray(prev.uplog) ? prev.uplog : [];
              // 同日去重：頭一條同日就覆蓋
              if (log[0]?.d === day) log[0].s = newStatus;
              else log.unshift({ d: day, s: newStatus });
              prev.uplog = log.slice(0, 10);
            }
          }
          prev.status = newStatus || prev.status;
          // 集數／狀態有變 → 更新 updatedAt（本週追劇日曆靠佢分日）；archive job 唔計今日更新
          if (changed && !job.archive) prev.updatedAt = now;
          prev.lastSeen = now;
          if (job.deep || job.keep || job.archive) prev.keep = true;
          if (!prev.poster && v.vod_pic) prev.poster = posterOf(v.vod_pic);
          // 演職員：邊個源有就補邊個（唔覆蓋已有）
          if (!prev.director?.length && v.vod_director) prev.director = splitCast(v.vod_director, 3);
          if (!prev.actors?.length && v.vod_actor) prev.actors = splitCast(v.vod_actor, 8);
          if (!prev.lang && v.vod_lang) prev.lang = String(v.vod_lang).slice(0, 12);
          if (!prev.alias) {
            const al = aliasOf(v);
            if (al) prev.alias = al;
          }
          if (!prev.quality) {
            const s = String((v.vod_version ? v.vod_version : '') + (v.vod_remarks ?? ''));
            prev.quality = /4K|2160/i.test(s) ? '4K' : /蓝光|BD\b/i.test(s) ? '蓝光' : /1080/i.test(s) ? '1080P' : '';
          }
        } else {
          lib.set(key, {
            slug: key,
            kind,
            name: String(v.vod_name).slice(0, 120),
            ...(dbId ? { douban: dbId } : {}),
            year,
            rating: Math.min(10, Number(v.vod_score) || 0) || undefined,
            status: String(v.vod_remarks ?? '').slice(0, 40),
            episodes: eps,
            // 语言（macCMS vod_lang）＋画质推断（4K/1080P/蓝光 — 採集站標記多數在 remarks/version）
            lang: String(v.vod_lang ?? '').slice(0, 12),
            quality: (() => {
              const s = String((v.vod_version ? v.vod_version : '') + (v.vod_remarks ?? ''));
              if (/4K|2160/i.test(s)) return '4K';
              if (/蓝光|BD\b/i.test(s)) return '蓝光';
              if (/1080/i.test(s)) return '1080P';
              if (/72[0-9]P/i.test(s)) return '720P';
              return '';
            })(),
            genres: String(v.vod_class ?? '')
              .split(/[,，/]/)
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 4),
            region: bucketOf(String(v.vod_area ?? '').slice(0, 20)),
            poster: posterOf(String(v.vod_pic ?? '')),
            synopsis: strip(v.vod_content).slice(0, 300),
            director: splitCast(v.vod_director, 3),
            actors: splitCast(v.vod_actor, 8),
            ...(alias ? { alias } : {}),
            // macCMS 自帶播放數（採集站人氣訊號 — hero「熱門」排序用）
            views: Number(v.vod_hits) || 0,
            lines,
            source: job.id,
            // deep 抓（經典片）／新源（首次 100 頁）／archive 深庫入庫都 keep，免受 STALE_DAYS 誤殺
            ...(job.deep || job.keep || job.archive ? { keep: true } : {}),
            // archive 深庫新片用來源時間（vod_time_add / vod_time）做 updatedAt；
            // 來源冇可靠時間就當 0（唔好 fallback now，否則舊片會被當成今日更新）
            updatedAt: (() => {
              if (!job.archive) return now;
              const ts = Number(v.vod_time_add) ? Number(v.vod_time_add) * 1000 : Date.parse(String(v.vod_time ?? '').replace(' ', 'T'));
              return ts && ts > 0 && ts <= now + 86400_000 ? ts : 0;
            })(),
            lastSeen: now,
          });
          if (mkey) mergeIndex.set(mkey, key);
          if (job.archive) archivedSlugs.add(key);
          ok++;
        }
      }
    }
    console.log(`[${job.id}/${job.label}] +${ok} 條 · 累計 ${lib.size}`);
    ok = 0;
  }
  if (srcPagesOk > 0) {
    sourceStatus[src.id] = {
      failCount: 0,
      lastOkAt: now,
      lastError: '',
      quarantinedUntil: 0,
      workingApi: workingApi.get(src.id) || prevSt.workingApi || src.api,
    };
  } else {
    const failCount = (prevSt.failCount ?? 0) + 1;
    const err = srcErr || deadSources.filter((x) => x.startsWith(`${src.id}/`)).slice(-1)[0] || 'no pages';
    sourceStatus[src.id] = {
      ...prevSt,
      failCount,
      lastFailAt: now,
      lastError: err,
      quarantinedUntil: failCount >= 3 ? now + 24 * 3600_000 : 0,
      workingApi: workingApi.get(src.id) || '',
    };
    console.log(`⚠️ 源失敗 ${src.id} (${failCount}/3)：${err}${failCount >= 3 ? ' → quarantine 24h' : ''}`);
  }
}

// 併入舊資料（保留 lastSeen，令 STALE_DAYS 有意義）
let old = [];
/** 災難 fallback：CI cache 斷鏈（restore 到舊/空版）時，由 git 內嘅 gzip 種子補回全庫。
 *  2026-12-17 事故：cache 鏈斷 → 每輪 sync 由零起，58,741 部連 keep 旗一齊消失、全站 404。 */
const SEED = 'src/data/generated/library-seed.json.gz';
try {
  old = JSON.parse(await readFile(OUT, 'utf8'));
} catch {}
try {
  // smoke 測試用 NO_SEED=1（假接口 20 部，唔想併入全庫）
  if (process.env.NO_SEED === '1') throw new Error('seed disabled');
  const seeded = JSON.parse(gunzipSync(await readFile(SEED)).toString('utf8'));
  if (seeded.length > old.length) {
    // 現有庫細過種子（cache 爛咗）→ 以種子做底，現有庫（若比種子新）後覆蓋
    const have = new Set(old.map((x) => x.slug));
    const fresh = old.filter((x) => x.keep || !seeded.some((s) => s.slug === x.slug));
    old = [...seeded, ...fresh];
    console.log(`⚠️ 讀到種子 fallback：現庫 ${have.size} 部 < 種子 ${seeded.length} 部 → 合併回 ${old.length} 部`);
  }
} catch {}

for (const t of old) {
  // 舊資料 region 可能仲係 raw 國家名或舊 bucket 值（日韩）— 統一過一次 bucketOf
  if (t.region && !['华语', '日本', '韩国', '欧美'].includes(t.region)) {
    const b = bucketOf(t.region);
    if (b) t.region = b;
  }
  const hit = lib.get(t.slug);
  const mkey = mergeKeyOf(t.name, t.year, t.douban);
  if (hit) {
    hit.lastSeen = now;
    if (!hit.lines?.length && t.lines?.length) hit.lines = t.lines;
    if (!hit.alias && t.alias) hit.alias = t.alias;
    // 舊資料打過 keep 旗（深度抓經典片）要保留
    if (t.keep) hit.keep = true;
    // 只有 status／集數真係有變才當「今日更新」；否則保留原本 updatedAt + uplog
    if (Array.isArray(t.uplog) && t.uplog.length && !Array.isArray(hit.uplog)) hit.uplog = t.uplog;
    const oldEps = t.episodes ?? 0;
    const newEps = hit.episodes ?? 0;
    const statusChanged = !!(hit.status && t.status && hit.status !== t.status);
    const epsGrew = newEps > oldEps;
    if ((statusChanged || epsGrew) && !archivedSlugs.has(hit.slug)) {
      hit.updatedAt = now;
      if (statusChanged && hit.status) {
        const day = new Date(Date.now() + 8 * 3_600_000).toISOString().slice(5, 10).replace('-', '月') + '日';
        const log = Array.isArray(hit.uplog) ? hit.uplog : [];
        if (log[0]?.d === day) log[0].s = hit.status;
        else log.unshift({ d: day, s: hit.status });
        hit.uplog = log.slice(0, 10);
      }
    } else if (t.updatedAt) {
      hit.updatedAt = t.updatedAt;
    }
    if (mkey) mergeIndex.set(mkey, hit.slug);
  } else {
    const targetSlug = mkey ? mergeIndex.get(mkey) : '';
    const target = targetSlug ? lib.get(targetSlug) : null;
    if (target) {
      // 同片但片名標點／簡繁有差異 → 併入 canonical，避免重複條目
      addLines(target, t.lines ?? [], t.source ?? 'old');
      if (t.keep) target.keep = true;
      if (!target.alias && t.alias) target.alias = t.alias;
      if (!target.poster && t.poster) target.poster = t.poster;
      target.episodes = Math.max(target.episodes ?? 0, t.episodes ?? 0);
      if ((t.lastSeen ?? 0) > (target.lastSeen ?? 0)) target.lastSeen = t.lastSeen;
      mergedDupes++;
    } else {
      lib.set(t.slug, t);
      if (mkey) mergeIndex.set(mkey, t.slug);
    }
  }
}

const cutoff = STALE_DAYS > 0 ? now - STALE_DAYS * 86400_000 : 0;
// keep:true（經典片深度抓等）唔受 STALE 清理 — 採集首頁唔會見到舊片，唔 keep 佢哋 7 日後就會俾人誤殺
const rows = [...lib.values()].filter((t) => t.keep || !cutoff || !t.lastSeen || t.lastSeen >= cutoff);

await mkdir('src/data/generated', { recursive: true });
await writeFile(STATUS, JSON.stringify(sourceStatus, null, 2));
// 原子寫入：先寫 .tmp 再 rename — 直接 writeFile 中途炸（斷網/kill）會留低 0 bytes library.json
// （2026-12-14 就中過招：本地 build 全部 404，要 git checkout 救返）
await writeFile(OUT + '.tmp', JSON.stringify(rows, null, 0));
await rename(OUT + '.tmp', OUT);

const withLines = rows.filter((t) => t.lines?.length).length;
console.log(`\n✓ 寫入 ${rows.length} 部（${withLines} 部有播放線路）→ ${OUT}`);
if (mergedDupes) console.log(`ℹ️ 跨源合併：${mergedDupes} 個重複條目已併入 canonical（片名標點／簡繁差異）`);
if (deadSources.length) console.log(`⚠️ 失敗源：${deadSources.join(' / ')}`);
