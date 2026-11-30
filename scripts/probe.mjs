import { readFile, writeFile } from 'node:fs/promises';

/**
 * 死鏈探測：抽驗每條線路嘅第一集 / 最後一集 m3u8。
 * 連續失敗 3 次先落架（避免一時 timeout 誤殺）。
 *
 *   npm run probe
 *   SAMPLE=200 npm run probe     # 只抽 200 部
 */
const F = 'src/data/generated/library.json';
const FAIL_LIMIT = Number(process.env.FAIL_LIMIT ?? 3);
const CONC = Number(process.env.CONC ?? 12);
const SAMPLE = Number(process.env.SAMPLE ?? 0);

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

const targets = SAMPLE > 0 ? lib.slice(0, SAMPLE) : lib;

async function check(url) {
  try {
    // 同 functions/m3u8.ts 一樣帶 Referer／Origin，否則有防盜鏈嘅源會誤判死
    const origin = new URL(url).origin;
    const r = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0', Referer: `${origin}/`, Origin: origin, Range: 'bytes=0-2047' },
      signal: AbortSignal.timeout(9000),
    });
    if (!r.ok && r.status !== 206) return false;
    const text = await r.text();
    return text.includes('#EXTM3U');
  } catch {
    return false;
  }
}

let i = 0;
let deadLines = 0;
let checked = 0;

async function worker() {
  while (i < targets.length) {
    const t = targets[i++];
    for (const line of t.lines ?? []) {
      // 抽頭尾兩集最有代表性
      const eps = line.episodes;
      if (!eps?.length) continue;
      const probes = [eps[0], eps[eps.length - 1]].filter(Boolean);
      let ok = false;
      for (const ep of probes) {
        checked++;
        ok = await check(ep.url);
        if (ok) break;
      }
      if (ok) {
        line.fail = 0;
        line.health = 'ok';
      } else {
        line.fail = (line.fail ?? 0) + 1;
        line.health = 'dead';
        deadLines++;
      }
    }
    t.lines = (t.lines ?? []).filter((l) => (l.fail ?? 0) < FAIL_LIMIT);
  }
}

await Promise.all(Array.from({ length: CONC }, worker));

const alive = lib.filter((t) => (t.lines ?? []).length);
await writeFile(F, JSON.stringify(alive, null, 0));

console.log(
  `probe 完成：檢查 ${checked} 條 · 死線路 ${deadLines} · 存活 ${alive.length} 部 / 原 ${lib.length} 部`
);
