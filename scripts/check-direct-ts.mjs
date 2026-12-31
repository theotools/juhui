/**
 * 驗證 directTs whitelist（2026-12-30）：
 * 對每個 host pattern 由 library.json（或如意 API）抽一條片，模擬瀏覽器直接請求：
 *   - m3u8（帶 Origin/Referer https://juhuitv.app/）要 200 + #EXTM3U
 *   - 第一段 TS 用 Range bytes=0-4095 要 206/200 + access-control-allow-origin 覆蓋 https://juhuitv.app（或 *）
 * 加新 host 前跑：npm run check:direct-ts
 */
import { readFile } from 'node:fs/promises';

const APP = 'https://juhuitv.app';
const CANDIDATES = [
  { name: 'ikun', re: /(^|\.)bfikuncdn\.com$/i, sample: /^ikm3u8/i },
  { name: 'liangzi', re: /(^|\.)lzcdn\d+\.com$/i, sample: /^lzm3u8/i },
  { name: 'liangzi-old', re: /(^|\.)lz-cdn\d+\.com$/i },
  { name: 'ruyi-ryiplay', re: /(^|\.)ryiplay\d+\.com$/i, sample: /^rym3u8/i },
  { name: 'ruyi-ryplay', re: /(^|\.)ryplay\d+\.com$/i, sample: /^rym3u8/i },
  { name: 'guangsu', re: /^gs\.gszyi\.com$/i, sample: /^gsyun$/i },
  { name: 'huya', re: /(^|\.)baisiweiting\.com$/i, sample: /^hym3u8$/i },
  { name: 'jisu', re: /(^|\.)jisuts\.com$/i, sample: /^jsm3u8$/i },
];

let lib = [];
try {
  lib = JSON.parse(await readFile('src/data/generated/library.json', 'utf8'));
} catch {
  console.log('未有 library.json，只會測試如意 API 樣本');
}

const samples = new Map();
for (const t of lib) {
  for (const l of t.lines ?? []) {
    const u = l.episodes?.[0]?.url;
    if (!u) continue;
    let host;
    try {
      host = new URL(u).hostname;
    } catch {
      continue;
    }
    for (const c of CANDIDATES) {
      if (!samples.has(c.name) && (c.re.test(host) || (c.sample && c.sample.test(l.name)))) {
        samples.set(c.name, { host, url: u });
      }
    }
  }
}

// 如意未 sync 落 library 時（或者 library 樣本域名唔對 whitelist pattern），即場由 API 抽兩個 pattern 樣本
async function addRuyiSamples() {
  const ruyiCandidates = CANDIDATES.filter((c) => c.name.startsWith('ruyi'));
  const need = (c) => !samples.has(c.name) || !c.re.test(samples.get(c.name).host);
  if (!ruyiCandidates.some(need)) return;
  try {
    const r = await fetch('https://cj.rycjapi.com/api.php/provide/vod/?ac=detail&pg=1', {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(12000),
    });
    const j = await r.json();
    for (const v of j.list ?? []) {
      const seg = String(v.vod_play_url ?? '').split('$$$')[0].split('#')[0];
      const u = seg.includes('$') ? seg.split('$').pop() : seg;
      try {
        const host = new URL(u).hostname;
        for (const c of ruyiCandidates) {
          if (c.re.test(host)) samples.set(c.name, { host, url: u });
        }
      } catch {}
    }
  } catch (e) {
    console.log('如意 API 樣本失敗：', e.message);
  }
}
await addRuyiSamples();

const headers = { 'User-Agent': 'Mozilla/5.0', Origin: APP, Referer: `${APP}/`, Accept: '*/*' };
const acaoOk = (v) => v === '*' || (v ?? '').split(',').map((s) => s.trim()).includes(APP);

async function checkOne(url) {
  let target = url;
  for (let depth = 0; depth < 2; depth++) {
    const r = await fetch(target, { headers, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return { ok: false, note: `playlist HTTP ${r.status}` };
    const text = await r.text();
    if (!text.includes('#EXTM3U')) return { ok: false, note: 'not m3u8' };
    const ln = text
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find((l) => l && !l.startsWith('#'));
    if (!ln) return { ok: false, note: 'playlist empty' };
    const next = new URL(ln, target).href;
    if (/\.m3u8(\?|$)/i.test(next)) {
      target = next;
      continue;
    }
    const segHost = new URL(next).hostname;
    const t0 = Date.now();
    const sr = await fetch(next, {
      headers: { ...headers, Range: 'bytes=0-4095' },
      signal: AbortSignal.timeout(10000),
    });
    const buf = await sr.arrayBuffer();
    const acao = sr.headers.get('access-control-allow-origin');
    const patternOk = CANDIDATES.some((c) => c.re.test(segHost));
    const ok =
      (sr.status === 200 || sr.status === 206) && buf.byteLength > 0 && acaoOk(acao) && patternOk;
    return {
      ok,
      note: ok
        ? 'PASS'
        : `segment HTTP ${sr.status}, ACAO=${acao ?? 'none'}${patternOk ? '' : `, host 不在 whitelist (${segHost})`}`,
      segHost,
      ms: Date.now() - t0,
      bytes: buf.byteLength,
    };
  }
  return { ok: false, note: 'playlist nesting too deep or no segment' };
}

let failed = 0;
for (const c of CANDIDATES) {
  const s = samples.get(c.name);
  if (!s) {
    console.log(`SKIP ${c.name.padEnd(14)} 未搵到樣本`);
    continue;
  }
  try {
    const r = await checkOne(s.url);
    if (!r.ok) failed++;
    console.log(
      `${r.ok ? 'PASS' : 'FAIL'} ${c.name.padEnd(14)} ${s.host.padEnd(28)} ${r.note}${r.segHost && r.segHost !== s.host ? ` → segHost=${r.segHost}` : ''}${r.ms ? ` (${r.ms}ms)` : ''}`
    );
  } catch (e) {
    failed++;
    console.log(`FAIL ${c.name.padEnd(14)} ${s.host.padEnd(28)} ${e.message}`);
  }
}
console.log(`\n直接分段檢查：${CANDIDATES.length - failed}/${CANDIDATES.length} PASS`);
process.exit(failed ? 1 : 0);
