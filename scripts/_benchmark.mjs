// benchmark — 測試 index.m3u8 同第一個 ts 分段嘅實際延遲
const tests = [
  ['https://v.lzcdn27.com/20261120/22389_d4f5657d/index.m3u8', 'lzm3u8'],
  ['https://vod1.maowushi.com/20261120/izJOf5kP/index.m3u8', '360zy'],
  ['https://bfikuncdn.com/20261120/xubTY9A0/index.m3u8', 'ikun'],
];

(async () => {
  for (const [url, name] of tests) {
    const t0 = Date.now();
    try {
      const r = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0',
          'Referer': new URL(url).origin + '/',
          'Range': 'bytes=0-2047',
        },
        signal: AbortSignal.timeout(8000),
      });
      const ms = Date.now() - t0;
      const body = await r.text();
      const isM3u8 = body.includes('#EXTM3U');
      const segs = (body.match(/https?:\/\/[^\s"]+\.ts/g) || []).length;
      let tsMs = null;
      if (segs > 0) {
        const first = body.match(/https?:\/\/[^\s"]+\.ts/g)[0];
        const t1 = Date.now();
        const rr = await fetch(first, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) });
        await rr.arrayBuffer();
        tsMs = Date.now() - t1;
      }
      console.log(`${name} | status=${r.status} | index=${ms}ms | m3u8=${isM3u8} | segs=${segs} | ts=${tsMs ? tsMs + 'ms' : 'n/a'}`);
    } catch (e) {
      console.log(`${name} | ERR ${e.message.slice(0, 60)}`);
    }
  }
})();
