import { test, expect } from '@playwright/test';

test('SEO/GEO：llms.txt、FAQPage 同 Organization schema', async ({ request, page }) => {
  const llmsRes = await request.get('/llms.txt');
  expect(llmsRes.status()).toBe(200);
  expect(llmsRes.headers()['content-type'] ?? '').toContain('text/plain');
  const llms = await llmsRes.text();
  expect(llms).toContain('# 劇匯 JUHUI');
  expect(llms).toContain('https://juhuitv.app/faq/');
  expect(llms).toContain('約 ');

  await page.goto('/faq');
  await expect(page.locator('h1')).toContainText('常見問題');
  const blocks = await page.locator('script[type="application/ld+json"]').evaluateAll((els) =>
    els.map((el) => JSON.parse(el.textContent || '{}') as Record<string, unknown>)
  );
  expect(blocks.some((x) => x['@type'] === 'FAQPage')).toBeTruthy();
  expect(blocks.some((x) => x['@type'] === 'Organization')).toBeTruthy();
  const faq = blocks.find((x) => x['@type'] === 'FAQPage');
  expect(Array.isArray(faq?.mainEntity)).toBeTruthy();

  await expect(page.locator('footer a[href="/faq"]')).toHaveCount(1);
});

test('JSON-LD 只用真實資料：冇假 datePublished／ratingCount 1', async ({ page }) => {
  await page.goto('/title/liangjing15');
  const blocks = await page.locator('script[type="application/ld+json"]').evaluateAll((els) =>
    els.map((el) => JSON.parse(el.textContent || '{}') as Record<string, unknown>)
  );
  const work = blocks.find((x) => x['@type'] === 'Movie' || x['@type'] === 'TVSeries');
  expect(work).toBeTruthy();
  expect(work?.datePublished).toBeUndefined();
  expect(work?.aggregateRating).toBeUndefined();
  expect(JSON.stringify(work?.publisher)).toContain('#organization');

  const video = blocks.find((x) => x['@type'] === 'VideoObject');
  expect(JSON.stringify(video?.publisher)).toContain('#organization');

  const org = blocks.find((x) => x['@type'] === 'Organization');
  expect(org?.name).toBe('劇匯 JUHUI');
});

test('專題 hub 有 BreadcrumbList + ItemList，新 hub 有作品', async ({ page }) => {
  await page.goto('/topic/suspense-movie');
  await expect(page.locator('.grid > .card').first()).toBeVisible();
  const blocks = await page.locator('script[type="application/ld+json"]').evaluateAll((els) =>
    els.map((el) => JSON.parse(el.textContent || '{}') as Record<string, unknown>)
  );
  expect(blocks.some((x) => x['@type'] === 'BreadcrumbList')).toBeTruthy();
  expect(blocks.some((x) => x['@type'] === 'ItemList')).toBeTruthy();
});
