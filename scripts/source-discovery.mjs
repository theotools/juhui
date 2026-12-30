/**
 * 每週新片源 discovery（source-discovery workflow）
 *
 * 流程：
 *  1. 讀 ziyuanzu 公開 CMS 接口 feed（可用 DISCOVERY_FEED 覆寫，逗號分隔多個）
 *  2. 排除已在 scripts/sources.mjs／sources-adult.mjs 嘅 API（正規化 host／path）
 *  3. 每個候選：ac=list 驗 API、ac=detail 抽最新片樣本、驗 m3u8／TS 速度、計同現庫重複率
 *  4. 達標候選寫入 state.json（連續兩週達標先推薦）；--promote 時每輪最多升 1 個上 sources.mjs（auto_ 上限 5 個）
 *  5. 輸出 research/source-candidates/{latest.json,state.json,history.jsonl}
 *
 * 用法：node scripts/source-discovery.mjs           # 只報告，唔改 sources.mjs
 *       node scripts/source-discovery.mjs --promote # 每週 workflow 用，可自動升達標候選
 */
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { Converter } from 'opencc-js';
import { sources as mainSources } from './sources.mjs';
import { adultSources } from './sources-adult.mjs';
import { loadLibrary } from './library-load.mjs';
import { checkPlaylist, measureSpeed } from './media-probe.mjs';

const OUT_DIR = 'research/source-candidates';
const FEED_SNAPSHOT = `${OUT_DIR}/feed-snapshot.json`;
const SOURCES_FILE = 'scripts/sources.mjs';
const DEFAULT_FEED = 'https://www.ziyuanzu.com/download/ziyuanzu-cms-interfaces.json';
const FEEDS = String(process.env.DISCOVERY_FEED || DEFAULT_FEED)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const PROMOTE = process.argv.includes('--promote') || process.env.PROMOTE === '1';
const MAX_CANDIDATES = Math.max(1, Number(process.env.DISCOVERY_MAX ?? 20) || 20);
const CONC = Math.max(1, Math.min(8, Number(process.env.DISCOVERY_CONC ?? 4) || 4));
const AUTO_CAP = Math.max(0, Number(process.env.AUTO_PROMOTE_CAP ?? 5) || 5);
const SAMPLE_TITLES = Math.max(1, Number(process.env.DISCOVERY_SAMPLE ?? 8) || 8);
const SPEED_SAMPLES = Math.max(0, Number(process.env.DISCOVERY_SPEED_SAMPLES ?? 6) || 6);

const THRESHOLDS = {
  apiMsMax: 5000,
  minTotal: 5000,
  minTitlesChecked: 4,
  minPlayableRate: 0.5, // GitHub runner 打中國 CDN 約 50–65% 可播；probe 之後會再清死線，先容許 backup 源入 pool
  minMedianSpeed: 150,
  minKeepRatio: 0.7,
  maxAdultNameRate: 0.3,
  minNewTitlesOrHosts: 1, // 新樣本片 或 新 CDN host 至少要有 1 個，否則只係完全重複
  consecutivePasses: 2,
  maxAutoSources: AUTO_CAP,
};

const EXCLUDE_TYPE = /伦理|理论|写真|福利|两性|体育|足球|篮球|台球|斯诺克|网球|赛事|预告|解说|新闻|资讯|擦边|片花|花絮|激情|禁漫|成人|情色|色情|三级|午夜|女优|无码|有码/;
// feed 有成人源會混入 AI短剧；用片名關鍵字再擋一層（>30% 樣本中招當成人源）
const ADULT_NAME = /淫|操|男娘|女教练|上床|做爱|激战|裸|性爱|性奴|色情|情色|巨乳|人妻|少妇|萝莉|女优|自慰|高潮|强暴|乱伦|母乳|丝袜|足交|口交|肉便|调教|熟女|嫩模|骚|射精|舔|后宫|偷情|出轨|初夜|破处|呻吟|痴汉|痴女|禁漫|激情/;
const KEEP_TYPE = /短剧|动漫|动画|番|综艺|真人秀|纪录|电影|片|剧/;
const t2s = Converter({ from: 't', to: 'cn' });
const mergeName = (s) => t2s(String(s ?? '')).normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
const median = (arr) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return Math.round(s[Math.floor(s.length / 2)]);
};

