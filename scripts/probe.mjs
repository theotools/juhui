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

/** 測速：拎 m3u8（含嵌套一層）第一個 ts segment 計下載速度 → 寫入線路 speed 欄位（KB/s 整數，越大越快） */
async function measureSpeed(firstEpUrl) {
  try {
    let target = firstEpUrl;
    // 最多解兩層：master playlist → media playlist → ts segment
    for (let depth = 0; depth < 2; depth++) {
      const r = await fetch(target, {
        headers: { 'User-Agent': 'Mozilla/5.0', Referer: `${new URL(target).origin}/` },
        signal: AbortSignal.timeout(8000),
      });
      if (!r.ok) return null;
      const text = await r.text();
      if (!text.includes('#EXTM3U')) return null;
      const segLine = text
        .split('\n')
        .map((s) => s.trim())
        .find((l) => l && !l.startsWith('#') && !l.endsWith('.m3u8'));
      if (!segLine) return null;
      const next = segLine.startsWith('http') ? segLine : new URL(segLine, target).href;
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
      return Math.round(buf.byteLength / Math.max(1, Date.now() - t1)); // bytes per ms ≈ KB/s
    }
    return null;
  } catch {
    return null;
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
        // 測速：唔係每條都測（省時），每條線路 host 第一次遇至測，結果寫入 line.speed
        if (process.env.SPEED_TEST) {
          const speed = await measureSpeed(eps[0].url);
          if (speed != null) line.speed = speed;
        }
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

// 測速統計（SPEED_TEST=1 先有）
if (process.env.SPEED_TEST) {
  const speedByHost = new Map();
  let measured = 0;
  for (const t of alive) for (const l of t.lines ?? []) {
    if (l.speed == null) continue;
    measured++;
    try {
      const host = new URL(l.episodes[0]?.url).host;
      const arr = speedByHost.get(host) ?? [];
      arr.push(l.speed);
      speedByHost.set(host, arr);
    } catch {}
  }
  console.log(`測速：${measured} 條線路有 speed 數據`);
  const rows = [...speedByHost.entries()]
    .map(([h, arr]) => ({ h, avg: Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) }))
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 12);
  for (const r of rows) console.log(`  ${r.h.padEnd(28)} ≈${r.avg}KB/s`);
}

console.log(
  `probe 完成：檢查 ${checked} 條 · 死線路 ${deadLines} · 存活 ${alive.length} 部 / 原 ${lib.length} 部`
);
