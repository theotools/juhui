/**
 * 共用 m3u8 / TS 探測（probe.mjs、source-discovery.mjs 共用）
 * 保持同 functions/m3u8.ts 一樣帶同源 Referer／Origin，避免防盜鏈誤判。
 */

export async function checkPlaylist(url, { timeoutMs = 9000 } = {}) {
  try {
    const origin = new URL(url).origin;
    const t0 = Date.now();
    const r = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0', Referer: `${origin}/`, Origin: origin, Range: 'bytes=0-2047' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!r.ok && r.status !== 206) return { ok: false };
    const text = await r.text();
    return { ok: text.includes('#EXTM3U'), latency: Date.now() - t0 };
  } catch {
    return { ok: false };
  }
}

/** 拎 m3u8（含嵌套最多兩層）第一個 segment 計下載速度 → { speed: KB/s, latency: m3u8 TTFB ms } */
export async function measureSpeed(firstEpUrl, { timeoutMs = 8000 } = {}) {
  try {
    let target = firstEpUrl;
    const t0 = Date.now();
    let firstTtfb = null;
    for (let depth = 0; depth < 2; depth++) {
      const r = await fetch(target, {
        headers: { 'User-Agent': 'Mozilla/5.0', Referer: `${new URL(target).origin}/` },
        signal: AbortSignal.timeout(timeoutMs),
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
        target = next;
        continue;
      }
      const t1 = Date.now();
      const tr = await fetch(next, {
        headers: { 'User-Agent': 'Mozilla/5.0', Referer: `${new URL(next).origin}/` },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!tr.ok) return null;
      const buf = await tr.arrayBuffer();
      if (!buf.byteLength) return null;
      return {
        speed: Math.round(buf.byteLength / Math.max(1, Date.now() - t1)),
        latency: firstTtfb ?? 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}
