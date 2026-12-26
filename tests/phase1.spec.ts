import { test, expect } from '@playwright/test';

/**
 * Phase 1–4 黏性 + M3（2026-12-20）
 * 守：
 *  - 全站 /track 開關（jf-track meta）同 Beacon 解耦；pageview 有送
 *  - /me 觀看護照（真數據）
 *  - 播放器播放速度掣＋記住線路；自動下一集（ended → 10 秒倒數）
 *  - 廣告 4 個版位（watchSide2／watchBelow 已填自家招租卡，靜態頁同一個 watchBelow 喺選集下）
 *  - B2B：/services 200、查詢表單有、/advertise 有連去 /services
 */

test('全站 /track 唔靠 Beacon：有 jf-track meta，pageview 會送', async ({ page }) => {
  const hits: string[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith('/track') && r.method() === 'POST') hits.push(r.postData() ?? '');
  });
  await page.goto('/');
  await expect(page.locator('meta[name="jf-track"]')).toHaveAttribute('content', '1');
  // Beacon 未設時唔應該有 cf-beacon，但 track 照送
  await expect.poll(() => hits.some((b) => b.includes('pageview')), { timeout: 5_000 }).toBe(true);
});

test('觀看護照：/me 用真 localStorage 數據顯示', async ({ page }) => {
  await page.goto('/me');
  const hist = [
    { slug: 'liangjing15', name: '两京十五日', kind: 'tv', year: 2026, poster: '', status: '更新至18集', ep: 3, t: 600, dur: 1200, at: Date.now() },
    { slug: 'youzui', name: '我的有罪之人', kind: 'tv', year: 2026, poster: '', status: '全12集', ep: 2, t: 300, dur: 900, at: Date.now() - 86400_000 },
  ];
  const fav = [{ slug: 'liangjing15', name: '两京十五日', kind: 'tv', year: 2026, poster: '', status: '更新至18集', ep: 3, at: Date.now() }];
  await page.evaluate(([h, f]) => {
    localStorage.setItem('juhui_hist', JSON.stringify(h));
    localStorage.setItem('juhui_fav', JSON.stringify(f));
    localStorage.setItem('line_health', JSON.stringify({ 'https://a/1.m3u8': -2, 'https://b/1.m3u8': 3 }));
  }, [hist, fav]);
  await page.reload();
  const pp = page.locator('#passport');
  await expect(pp).toBeVisible();
  await expect(pp.locator('.ppgrid div').nth(0)).toContainText('2'); // 睇過 2 部
  await expect(pp.locator('.ppgrid div').nth(1)).toContainText('15'); // 累計 15 分鐘
  await expect(pp.locator('.ppgrid div').nth(2)).toContainText('1'); // 追緊 1
  await expect(pp.locator('.ppgrid div').nth(3)).toContainText('2'); // 有睇片日數 2
  await expect(pp.locator('.ppgrid div').nth(5)).toContainText('1'); // 審判 1 條死線
  await expect(pp.locator('.ppfoot a[href="/spin"]')).toHaveCount(1);
});

test('播放器：播放速度掣循環、記住 localStorage；stage 有 data-maxep', async ({ page }) => {
  await page.goto('/watch/liangjing15');
  const stage = page.locator('.stage');
  await expect(stage).toHaveAttribute('data-maxep', /\d+/);
  const rate = page.locator('#rateBtn');
  await expect(rate).toHaveText('1×');
  await rate.click();
  await expect(rate).toHaveText('1.25×');
  expect(await page.evaluate(() => localStorage.getItem('juhui_rate'))).toBe('1.25');
  // 重新載入記住
  await page.reload();
  await expect(page.locator('#rateBtn')).toHaveText('1.25×');
  // 等 Player module 完成 mount（MANIFEST_PARSED 後會再套一次速度）
  await expect(page.locator('#scanbox')).toHaveClass(/done/, { timeout: 10_000 });
  expect(await page.locator('#v').evaluate((v) => (v as HTMLVideoElement).playbackRate)).toBeCloseTo(1.25, 2);
});

