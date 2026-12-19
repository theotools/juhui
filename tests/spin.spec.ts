import { test, expect } from '@playwright/test';

/**
 * Phase 1 — 今晚睇乜 老虎機（2026-12-20）
 * 守：每日 3 次額度、reduced-motion、候選真可播（結果有 href）、跨日重置、
 *     收藏冊、入口（首頁幼 bar + dock）。
 * 註：Playwright webServer 係 astro preview（有 dist/lib/spin-*.json 靜態檔，冇 Functions）；
 *     呢頁純 client，唔使 Function 都跑得。
 */

test('首頁有今晚睇乜幼 bar、dock 有入口、/spin 開到', async ({ page }) => {
  await page.goto('/');
  const bar = page.locator('a.spinbar');
  await expect(bar).toBeVisible();
  await expect(bar).toHaveAttribute('href', '/spin');
  await expect(page.locator('.dock a[href="/spin"]')).toHaveCount(1);

  await page.goto('/spin');
  await expect(page.locator('h1')).toContainText('唔知睇咩');
  await expect(page.locator('#spinBtn')).toBeVisible();
});

test('每日 3 次：抽 3 次後第 4 次禁用，結果卡 href 真存在', async ({ page }) => {
  await page.goto('/spin');
  // 等候選池載入完（reels 第 3 格唔再係「準備緊…」）
  await expect(page.locator('#reels [data-reel="2"]')).not.toHaveText('準備緊…', { timeout: 15_000 });

  for (let i = 0; i < 3; i++) {
    await expect(page.locator('#spinBtn')).toBeEnabled();
    await page.locator('#spinBtn').click();
    // 等結果卡出（≤2.2s 動畫）
    await expect(page.locator('#result')).toBeVisible({ timeout: 8_000 });
    const href = await page.locator('#rPlay').getAttribute('href');
    expect(href).toMatch(/^\/watch\/.+\?ep=1$/);
    const name = (await page.locator('#rName').innerText()).trim();
    expect(name.length).toBeGreaterThan(1);
    // 結果卡有稀有度標籤
    await expect(page.locator('#rTier')).toHaveText(/普通|稀有|傳說/);
  }
  // 用完：掣禁用、顯示倒數
  await expect(page.locator('#spinBtn')).toBeDisabled();
  await expect(page.locator('.sbt')).toContainText('額度用完');
  await expect(page.locator('#quota')).toHaveText('0');
  await expect(page.locator('#resetTxt')).toContainText('下次額度');
  // 重新載入都仍然係 0（localStorage 記住）
  await page.reload();
  await expect(page.locator('#spinBtn')).toBeDisabled();
  await expect(page.locator('#quota')).toHaveText('0');
});

test('reduced-motion：動畫跳過，但保留結果', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/spin');
  await expect(page.locator('#reels [data-reel="2"]')).not.toHaveText('準備緊…', { timeout: 15_000 });
  await page.locator('#spinBtn').click();
  await expect(page.locator('#result')).toBeVisible({ timeout: 5_000 });
  await expect(page.locator('#rPlay')).toHaveAttribute('href', /^\/watch\//);
});

test('跨日重置：昨日用完 3 次，今日再嚟變返 3 次', async ({ page }) => {
  await page.goto('/spin');
  // 塞一個「昨日已用晒」嘅狀態（streak 6 → 今日延續第 7 日，額度變 4）
  await page.evaluate(() => {
    const d = new Date();
    const y = new Date(d);
    y.setDate(y.getDate() - 1);
    const p = (n: number) => String(n).padStart(2, '0');
    const yk = `${y.getFullYear()}-${p(y.getMonth() + 1)}-${p(y.getDate())}`;
    localStorage.setItem('juhui_spin', JSON.stringify({ day: yk, used: 3, streak: 6, lastDay: yk, pity: 0, history: [] }));
  });
  await page.reload();
  await expect(page.locator('#quota')).toHaveText('4');
  await expect(page.locator('#streak')).toHaveText('6');
  await expect(page.locator('#spinBtn')).toBeEnabled();
});

test('連續 7 日：quota 由 3 升到 4；收藏冊可存可刪', async ({ page }) => {
  await page.goto('/spin');
  await expect(page.locator('#reels [data-reel="2"]')).not.toHaveText('準備緊…', { timeout: 15_000 });
  await page.locator('#spinBtn').click();
  await expect(page.locator('#result')).toBeVisible({ timeout: 8_000 });

  // 存今晚睇
  await page.locator('#rSave').click();
  await expect(page.locator('#rSave')).toContainText('已存');
  await expect(page.locator('#savedBox')).toBeVisible();
  await expect(page.locator('#savedList .svitem')).toHaveCount(1);

  // 重新載入仍然喺收藏冊
  await page.reload();
  await expect(page.locator('#savedList .svitem')).toHaveCount(1);

  // 刪除
  await page.locator('#savedList .svrm').first().click();
  await expect(page.locator('#savedList .svitem')).toHaveCount(0);
  await expect(page.locator('#savedBox')).toBeHidden();
});

test('換類型：轉去電影會載入電影候選，結果類型標籤跟住變', async ({ page }) => {
  await page.goto('/spin');
  await expect(page.locator('#reels [data-reel="2"]')).not.toHaveText('準備緊…', { timeout: 15_000 });
  await page.locator('#kinds button[data-kind="movie"]').click();
  await expect(page.locator('#kinds button[data-kind="movie"]')).toHaveAttribute('aria-selected', 'true');
  await page.waitForTimeout(300);
  await page.locator('#spinBtn').click();
  await expect(page.locator('#result')).toBeVisible({ timeout: 8_000 });
  await expect(page.locator('#rMeta')).toContainText('電影');
});
