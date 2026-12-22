import { test, expect } from '@playwright/test';

/**
 * M0 — 變現基建（2026-12-19）
 * 守四樣：
 *  1. 廣告位真係出到（唔可以改壞 ads.ts / AdSlot 之後靜靜變空白）
 *  2. 曝光同點擊真係有上報（同 session 唔重複曝光）
 *  3. 廣告主／聯盟要嘅信任頁一定要在
 *  4. 站內連結唔應該另開新視窗、外部連結一定要 sponsored + noopener
 */

test('首頁 banner 出到、連 /advertise、唔另開視窗', async ({ page }) => {
  await page.goto('/');
  const box = page.locator('[data-adbox="homeTop"]');
  await expect(box).toBeVisible();
  const a = box.locator('a.ad');
  await expect(a).toHaveAttribute('href', '/advertise');
  await expect(box.locator('img')).toHaveAttribute('src', '/ad-slot.svg');
  // 自家連結唔應該開新視窗（Astro 會輸出 target="" 或唔出，兩者都算）
  const target = await a.getAttribute('target');
  expect(target === null || target === '').toBeTruthy();
});

test('播放頁贊助卡有 UTM、有 sponsored 標記', async ({ page }) => {
  await page.goto('/watch/liangjing15');
  // 窄螢幕（Playwright 預設 1280×720，但仍要覆蓋手機變體）：取實際顯示嗰張
  const box = page.locator('[data-adbox="watchSide"]:visible').first();
  await expect(box).toBeVisible();
  const a = box.locator('a.ad').first();
  await expect(a).toHaveAttribute('rel', /sponsored/);
  await expect(a).toHaveAttribute('target', '_blank');
  await expect(a).toHaveAttribute('href', /utm_campaign=watchSide/);
});

test('曝光有上報，同一 session 唔會重複', async ({ page }) => {
  const hits: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/api/ad')) hits.push(r.postData() ?? '');
  });
  const imps = () => hits.filter((b) => b.includes('"homeTop"') && b.includes('"imp"')).length;

  await page.goto('/');
  await page.locator('[data-adbox="homeTop"]').scrollIntoViewIfNeeded();
  await expect.poll(imps).toBeGreaterThan(0);

  const first = imps();
  await page.reload();
  await page.locator('[data-adbox="homeTop"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  // 同一 session：sessionStorage 記住咗，唔會再加
  expect(imps()).toBe(first);
});

test('撳廣告會報 click', async ({ page }) => {
  const clicks: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/api/ad')) clicks.push(r.postData() ?? '');
  });
  await page.goto('/');
  await page.locator('[data-adbox="homeTop"] a.ad').click();
  await expect.poll(() => clicks.filter((b) => b.includes('"click"')).length).toBeGreaterThan(0);
  expect(clicks.find((b) => b.includes('"click"'))).toContain('homeTop');
});

test('信任頁同 ads.txt 全部 200', async ({ request }) => {
  for (const p of ['/privacy', '/about', '/terms', '/advertise', '/ads.txt']) {
    const r = await request.get(p);
    expect(r.status(), p).toBe(200);
  }
  const txt = await (await request.get('/ads.txt')).text();
  expect(txt).toContain('ads.txt');
});

test('合作頁有價、有聯絡、有數據區', async ({ page }) => {
  await page.goto('/advertise');
  await expect(page.locator('.pr').first()).toContainText('$');
  await expect(page.locator('body')).toContainText('ads [at] juhuitv');
  await expect(page.locator('.pl')).toHaveCount(4);
  await expect(page.locator('#live')).toHaveCount(1);
});

test('support 頁講清楚只擺靜態卡', async ({ page }) => {
  await page.goto('/support');
  const body = await page.locator('body').innerText();
  expect(body).toContain('靜態');
  expect(body).toMatch(/冇彈窗|零彈窗/);
  await expect(page.locator('a[href*="t.me/juhuitvapp"]').first()).toBeVisible();
});

test('播放卡頓 5 秒顯示 VPN 提示（可關閉、有 UTM）', async ({ page }) => {
  // 唔好俾播放器自動 play（唔係一陣 playing 事件會清咗 stall timer）
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () {
      return Promise.resolve();
    };
  });
  await page.goto('/watch/liangjing15');
  // 等播放器 script 初始化完（#st 唔再係「待機」）
  await page.waitForFunction(() => {
    const el = document.getElementById('st');
    return el && el.textContent && el.textContent !== '待機';
  }, null, { timeout: 15000 });
  await page.evaluate(() => {
    const v = document.querySelector('video');
    if (v) {
      v.pause();
      v.dispatchEvent(new Event('waiting'));
    }
  });
  const hint = page.locator('#vpnHint');
  await expect(hint).toBeVisible({ timeout: 9000 });
  await expect(hint.locator('a.vh-cta')).toHaveAttribute('href', /utm_campaign=vpnHint/);
  await hint.locator('.vh-x').click();
  await expect(hint).toHaveCount(0);
});

test('隱私頁有講第三方同 localStorage', async ({ page }) => {
  await page.goto('/privacy');
  const body = await page.locator('body').innerText();
  expect(body).toContain('localStorage');
  expect(body).toContain('Cloudflare');
  expect(body).toMatch(/贊助商|affiliate/);
});