test('自動下一集：ended 後出 10 秒倒數，可取消', async ({ page }) => {
  await page.goto('/watch/liangjing15');
  // 等 Player module 綁好 listener
  await expect(page.locator('#scanbox')).toHaveClass(/done/, { timeout: 10_000 });
  await page.evaluate(() => {
    const v = document.getElementById('v') as HTMLVideoElement;
    v.pause();
    // synthetic ended：真實 video.ended 會變 true；唔設定嘅話 pending play event 會取消 .autonext（CI flaky）
    Object.defineProperty(v, 'ended', { configurable: true, get: () => true });
    v.dispatchEvent(new Event('ended'));
  });
  const box = page.locator('.autonext');
  await expect(box).toBeVisible();
  await expect(box).toContainText('第 2 集');
  await expect(box.locator('.an-n')).toHaveText('10');
  await box.locator('.an-cancel').click();
  await expect(box).toHaveCount(0);
});

test('廣告 4 個版位：watchSide2 同 watchBelow 出自家招租卡，靜態頁 watchBelow 喺選集下面', async ({ page }) => {
  await page.goto('/watch/liangjing15');
  // 桌面：側欄兩張並排（watchSide + watchSide2）
  await expect(page.locator('.wside [data-adbox="watchSide2"]')).toBeVisible();
  await expect(page.locator('.wside [data-adbox="watchSide2"] a')).toHaveAttribute('href', /utm_campaign=watchSide2/);
  // watchBelow 喺 epbox 之後
  const order = await page.evaluate(() => {
    const ep = document.querySelector('.wmain .epbox');
    const ad = document.querySelector('.wmain [data-adbox="watchBelow"]');
    if (!ep || !ad) return '';
    return ep.compareDocumentPosition(ad) & Node.DOCUMENT_POSITION_FOLLOWING ? 'after' : 'before';
  });
  expect(order).toBe('after');
  // 總共 4 個 data-adbox（msponsor + 側欄 2 + below）
  expect(await page.locator('[data-adbox]').count()).toBe(4);
});

test('B2B：/services 200、有 Demo／表單／三檔價、/advertise 有連過去', async ({ page, request }) => {
  const r = await request.get('/services');
  expect(r.status()).toBe(200);
  const txt = await r.text();
  expect(txt).toContain('/api/demo');
  expect(txt).toContain('leadForm');
  expect(txt).toContain('$35');
  expect(txt).toContain('$600');

  await page.goto('/advertise');
  await expect(page.locator('a[href="/services"]').first()).toBeVisible();
});

test('services 查詢表單：前端驗證（空名／壞 email／短訊息）', async ({ page }) => {
  await page.goto('/services');
  await page.locator('#lGo').click();
  await expect(page.locator('#lMsgOut')).toContainText('稱呼');
  await page.locator('#lName').fill('陳生');
  await page.locator('#lEmail').fill('not-an-email');
  await page.locator('#lGo').click();
  await expect(page.locator('#lMsgOut')).toContainText('Email');
  await page.locator('#lEmail').fill('test@example.com');
  await page.locator('#lMsg').fill('短');
  await page.locator('#lGo').click();
  await expect(page.locator('#lMsgOut')).toContainText('至少 5');
});

test('title 相關推薦用 PosterCard（div.card + a + button）', async ({ page }) => {
  await page.goto('/title/liangjing15');
  const card = page.locator('.tgrel .grid > .card').first();
  await expect(card).toHaveCount(1);
  expect(await card.evaluate((el) => el.tagName)).toBe('DIV');
  await expect(card.locator(':scope > a.cardlink')).toHaveCount(1);
  await expect(card.locator(':scope > button.watchbtn')).toHaveCount(1);
});
