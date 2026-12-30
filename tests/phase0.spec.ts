import { test, expect } from '@playwright/test';

/**
 * Phase 0 防回歸（2026-12-18）
 * 呢批數字係「唔想再退步」嘅底線，唔係裝飾：
 *  - /search 曾經 21.5 MB、/rank 曾經 16.7 MB、首頁 3.5 MB（全部 inline 全庫索引）
 *  - 卡片以前係 <a> 包 <button>（無效嵌套），狀態／評分靠 hover 先見到
 *  - 首頁題材 chip 6/8 撳落去 0 結果
 *  - 700px 闊 header 溢出 33px
 */

const MB = 1024 * 1024;

test('/search 同 /rank HTML 唔再超過 1 MB', async ({ request }) => {
  for (const path of ['/search', '/rank']) {
    const r = await request.get(path);
    expect(r.ok(), path).toBeTruthy();
    const body = await r.body();
    expect(body.byteLength, `${path} HTML ${(body.byteLength / MB).toFixed(2)} MB`).toBeLessThan(MB);
  }
});

test('首頁 HTML 唔再帶全庫 statusData', async ({ request }) => {
  const r = await request.get('/');
  const html = await r.text();
  expect(html).not.toContain('id="statusData"');
  expect(Buffer.byteLength(html)).toBeLessThan(1.6 * MB);
});

test('卡片係 div + 獨立 a / button（有效嵌套、鍵盤可達）', async ({ page }) => {
  await page.goto('/tv');
  const card = page.locator('.grid > .card').first();
  expect(await card.evaluate((el) => el.tagName)).toBe('DIV');
  await expect(card.locator(':scope > a')).toHaveCount(1);
  await expect(card.locator(':scope > button.watchbtn')).toHaveCount(1);
  // 兩個獨立 focus target，而且 a 有 aria-label
  await expect(card.locator(':scope > a')).toHaveAttribute('aria-label', /睇詳情/);
});

test('狀態同評分唔靠 hover 都見到', async ({ page }) => {
  await page.goto('/tv');
  const ov = page.locator('.grid > .card .ov').first();
  await expect(ov).toBeVisible();
  expect(await ov.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
});

test('首頁題材 chip 全部撳落去有結果', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  const chips = page.locator('.glist a');
  const n = await chips.count();
  expect(n).toBeGreaterThanOrEqual(4);
  expect(n).toBeLessThanOrEqual(8);

  const labels: string[] = [];
  for (let i = 0; i < n; i++) labels.push((await chips.nth(i).innerText()).split('\n')[0]);

  for (const label of labels) {
    await page.goto(`/search?q=${encodeURIComponent(label)}`);
    await expect(page.locator('.sres')).toContainText('個結果', { timeout: 20_000 });
    // 全庫掃描要時間：等「仍在掃描」提示消失先讀最終數字
    await expect(page.locator('.scanhint')).toHaveCount(0, { timeout: 45_000 });
    const sres = await page.locator('.sres').innerText();
    const hits = Number((sres.match(/共\s*(\d+)\s*個結果/) ?? [])[1] ?? 0);
    expect(hits, `chip「${label}」`).toBeGreaterThan(0);
  }
});

test('header 由 390px 到 1440px 都唔溢出', async ({ page }) => {
  for (const w of [390, 414, 700, 768, 900, 1024, 1280, 1440]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('/tv');
    const overflow = await page.locator('.hdr').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow, `寬 ${w}px 溢出 ${overflow}px`).toBeLessThanOrEqual(0);
    // 工具掣唔可以推出視窗
    const right = await page.locator('.hdr .tools').evaluate((el) => el.getBoundingClientRect().right);
    expect(right).toBeLessThanOrEqual(w);
  }
});

test('演員名連去 /star/（Function 頁）', async ({ page }) => {
  await page.goto('/title/liangjing15');
  const link = page.locator('.castbox a', { hasText: '沈亦舟' }).first();
  // /star/ 由 Pages Function render，astro preview 冇 Function 所以只驗連結方向
  await expect(link).toHaveAttribute('href', /^\/star\//);
  await expect(page.locator('.castbox a[href^="/search"]')).toHaveCount(0);
});

test('相關推薦唔會嚟嚟去去同一批（兩部片重疊要低）', async ({ request }) => {
  const slugs = ['liangjing15', 'youzui'];
  const sets: string[][] = [];
  for (const s of slugs) {
    const html = await (await request.get(`/title/${s}`)).text();
    const seg = html.slice(html.indexOf('tgrel'));
    sets.push([...seg.matchAll(/href="\/title\/([^"]+)"/g)].map((m) => m[1]).slice(0, 8));
  }
  expect(sets[0].length).toBeGreaterThan(0);
  const overlap = sets[0].filter((x) => sets[1].includes(x)).length;
  expect(overlap).toBeLessThanOrEqual(3);
});

test('首頁 hero 用橫向 banner（cover）／冇 banner 時 fallback 兩層海報', async ({ page }) => {
  await page.goto('/');
  const slide = page.locator('.hero .slide').first();
  const bg = slide.locator('img.bgimg').first();
  await expect(bg).toHaveCount(1);
  expect(await bg.evaluate((el) => getComputedStyle(el).objectFit)).toBe('cover');
  if (await slide.locator('img.heroimg').count()) {
    // 有真橫圖：清晰 cover，唔應該再食海報 blur
    expect(await bg.evaluate((el) => getComputedStyle(el).filter)).not.toContain('blur');
  } else {
    // fallback：兩層圖（蒙底 + contain 海報牌）
    await expect(slide.locator('img.fgimg')).toHaveCount(1);
    expect(await slide.locator('img.fgimg').evaluate((el) => getComputedStyle(el).objectFit)).toBe('contain');
    expect(await bg.evaluate((el) => getComputedStyle(el).filter)).toContain('blur');
  }
});

test('主題切換唔會殘留金色陰影', async ({ page }) => {
  await page.goto('/tv');
  await page.evaluate(() => (document.documentElement.dataset.theme = 'violet'));
  // .nav a 有 .18s transition — 等佢穩定先讀
  await page.waitForFunction(() => {
    const el = document.querySelector('.nav a[aria-current]');
    return el && getComputedStyle(el).boxShadow.includes('167, 139, 250');
  });
  const shadow = await page
    .locator('.nav a[aria-current]')
    .first()
    .evaluate((el) => getComputedStyle(el).boxShadow);
  expect(shadow).not.toContain('245, 197, 24');
});
