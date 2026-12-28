import { test, expect } from '@playwright/test';

test('分類頁預設按最新更新排序，唔再固定種子排頭', async ({ page }) => {
  for (const kind of ['tv', 'movie', 'short', 'anime', 'variety']) {
    await page.goto(`/${kind}/`);
    const rows = await page.locator('.grid > .card').evaluateAll((els) =>
      els.map((el) => ({
        updated: Number((el as HTMLElement).dataset.updated || 0),
      }))
    );
    expect(rows.length, `${kind} 第一頁有卡`).toBeGreaterThan(0);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i - 1].updated, `${kind} 第 ${i} 張唔應該新過前一張`).toBeGreaterThanOrEqual(rows[i].updated);
    }
    if (rows.some((r) => r.updated > 0)) {
      expect(rows[0].updated, `${kind} 有更新時間嘅片要排前`).toBeGreaterThan(0);
    }
  }
});

test('現在就出發已對正 2026 第四季年份／集數', async ({ request }) => {
  const r = await request.get('/title/xianzai');
  expect(r.status()).toBe(200);
  const html = await r.text();
  expect(html).toContain('(2026)');
  expect(html).not.toContain('(2023)');
  expect(html).toContain('20261203');
  expect(html).not.toContain('更新至20261107期');
});

test('年份 filter 唔會出現未來年份 chip', async ({ page }) => {
  const thisYear = new Date().getFullYear();
  for (const kind of ['anime', 'variety']) {
    await page.goto(`/${kind}/`);
    const vals = await page.locator('[data-facet="year"]').allTextContents();
    const years = vals
      .map((v) => v.trim())
      .filter((v) => /^\d{4}$/.test(v))
      .map(Number);
    expect(years.length, `${kind} 有年份 chip`).toBeGreaterThan(0);
    expect(years.filter((y) => y > thisYear), `${kind} 未來年份`).toEqual([]);
  }
});

test('專題頁按評分高低排序', async ({ page }) => {
  await page.goto('/topic/high-rated-suspense/');
  const ratings = await page.locator('.grid > .card').evaluateAll((els) =>
    els.map((el) => Number((el as HTMLElement).dataset.rating || 0))
  );
  expect(ratings.length).toBeGreaterThan(0);
  for (let i = 1; i < ratings.length; i++) {
    expect(ratings[i - 1], `第 ${i} 張評分唔應該低過前一張`).toBeGreaterThanOrEqual(ratings[i]);
  }
});
