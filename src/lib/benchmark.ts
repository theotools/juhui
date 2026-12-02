/**
 * 客戶端測速腳本 — 在瀏覽器 Console 執行
 *
 * 用途：模仿真實用戶場景，由「你嘅瀏覽器」去各個 macCMS CDN 拉取 manifest + TS，
 * 得到真實延遲（唔係 server side）。
 *
 * 在 Playwright 中：
 *   npx playwright test tests/benchmark.spec.ts
 * 或者直接在頁面 F12 → Console 貼入：
 *   await window.__benchmark?.()
 *
 * 建議：每次加新源之前都跑一次，用作 baseline，避免 BT null 或 dead host
 * 被誤選做「首選線路」。
 */
export const BENCHMARK_SOURCES = [
  { name: 'lzm3u8 (iKun CDN)', host: 'bfikuncdn.com', url: 'https://bfikuncdn.com/20261120/xubTY9A0/index.m3u8' },
  { name: '360zy (maowushi)', host: 'vod1.maowushi.com', url: 'https://vod1.maowushi.com/20261120/izJOf5kP/index.m3u8' },
  { name: 'lzm3u8 (lzcdn27)', host: 'v.lzcdn27.com', url: 'https://v.lzcdn27.com/20261120/22389_d4f5657d/index.m3u8' },
];

export async function runBenchmark() {
  const results = [];
  for (const [url, name] of BENCHMARK_SOURCES.map((s) => [s.url, s.name])) {
    const t0 = performance.now();
    try {
      const r = await fetch(url, {
        headers: {
          'User-Agent': navigator.userAgent,
          'Referer': new URL(url).origin + '/',
        },
        signal: AbortSignal.timeout(10000),
      });
      const body = await r.text();
      const ms = Math.round(performance.now() - t0);
      const segs = (body.match(/https?:\/\/[^\s"]+\.ts/g) || []).length;
      let tsMs: number | null = null;
      if (segs > 0) {
        const t1 = performance.now();
        const first = (body.match(/https?:\/\/[^\s"]+\.ts/g) || [])[0];
        await fetch(first as string, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) });
        tsMs = Math.round(performance.now() - t1);
      }
      results.push({ name, status: r.status, ms, segs, tsMs });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      results.push({ name, error: msg });
    }
  }
  console.table(results);
  return results;
}
