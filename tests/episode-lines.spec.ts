import { test, expect } from '@playwright/test';

/**
 * 回歸：各條線路集數唔齊時，Player 唔可以再 fallback 去第 1 集。
 * 重現 2026-12-30「借出去的魔力」：某條線得 11 集，?ep=12 靜靜播咗 ep1。
 */
test('線路唔夠集數：ep=2 只揀有第 2 集嘅線，唔會 fallback 第 1 集', async ({ page }) => {
  // liangjing15 靜態頁有 4 條線（data-i 0,1,2,3）；只改 lineData 保持 4 條對齊
  const customLines = [
    {
      name: '短線',
      url: 'https://cdn.example.com/short0/ep1.m3u8',
      eps: { '1': 'https://cdn.example.com/short0/ep1.m3u8' },
      weight: 10,
      speed: 9999,
      health: 'ok',
    },
    {
      name: '長線',
      url: 'https://cdn.example.com/long/ep2.m3u8',
      eps: {
        '1': 'https://cdn.example.com/long/ep1.m3u8',
        '2': 'https://cdn.example.com/long/ep2.m3u8',
      },
      weight: 7,
      speed: 100,
      health: 'ok',
    },
    {
      name: '短線2',
      url: 'https://cdn.example.com/short2/ep1.m3u8',
      eps: { '1': 'https://cdn.example.com/short2/ep1.m3u8' },
      weight: 8,
      speed: 5000,
      health: 'ok',
    },
    {
      name: '短線3',
      url: 'https://cdn.example.com/short3/ep1.m3u8',
      eps: { '1': 'https://cdn.example.com/short3/ep1.m3u8' },
      weight: 8,
      speed: 5000,
      health: 'ok',
    },
  ];

  await page.route('**/watch/liangjing15*', async (route) => {
    const res = await route.fetch();
    const html = await res.text();
    const patched = html.replace(
      /(<script type="application\/json" id="lineData">)[\s\S]*?(<\/script>)/,
      `$1${JSON.stringify(customLines)}$2`
    );
    await route.fulfill({
      response: res,
      body: patched,
      headers: { ...res.headers(), 'content-type': 'text/html; charset=utf-8' },
    });
  });

  const requested: string[] = [];
  await page.route('**/m3u8**', async (route) => {
    requested.push(decodeURIComponent(route.request().url()));
    await route.fulfill({
      status: 200,
      headers: { 'content-type': 'application/vnd.apple.mpegurl', 'access-control-allow-origin': '*' },
      body: '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:10\n#EXTINF:10,\nseg.ts\n#EXT-X-ENDLIST\n',
    });
  });

  // 記住上次用嘅係「短線」（冇第 2 集）；舊版會直接 mount 短線 ep1
  await page.addInitScript(() => {
    localStorage.setItem('juhui_lastline', JSON.stringify({ liangjing15: '短線' }));
  });

  await page.goto('/watch/liangjing15?ep=2');

  const shortBtn = page.locator('.lines button[data-i="0"]');
  const longBtn = page.locator('.lines button[data-i="1"]');
  await expect(shortBtn).toBeDisabled();
  await expect(shortBtn).toHaveClass(/noep/);
  await expect(page.locator('.lines button[data-i="2"]')).toBeDisabled();
  await expect(page.locator('.lines button[data-i="3"]')).toBeDisabled();
  await expect(longBtn).toBeEnabled();
  await expect(longBtn).toHaveClass(/\bon\b/);
  await expect(page.locator('.lines .lbcnt')).toContainText('1 / 4');

  await expect.poll(() => requested.some((u) => u.includes('long/ep2.m3u8'))).toBe(true);
  expect(requested.some((u) => u.includes('/short0/ep1.m3u8'))).toBe(false);
  expect(requested.some((u) => u.includes('/short2/ep1.m3u8'))).toBe(false);
  expect(requested.some((u) => u.includes('/short3/ep1.m3u8'))).toBe(false);
});
