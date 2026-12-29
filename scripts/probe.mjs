import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { computeSourceHealth } from './source-health.mjs';

/**
 * 死鏈探測＋測速：抽驗每條線路嘅第一集 / 最後一集 m3u8。
 * 連續失敗 FAIL_LIMIT 次先落架（避免一時 timeout 誤殺）。
 * 成功會寫 line.health='ok'、line.fail=0、line.probedAt；SPEED_TEST=1 另寫 line.speed（KB/s）＋ line.latency（m3u8 TTFB ms）。
 *
 *   npm run probe
 *   SAMPLE=200 npm run probe          # 全庫平均抽 200 部（唔再只抽頭 200 部舊 archive）
 *   ONLY_IDS=ruyi SAMPLE=20 npm run probe
 */
const F = 'src/data/generated/library.json';
const OUT = 'public/lib/source-health.json';
const FAIL_LIMIT = Number(process.env.FAIL_LIMIT ?? 3);
const CONC = Number(process.env.CONC ?? 12);
const SAMPLE = Number(process.env.SAMPLE ?? 0);
const ONLY_IDS = new Set(
  String(process.env.ONLY_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);
const PROBE_LINES = new Set(
  String(process.env.PROBE_LINES ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
);

let lib;
try {
  lib = JSON.parse(await readFile(F, 'utf8'));
} catch {
  console.log('未有 library.json，跳過 probe');
  process.exit(0);
}

if (!lib.length) {
  console.log('library.json 係空，跳過 probe');
  process.exit(0);
}

const hasWantedLine = (t) => (t.lines ?? []).some((l) => PROBE_LINES.has(String(l.name).toLowerCase()));
const pool = ONLY_IDS.size || PROBE_LINES.size
  ? lib.filter((t) => {
      const srcOk = !ONLY_IDS.size || ONLY_IDS.has(t.source) || (PROBE_LINES.size && hasWantedLine(t));
      const lineOk = !PROBE_LINES.size || hasWantedLine(t);
      return srcOk && lineOk;
    })
  : lib;
if (!pool.length) {
  console.log(`ONLY_IDS=${[...ONLY_IDS].join(',')} PROBE_LINES=${[...PROBE_LINES].join(',')} 冇對應片，跳過 probe`);
  process.exit(0);
}

/** 全庫平均抽樣：以前 slice(0, SAMPLE) 永遠只測最舊 archive，新源／熱門片永遠冇 speed。 */
const targets =
  SAMPLE > 0 && SAMPLE < pool.length
    ? Array.from({ length: SAMPLE }, (_, k) => pool[Math.floor((k * pool.length) / SAMPLE)])
    : pool;

const now = Date.now();

async function check(url) {
  try {
    // 同 functions/m3u8.ts 一樣帶 Referer／Origin，否則有防盜鏈嘅源會誤判死
    const origin = new URL(url).origin;
    const t0 = Date.now();
    const r = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0', Referer: `${origin}/`, Origin: origin, Range: 'bytes=0-2047' },
      signal: AbortSignal.timeout(9000),
    });
    if (!r.ok && r.status !== 206) return { ok: false };
    const text = await r.text();
    return { ok: text.includes('#EXTM3U'), latency: Date.now() - t0 };
  } catch {
    return { ok: false };
  }
}