function normApi(raw) {
  try {
    const u = new URL(raw);
    return `${u.hostname.toLowerCase().replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}${u.search}`;
  } catch {
    return String(raw ?? '').trim().replace(/\/+$/, '').toLowerCase();
  }
}

async function fetchText(url, timeoutMs = 12000) {
  const r = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json, application/xml, text/xml, */*' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return text;
}
const normBrand = (name = '') =>
  String(name ?? '')
    .replace(/\s+/g, '')
    .replace(/(资源站|资源|影院|影视|站)$/g, '')
    .toLowerCase();
const parseJsonLoose = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    // BOM／JSONP／前後雜訊
    const cleaned = String(text ?? '').replace(/^\uFEFF/, '').trim();
    try {
      return JSON.parse(cleaned.replace(/^[a-zA-Z_$][\w$]*\s*\(/, '').replace(/\)\s*;?\s*$/, ''));
    } catch {}
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    throw new Error('not json');
  }
};

function parseFeed(arr) {
  const out = [];
  for (const x of arr) {
    if (!x || typeof x !== 'object') continue;
    const api = String(x.apiUrl ?? x.api ?? x.url ?? '').trim();
    if (!/^https?:\/\//i.test(api)) continue;
    out.push({
      name: String(x.name ?? x.title ?? x.label ?? new URL(api).hostname).trim(),
      api,
      apiType: String(x.apiType ?? x.type ?? ''),
      uptime: String(x.uptime ?? ''),
      speedLabel: String(x.speed ?? ''),
      totalFeed: Number(x.totalResources ?? x.total ?? 0) || 0,
    });
  }
  return out;
}

async function fetchFeed(feed) {
  const text = await fetchText(feed, 15000);
  const j = parseJsonLoose(text);
  const arr = Array.isArray(j) ? j : j?.data ?? j?.list ?? j?.sources ?? [];
  return Array.isArray(arr) ? parseFeed(arr) : [];
}

async function fetchApi(base, acMode, timeoutMs = 12000) {
  const u = new URL(base);
  u.searchParams.set('ac', acMode);
  u.searchParams.set('pg', '1');
  const t0 = Date.now();
  const text = await fetchText(u.href, timeoutMs);
  const ms = Date.now() - t0;
  const j = parseJsonLoose(text);
  const list = Array.isArray(j?.list) ? j.list : [];
  return { ms, list, total: Number(j?.total) || 0, pagecount: Number(j?.pagecount) || 0, classCount: Array.isArray(j?.class) ? j.class.length : 0 };
}

/** 由一條片攞最多 2 條線嘅第一集 URL（跳過 /share/ 呢類非 m3u8） */
function firstUrls(v, max = 2) {
  const froms = String(v?.vod_play_from ?? '').split('$$$').filter(Boolean);
  const groups = String(v?.vod_play_url ?? '').split('$$$');
  const out = [];
  for (let i = 0; i < Math.max(froms.length, groups.length); i++) {
    const group = groups[i] || '';
    const seg = group.split('#').find((s) => /https?:\/\//i.test(s));
    if (!seg) continue;
    const idx = seg.indexOf('$');
    const url = (idx >= 0 ? seg.slice(idx + 1) : seg).trim();
    if (!/\.(m3u8|mp4)(\?|$)/i.test(url)) continue;
    out.push({ line: froms[i] || `line${i + 1}`, url });
    if (out.length >= max) break;
  }
  return out;
}

function kindInfo(typeName) {
  const t = String(typeName ?? '').trim();
  if (!t) return 'unknown';
  if (EXCLUDE_TYPE.test(t)) return 'exclude';
  if (KEEP_TYPE.test(t)) return 'keep';
  return 'unknown';
}

async function validateCandidate(cand, duplicateSets) {
  const base = { ...cand, apiNorm: normApi(cand.api) };
  const reasons = [];
  let listRes;
  try {
    listRes = await fetchApi(cand.api, 'list');
  } catch (e) {
    return { ...base, passed: false, reasons: [`list API: ${e.message}`], score: 0 };
  }
  if (listRes.ms > THRESHOLDS.apiMsMax) reasons.push(`API 慢 ${listRes.ms}ms`);
  if (listRes.total < THRESHOLDS.minTotal) reasons.push(`總量細 ${listRes.total}`);
  if (listRes.list.length === 0) reasons.push('ac=list 冇 list');

  let detailRes;
  try {
    detailRes = await fetchApi(cand.api, 'detail');
  } catch (e) {
    return { ...base, passed: false, reasons: [...reasons, `detail API: ${e.message}`], score: 0 };
  }
  const detail = detailRes.list;
  const sampleAll = detail.slice(0, 30);
  const usable = sampleAll.filter((v) => {
    const k = kindInfo(v?.type_name);
    return k !== 'exclude' && v?.vod_name && v?.vod_play_url;
  });
  const kinds = usable.map((v) => kindInfo(v?.type_name));
  const keepRatio = usable.length ? kinds.filter((k) => k === 'keep').length / usable.length : 0;
  const adultNameHits = sampleAll.filter(
    (v) => ADULT_NAME.test(String(v?.vod_name ?? '')) || /激情|禁漫|成人|情色|色情/.test(String(v?.type_name ?? ''))
  ).length;
  const adultNameRate = sampleAll.length ? +(adultNameHits / sampleAll.length).toFixed(2) : 0;
  if (!usable.length) reasons.push('最新樣本冇可用片');
  if (usable.length && keepRatio < THRESHOLDS.minKeepRatio) reasons.push(`分類唔似主站（keep ${(keepRatio * 100).toFixed(0)}%）`);
  if (adultNameRate > THRESHOLDS.maxAdultNameRate) reasons.push(`似成人源（${(adultNameRate * 100).toFixed(0)}% 成人關鍵字）`);

  // 重複率（用最新 20 條 title+year / douban）
  let uniqueSamples = 0;
  let dupChecked = 0;
  for (const v of sampleAll) {
    const k = kindInfo(v?.type_name);
    if (!v?.vod_name || k === 'exclude') continue;
    dupChecked++;
    const d = String(v.vod_douban_id ?? '').trim();
    const key = `${mergeName(v.vod_name)}|${Number(String(v.vod_year ?? '').slice(0, 4)) || 0}`;
    if (!(d && duplicateSets.douban.has(d)) && !duplicateSets.keys.has(key)) uniqueSamples++;
  }
  const duplicateRate = dupChecked ? +(1 - uniqueSamples / dupChecked).toFixed(3) : 0;

  // 抽 SAMPLE_TITLES 條做實際 m3u8／TS 驗證
  let checked = 0;
  let playable = 0;
  const speeds = [];
  const latencies = [];
  const newHosts = new Set();
  let speedMeasured = 0;
  for (const v of usable.slice(0, SAMPLE_TITLES)) {
    const urls = firstUrls(v, 2);
    if (!urls.length) continue;
    checked++;
    let chosen = null;
    for (const u of urls) {
      const r = await checkPlaylist(u.url, { timeoutMs: 6000 });
      if (r.ok) {
        chosen = { ...u, latency: r.latency ?? 0 };
        break;
      }
    }
    if (!chosen) continue;
    playable++;
    try {
      const h = new URL(chosen.url).hostname.toLowerCase();
      if (!duplicateSets.hosts.has(h)) newHosts.add(h);
    } catch {}
    latencies.push(chosen.latency ?? 0);
    if (speedMeasured < SPEED_SAMPLES) {
      const sp = await measureSpeed(chosen.url, { timeoutMs: 7000 });
      speedMeasured++;
      if (sp) {
        speeds.push(sp.speed);
        if (sp.latency) latencies.push(sp.latency);
      }
    }
  }
  const playableRate = checked ? +(playable / checked).toFixed(3) : 0;
  const medianSpeed = median(speeds);
  const medianLatency = median(latencies);
  if (checked < THRESHOLDS.minTitlesChecked) reasons.push(`可測樣本不足 ${checked}`);
  if (playableRate < THRESHOLDS.minPlayableRate) reasons.push(`可播率低 ${(playableRate * 100).toFixed(0)}%（${playable}/${checked}）`);
  if (medianSpeed < THRESHOLDS.minMedianSpeed) reasons.push(`速度慢 median ${medianSpeed}KB/s`);
  if (uniqueSamples + newHosts.size < THRESHOLDS.minNewTitlesOrHosts) {
    reasons.push(`新片同新 CDN host 都同現庫完全重複（獨特 ${uniqueSamples}、newHost ${newHosts.size}）`);
  }

  const score = Math.round(
    playableRate * 1000 +
      Math.min(1500, medianSpeed) +
      Math.max(0, 400 - listRes.ms) * 0.5 +
      uniqueSamples * 20 +
      newHosts.size * 40 +
      Math.min(100, listRes.total / 10000) -
      duplicateRate * 150
  );
  return {
    ...base,
    passed: reasons.length === 0,
    reasons,
    score,
    apiMs: listRes.ms,
    total: listRes.total,
    pages: listRes.pagecount,
    sampleAll: sampleAll.length,
    usableSamples: usable.length,
    keepRatio: +keepRatio.toFixed(2),
    adultNameHits,
    adultNameRate,
    dupChecked,
    uniqueSamples,
    newHosts: [...newHosts].slice(0, 8),
    newHostCount: newHosts.size,
    duplicateRate,
    checked,
    playable,
    playableRate,
    speedSamples: speeds.length,
    medianSpeed,
    medianLatency,
  };
}

function sourceIdFor(api, usedIds) {
  let host = 'feed';
  try {
    host = new URL(api).hostname.replace(/^www\./, '');
  } catch {}
  const base = host.replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '').slice(0, 16) || 'feed';
  let id = `auto_${base}`;
  let n = 2;
  while (usedIds.has(id)) id = `auto_${base}_${n++}`;
  return id;
}

function promoteCandidate(cand, prevPasses, eol = '\n') {
  const date = new Date().toISOString().slice(0, 10);
  const name = String(cand.name || cand.api).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return [
    `  /** 自動發現（${date}，連續 ${prevPasses} 週達標，score ${cand.score}） */`,
    '  {',
    `    id: '${cand.sourceId}',`,
    `    name: '${name}',`,
    `    api: '${cand.api}',`,
    '    weight: 6,',
    '    pages: 60,',
    '    keep: true,',
    '  },',
  ].join(eol);
}

async function main() {
  const existingApiSet = new Set();
  const existingIds = new Set();
  const existingBrands = new Set();
  for (const raw of [...mainSources, ...adultSources]) {
    const s = /** @type {{ id?: string; name?: string; api?: string; apis?: string[] }} */ (raw);
    existingIds.add(s.id ?? '');
    existingBrands.add(normBrand(s.name));
    for (const a of [s.api, ...(Array.isArray(s.apis) ? s.apis : [])]) if (a) existingApiSet.add(normApi(a));
  }
  const autoCount = mainSources.filter((s) => String(s.id).startsWith('auto_')).length;

  const feedItems = [];
  const feedStatus = {};
  let liveFeeds = 0;
  let snapshotFeeds = 0;
  for (const feed of FEEDS) {
    try {
      const items = await fetchFeed(feed);
      if (!items.length) throw new Error('empty feed');
      console.log(`feed ${feed}: ${items.length} 個 (live)`);
      feedItems.push(...items);
      feedStatus[feed] = { source: 'live', count: items.length };
      liveFeeds++;
    } catch (e) {
      console.warn(`feed ${feed} 失敗：${e.message} → 試本地 snapshot`);
      try {
        const snap = JSON.parse(await readFile(FEED_SNAPSHOT, 'utf8'));
        const arr = Array.isArray(snap) ? snap : [];
        if (!arr.length) throw new Error('empty snapshot');
        console.log(`feed ${feed}: ${arr.length} 個 (snapshot fallback)`);
        feedItems.push(...arr);
        feedStatus[feed] = { source: 'snapshot', count: arr.length, liveError: e.message };
        snapshotFeeds++;
      } catch (e2) {
        console.warn(`feed ${feed} snapshot 都冇：${e2.message}`);
        feedStatus[feed] = { source: 'failed', count: 0, liveError: e.message, snapshotError: e2.message };
      }
    }
  }
  if (liveFeeds) {
    await mkdir(OUT_DIR, { recursive: true });
    await writeFile(FEED_SNAPSHOT, JSON.stringify(feedItems, null, 2));
  }
  const seenCandidate = new Set();
  let skippedBrand = 0;
  const candidates = [];
  for (const it of feedItems) {
    const norm = normApi(it.api);
    if (!norm || existingApiSet.has(norm) || existingBrands.has(normBrand(it.name)) || seenCandidate.has(norm)) {
      if (norm && existingBrands.has(normBrand(it.name)) && !existingApiSet.has(norm)) skippedBrand++;
      continue;
    }
    seenCandidate.add(norm);
    candidates.push(it);
  }
  if (skippedBrand) console.log(`按品牌名排除已知源 ${skippedBrand} 個（同品牌不同 feed domain）`);
  candidates.sort((a, b) => b.totalFeed - a.totalFeed || a.name.localeCompare(b.name));
  const chosen = candidates.slice(0, MAX_CANDIDATES);
  console.log(`候選：feed 去重後 ${candidates.length} 個，今輪驗證 ${chosen.length} 個（上限 ${MAX_CANDIDATES}）`);

  const lib = await loadLibrary();
  const duplicateSets = { keys: new Set(), douban: new Set(), hosts: new Set() };
  for (const t of lib) {
    if (t?.douban) duplicateSets.douban.add(String(t.douban));
    if (t?.name) duplicateSets.keys.add(`${mergeName(t.name)}|${Number(t.year) || 0}`);
    for (const line of t?.lines ?? []) {
      const u = line.episodes?.[0]?.url;
      if (!u) continue;
      try {
        duplicateSets.hosts.add(new URL(u).hostname.toLowerCase());
      } catch {}
    }
  }
  console.log(`現庫 ${lib.length} 部，現有主源 ${mainSources.length} 個（auto_ ${autoCount}/${AUTO_CAP}）`);

  const results = [];
  let idx = 0;
  async function worker() {
    while (idx < chosen.length) {
      const c = chosen[idx++];
      const t0 = Date.now();
      let r;
      try {
        r = await validateCandidate(c, duplicateSets);
      } catch (e) {
        r = { ...c, apiNorm: normApi(c.api), passed: false, reasons: [`error: ${e.message}`], score: 0 };
      }
      r.elapsedMs = Date.now() - t0;
      results.push(r);
      console.log(
        `${r.passed ? 'PASS' : 'FAIL'} ${String(r.name || '').padEnd(12)} score=${String(r.score ?? 0).padStart(4)} playable=${r.playable ?? 0}/${r.checked ?? 0} median=${r.medianSpeed ?? 0}KB/s dup=${((r.duplicateRate ?? 0) * 100).toFixed(0)}% ${r.passed ? '' : '— ' + (r.reasons || []).join('; ')}`
      );
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONC, chosen.length || 1) }, worker));
  results.sort((a, b) => Number(b.passed) - Number(a.passed) || (b.score ?? 0) - (a.score ?? 0));

  const nowIso = new Date().toISOString();
  let state = { updatedAt: null, candidates: {} };
  try {
    const prev = JSON.parse(await readFile(`${OUT_DIR}/state.json`, 'utf8'));
    if (prev && typeof prev === 'object' && prev.candidates) state = prev;
  } catch {}
  const prevMap = state.candidates || {};
  const nextMap = {};
  const testedNorm = new Set();
  for (const r of results) {
    testedNorm.add(r.apiNorm);
    const prev = prevMap[r.apiNorm] ?? {};
    const passes = r.passed ? (prev.passes ?? 0) + 1 : 0;
    nextMap[r.apiNorm] = {
      ...prev,
      name: r.name,
      api: r.api,
      apiNorm: r.apiNorm,
      firstSeenAt: prev.firstSeenAt ?? nowIso,
      lastSeenAt: nowIso,
      lastCheckedAt: nowIso,
      lastPassAt: r.passed ? nowIso : prev.lastPassAt ?? null,
      passes,
      lastScore: r.score ?? 0,
      lastPassed: !!r.passed,
      lastReasons: r.reasons ?? [],
      promoted: !!prev.promoted,
      promotedAt: prev.promotedAt ?? null,
      sourceId: prev.sourceId ?? null,
    };
  }
  // 保留舊候選 60 日（未 promote 嘅）；避免 state 無限脹
  const keepMs = 60 * 86400_000;
  for (const [key, v] of Object.entries(prevMap)) {
    if (testedNorm.has(key) || v.promoted) continue;
    if (nowIso && Date.parse(v.lastSeenAt ?? v.firstSeenAt ?? 0) >= Date.now() - keepMs) nextMap[key] = v;
  }

  let promoted = null;
  const eligible = results.filter((r) => r.passed && (nextMap[r.apiNorm]?.passes ?? 0) >= THRESHOLDS.consecutivePasses && !nextMap[r.apiNorm]?.promoted);
  if (PROMOTE && eligible.length && autoCount < AUTO_CAP) {
    const pick = eligible[0];
    const usedIds = new Set([...existingIds]);
    pick.sourceId = sourceIdFor(pick.api, usedIds);
    const srcPath = SOURCES_FILE;
    try {
      let srcTxt = await readFile(srcPath, 'utf8');
      const eol = srcTxt.includes('\r\n') ? '\r\n' : '\n';
      const markerRe = /\r?\n\];\r?\n\r?\n\/\*\* 只保留呢幾類/;
      if (markerRe.test(srcTxt)) {
        const block = promoteCandidate(pick, nextMap[pick.apiNorm].passes, eol);
        srcTxt = srcTxt.replace(markerRe, `${eol}${block}${eol}];${eol}${eol}/** 只保留呢幾類`);
        await writeFile(srcPath, srcTxt);
        nextMap[pick.apiNorm].promoted = true;
        nextMap[pick.apiNorm].promotedAt = nowIso;
        nextMap[pick.apiNorm].sourceId = pick.sourceId;
        promoted = { sourceId: pick.sourceId, name: pick.name, api: pick.api, score: pick.score, passes: nextMap[pick.apiNorm].passes };
        console.log(`✅ 自動升正選：${pick.sourceId} / ${pick.name} → ${pick.api}`);
      } else {
        console.warn(`⚠️ 搵唔到 sources.mjs 插入點，${pick.name} 未 promote`);
      }
    } catch (e) {
      nextMap[pick.apiNorm].promoted = false;
      console.warn(`⚠️ promote 失敗：${e.message}`);
    }
  }

  state.updatedAt = nowIso;
  state.candidates = nextMap;
  const passing = results.filter((r) => r.passed);
  const latest = {
    generatedAt: nowIso,
    feeds: FEEDS,
    feedStatus,
    liveFeeds,
    snapshotFeeds,
    libraryTitles: lib.length,
    existingMainSources: mainSources.length,
    autoSources: autoCount + (promoted ? 1 : 0),
    thresholds: THRESHOLDS,
    summary: {
      feedCandidatesAfterExclude: candidates.length,
      tested: results.length,
      passed: passing.length,
      passRate: results.length ? +(passing.length / results.length * 100).toFixed(1) : 0,
      recommended: passing
        .filter((r) => ((nextMap[r.apiNorm]?.passes ?? 0) >= THRESHOLDS.consecutivePasses && !nextMap[r.apiNorm]?.promoted && !nextMap[r.apiNorm]?.sourceId) || (promoted && promoted.api === r.api))
        .map((r) => ({
          name: r.name,
          api: r.api,
          score: r.score,
          passes: nextMap[r.apiNorm]?.passes ?? 0,
          playableRate: r.playableRate,
          medianSpeed: r.medianSpeed,
          uniqueSamples: r.uniqueSamples,
          duplicateRate: r.duplicateRate,
        })),
      promoted,
    },
    candidates: results.map((r) => ({
      name: r.name,
      api: r.api,
      apiNorm: r.apiNorm,
      passed: r.passed,
      score: r.score ?? 0,
      reasons: r.reasons ?? [],
      apiMs: r.apiMs ?? null,
      total: r.total ?? null,
      pages: r.pages ?? null,
      sampleAll: r.sampleAll ?? 0,
      usableSamples: r.usableSamples ?? 0,
      keepRatio: r.keepRatio ?? 0,
      adultNameHits: r.adultNameHits ?? 0,
      adultNameRate: r.adultNameRate ?? 0,
      dupChecked: r.dupChecked ?? 0,
      uniqueSamples: r.uniqueSamples ?? 0,
      newHostCount: r.newHostCount ?? 0,
      duplicateRate: r.duplicateRate ?? 0,
      checked: r.checked ?? 0,
      playable: r.playable ?? 0,
      playableRate: r.playableRate ?? 0,
      speedSamples: r.speedSamples ?? 0,
      medianSpeed: r.medianSpeed ?? 0,
      medianLatency: r.medianLatency ?? 0,
      passes: nextMap[r.apiNorm]?.passes ?? 0,
      promoted: !!nextMap[r.apiNorm]?.promoted,
      sourceId: nextMap[r.apiNorm]?.sourceId ?? null,
      feedTotal: r.totalFeed ?? 0,
    })),
  };

  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(`${OUT_DIR}/latest.json`, JSON.stringify(latest, null, 2));
  await writeFile(`${OUT_DIR}/state.json`, JSON.stringify(state, null, 2));
  await appendFile(
    `${OUT_DIR}/history.jsonl`,
    JSON.stringify({
      runAt: nowIso,
      candidatesAfterExclude: candidates.length,
      tested: results.length,
      passed: passing.length,
      feedLive: liveFeeds,
      feedSnapshot: snapshotFeeds,
      recommended: latest.summary.recommended.map((x) => x.name).slice(0, 5),
      promoted,
    }) + '\n'
  );
  console.log(`\n新源候選報告 → ${OUT_DIR}/latest.json`);
  console.log(`pass ${passing.length}/${results.length}；recommended ${latest.summary.recommended.length}；promoted ${promoted ? promoted.sourceId : 'none'}`);
  if (latest.summary.recommended.length) {
    for (const x of latest.summary.recommended) console.log(`  ★ ${x.name} (${x.passes}週) score=${x.score} speed=${x.medianSpeed}KB/s unique=${x.uniqueSamples}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
