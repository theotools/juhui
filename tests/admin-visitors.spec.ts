import { test, expect } from '@playwright/test';

const sample = {
  generatedAt: '2026-12-31T00:00:00.000Z',
  days: 30,
  since: '2026-12-02',
  today: '2026-12-31',
  migrated: true,
  hasDb: true,
  reason: '',
  overview: {
    today: { uv: 12, pv: 34, plays: 9 },
    range: { uv: 88, pv: 210, plays: 64, searches: 25, searchEmpty: 4, favAdds: 7, lineFails: 3, events: { pageview: 210, play: 64 } },
    prev: { uv: 70, pv: 180, plays: 55 },
  },
  series: [
    { day: '2026-12-25', uv: 10, pv: 20, plays: 5 },
    { day: '2026-12-26', uv: 20, pv: 40, plays: 10 },
    { day: '2026-12-27', uv: 15, pv: 30, plays: 8 },
  ],
  channels: [{ event: 'pageview', src: 'telegram', medium: 'social', campaign: 'weekly_test', content: '', ref: '', n: 42 }],
  pages: [{ key: '/watch/test-2026', n: 20 }],
  sections: [{ key: 'watch', n: 50 }],
  titles: [{ key: 'test-2026', n: 18 }],
  searches: [{ key: '泥面人', n: 5 }],
  searchEmpty: [{ key: 'zzzz', n: 2 }],
  countries: [{ key: 'HK', n: 70 }],
  devices: [{ key: 'mobile', n: 60 }, { key: 'desktop', n: 28 }],
  browsers: [{ key: 'Chrome', n: 50 }],
  os: [{ key: 'iOS', n: 40 }],
  linesFail: [{ key: 'lzm3u8', n: 3 }],
  linesPlay: [{ key: 'lzm3u8', n: 30 }],
  events: [{ key: 'pageview', n: 210 }, { key: 'play', n: 64 }],
  ads: [{ slot: 'watchSide', imp: 100, click: 3, ctr: 3 }],
};

test('訪客數據 dashboard：mock API 後 KPI／圖表／排行／CSV 正常', async ({ page }) => {
  await page.route('**/api/admin/visitors**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(sample) })
  );
  await page.goto('/admin-visitors');
  await expect(page.locator('#dash')).toBeVisible();
  await expect(page.locator('#kpis')).toContainText('88');
  await expect(page.locator('#kpis')).toContainText('210');
  await expect(page.locator('#kpis')).toContainText('64');
  await expect(page.locator('#chart svg')).toBeVisible();
  await expect(page.locator('#channels')).toContainText('telegram');
  await expect(page.locator('#pages')).toContainText('test-2026');
  await expect(page.locator('#titles')).toContainText(/test.*2026/);
  await expect(page.locator('#countries')).toContainText(/香港|HK/);
  await expect(page.locator('#devices')).toContainText('手機');
  await expect(page.locator('#ads')).toContainText('watchSide');
  await expect(page.locator('#notice')).toBeHidden();

  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#csvBtn').click()]);
  expect(download.suggestedFilename()).toMatch(/^juhui-visitors-2026-12-31-30d\.csv$/);

  // 切換 7 日會再 fetch 正確 d 參數
  const req = page.waitForRequest((r) => r.url().includes('/api/admin/visitors?d=7'));
  await page.locator('.rangebtns button[data-d="7"]').click();
  await req;
});

test('訪客數據 dashboard：API 401 顯示 Access 提示', async ({ page }) => {
  await page.route('**/api/admin/visitors**', (route) => route.fulfill({ status: 401, body: 'no token' }));
  await page.goto('/admin-visitors');
  await expect(page.locator('#notice')).toBeVisible();
  await expect(page.locator('#notice')).toContainText('Cloudflare Access');
});