/** 測速：拎 m3u8（含嵌套一層）第一個 ts segment 計下載速度 → { speed: KB/s, latency: m3u8 TTFB ms } */
async function measureSpeed(firstEpUrl) {
  try {
    let target = firstEpUrl;
    const t0 = Date.now();
    let firstTtfb = null;
    // 最多解兩層：master playlist → media playlist → ts segment
    for (let depth = 0; depth < 2; depth++) {
      const r = await fetch(target, {
        headers: { 'User-Agent': 'Mozilla/5.0', Referer: `${new URL(target).origin}/` },
        signal: AbortSignal.timeout(8000),
      });
      if (firstTtfb === null) firstTtfb = Date.now() - t0;
      if (!r.ok) return null;
      const text = await r.text();
      if (!text.includes('#EXTM3U')) return null;
      const segLine = text
        .split(/\r?\n/)
        .map((s) => s.trim())
        .find((l) => l && !l.startsWith('#'));
      if (!segLine) return null;
      const next = new URL(segLine, target).href;
      if (/\.m3u8(\?|$)/i.test(next)) {
        target = next; // master → media，再解一層
        continue;
      }
      const t1 = Date.now();
      const tr = await fetch(next, {
        headers: { 'User-Agent': 'Mozilla/5.0', Referer: `${new URL(next).origin}/` },
        signal: AbortSignal.timeout(8000),
      });
      if (!tr.ok) return null;
      const buf = await tr.arrayBuffer();
      if (!buf.byteLength) return null;
      return {
        speed: Math.round(buf.byteLength / Math.max(1, Date.now() - t1)), // bytes per ms ≈ KB/s
        latency: firstTtfb ?? 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

let i = 0;
let deadLines = 0;
let checked = 0;
let measured = 0;

async function worker() {
  while (i < targets.length) {
    const t = targets[i++];
    for (const line of t.lines ?? []) {
      if (PROBE_LINES.size && !PROBE_LINES.has(String(line.name).toLowerCase())) continue;
      // 抽頭尾兩集最有代表性
      const eps = line.episodes;
      if (!eps?.length) continue;
      const probes = [eps[0], eps[eps.length - 1]].filter(Boolean);
      let ok = false;
      let latency = null;
      for (const ep of probes) {
        checked++;
        const r = await check(ep.url);
        ok = r.ok;
        if (ok) latency = r.latency ?? null;
        if (ok) break;
      }
      if (ok) {
        line.fail = 0;
        line.health = 'ok';
        line.probedAt = now;
        if (latency != null) line.latency = latency;
        // 測速結果寫入 line.speed / line.latency；保留舊 speed 直到有新量度
        if (process.env.SPEED_TEST) {
          const res = await measureSpeed(eps[0].url);
          if (res != null) {
            line.speed = res.speed;
            line.latency = res.latency;
            line.speedAt = now;
            measured++;
          }
        }
      } else {
        line.fail = (line.fail ?? 0) + 1;
        line.health = 'dead';
        line.probedAt = now;
        deadLines++;
      }
    }
    t.lines = (t.lines ?? []).filter((l) => (l.fail ?? 0) < FAIL_LIMIT);
  }
}

await Promise.all(Array.from({ length: Math.min(CONC, targets.length) }, worker));

const alive = lib.filter((t) => (t.lines ?? []).length);
await writeFile(F, JSON.stringify(alive, null, 0));

// ── 源速／健康 ranking（每條 build 都寫入 dist/lib/source-health.json，俾 admin／研究用）──
const health = computeSourceHealth(alive, { sampledTitles: targets.length, speedTest: !!process.env.SPEED_TEST });
const ranked = health.sources;

try {
  await mkdir('public/lib', { recursive: true });
  await writeFile(OUT, JSON.stringify(health));
} catch (e) {
  console.warn(`寫入 ${OUT} 失敗：${e.message}`);
}

if (process.env.SPEED_TEST) {
  console.log(`測速：今輪量度 ${measured} 條線路（全庫 ${ranked.reduce((n, r) => n + r.speedSamples, 0)} 條有 speed 數據）`);
}
console.log('源排名（health × speed × weight）top 15：');
for (const r of ranked.slice(0, 15)) {
  console.log(
    `  #${String(r.rank).padStart(2)} ${r.name.padEnd(18)} score=${String(r.score).padStart(5)} health=${(r.healthRate * 100).toFixed(0)}% median=${String(r.medianSpeed).padStart(4)}KB/s latency=${String(r.medianLatency).padStart(4)}ms n=${r.lines}`
  );
}
console.log(
  `probe 完成：檢查 ${checked} 條 · 死線路 ${deadLines} · 存活 ${alive.length} 部 / 原 ${lib.length} 部`
);
