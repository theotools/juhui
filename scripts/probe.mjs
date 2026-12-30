import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { computeSourceHealth } from './source-health.mjs';
import { checkPlaylist, measureSpeed } from './media-probe.mjs';
import { loadStaticSlugs, pickHotTitles } from './hot-pool.mjs';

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
const HOT_SAMPLE = Number(
  process.env.HOT_SAMPLE ??
    (SAMPLE > 0 ? Math.min(1200, Math.max(200, Math.round(SAMPLE * 0.75))) : 0)
);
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

/** 熱門優先 + 全庫平均抽樣：75% quota 留俾 static 600／高熱度片，其餘平均掃全庫。
 *  以前全庫平均抽 800，熱門片好耐先 probe 一次；而家最常被搜到嘅 page 每輪都檢查。 */
let targets;
if (SAMPLE > 0 && SAMPLE < pool.length) {
  const staticSlugs = ONLY_IDS.size || PROBE_LINES.size ? [] : await loadStaticSlugs();
  const hotAll = pickHotTitles(pool, { limit: Math.max(HOT_SAMPLE, 600), staticSlugs });
  const hot = hotAll.slice(0, Math.max(0, Math.min(HOT_SAMPLE, SAMPLE)));
  const hotSet = new Set(hot.map((t) => t.slug));
  const rest = pool.filter((t) => !hotSet.has(t.slug));
  const uniformN = Math.max(0, SAMPLE - hot.length);
  const uniform =
    uniformN > 0 && rest.length
      ? uniformN >= rest.length
        ? rest
        : Array.from({ length: uniformN }, (_, k) => rest[Math.floor((k * rest.length) / uniformN)])
      : [];
  targets = [...hot, ...uniform];
  console.log(`probe 抽樣：熱門 ${hot.length} 部 + 全庫平均 ${uniform.length} 部 = ${targets.length} 部`);
} else {
  targets = pool;
}

const now = Date.now();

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
        const r = await checkPlaylist(ep.url);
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
  const healthWithSample = { ...health, hotSample: HOT_SAMPLE };
  await writeFile(OUT, JSON.stringify(healthWithSample));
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
