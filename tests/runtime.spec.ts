import { test, expect } from '@playwright/test';

test('首頁渲染無 console error', async ({ page }) => {
  const errs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text());
  });
  page.on('pageerror', (e) => errs.push(e.message));

  await page.goto('/');
  await expect(page.locator('h1').first()).toBeVisible();
  await expect(page.locator('[data-hero-rail] .rail')).toBeVisible();
  expect(errs.filter((e) => !/favicon|img\/|Failed to load resource/i.test(e))).toEqual([]);
});

test('分類頁有海報格', async ({ page }) => {
  await page.goto('/tv');
  await expect(page.locator('h1').first()).toContainText('劇集');
  expect(await page.locator('.grid > .card').count()).toBeGreaterThan(0);
});

test('分類頁篩選 / 排序即時生效', async ({ page }) => {
  await page.goto('/tv');
  const cards = page.locator('.grid > .card');
  const total = await cards.count();

  // 揀「悬疑」→ 全庫 facet crossGrid 出結果（預設繁體，用 data-value 避免文字轉換影響）
  await page.locator('[data-facet="type"][data-value="悬疑"]').click();
  const shown = page.locator('.grid > .card:visible');
  await expect(shown.first()).toBeVisible({ timeout: 10_000 });
  expect(await shown.count()).toBeGreaterThan(0);
  for (const g of await shown.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.genres))) {
    expect(g).toContain('悬疑');
  }

  // 揀「全部」→ 還原本頁 24 張
  await page.locator('[data-facet="type"][data-value="全部"]').click();
  await expect(page.locator('#crossGrid')).toBeHidden();
  expect(await page.locator('.grid > .card:visible').count()).toBe(total);

  // 排序：評分最高 → 第一張要係最高分
  await page.locator('[data-sort="评分最高"]').click();
  const ratings = await page
    .locator('.grid > .card:visible')
    .evaluateAll((els) => els.map((e) => Number((e as HTMLElement).dataset.rating) || 0));
  expect(ratings).toEqual([...ratings].sort((a, b) => b - a));
});

test('播放頁有播放器同選集', async ({ page }) => {
  await page.goto('/watch/nimen');
  await expect(page.locator('.stage video')).toBeAttached();
  await expect(page.locator('.eps a').count()).resolves.toBeGreaterThan(0);
  await expect(page.locator('.lines button').first()).toBeVisible();
});

test('播放頁顯示演職員，演員名連去演員頁', async ({ page }) => {
  await page.goto('/watch/liangjing15');
  await expect(page.locator('.castbox .lab').first()).toHaveText('導演');
  await expect(page.locator('.castbox')).toContainText('沈亦舟');
  // 演員名 → /star/ 作品頁（該頁由 Pages Function render，astro preview 冇 Function，所以只驗連結）
  await expect(page.locator('.castbox a', { hasText: '沈亦舟' }).first()).toHaveAttribute(
    'href',
    '/star/' + encodeURIComponent('沈亦舟')
  );
});

test('繼續观看：首頁會出現上次睇到嘅片', async ({ page }) => {
  const hist = [
    {
      slug: 'liangjing15',
      name: '两京十五日',
      kind: 'tv',
      year: 2026,
      poster: '',
      status: '更新至18集',
      ep: 3,
      t: 120,
      dur: 600,
      at: Date.now(),
    },
  ];
  await page.goto('/');
  // 加頁面載入後先塞（唔用 addInitScript，否則每次導航都會重新塞返）
  await page.evaluate((h) => localStorage.setItem('juhui_hist', JSON.stringify(h)), hist);
  await page.reload();

  await expect(page.locator('#cwSec')).toBeVisible();
  const card = page.locator('#cwRail .card').first();
  await expect(card).toHaveAttribute('href', /watch\/liangjing15\?ep=3/);

  // 刪除紀錄後橫欄要消失
  await page.goto('/me');
  await page.locator('[data-hist]').first().click();
  await expect(page.locator('#hist .rrow')).toHaveCount(0);

  await page.goto('/');
  await expect(page.locator('#cwSec')).toBeHidden();
});

test('直播頁可以揀台（換台唔使刷新）', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));

  await page.goto('/live');
  await expect(page.locator('.stage[data-live-page] video')).toBeAttached();
  const cards = page.locator('.lvcard');
  expect(await cards.count()).toBeGreaterThan(1);

  // 揀第二個台：播緊嗰台要變
  await cards.nth(1).click();
  await expect(page.locator('.stage [id="chName"]')).toHaveText((await cards.nth(1).locator('.t').textContent()) ?? '');
  await expect(cards.nth(1)).toHaveClass(/on/);

  // 分類過濾
  await page.locator('#lvcats button').nth(1).click();
  expect(await page.locator('.lvcard:visible').count()).toBeGreaterThan(0);

  expect(errs.filter((e) => !/m3u8|api\/|Failed to load resource/i.test(e))).toEqual([]);
});

test('追劇清單可寫入 / 移除', async ({ page }) => {
  await page.goto('/tv');
  await page.locator('.watchbtn').first().click();
  await page.goto('/me');
  await expect(page.locator('.rrow')).toHaveCount(1);
  const raw = await page.evaluate(() => localStorage.getItem('juhui_fav'));
  expect(raw).toContain('slug');

  await page.locator('.rrow .rm').first().click();
  await expect(page.locator('.rrow')).toHaveCount(0);
});

test('追劇更新提醒：status 有新集先顯示', async ({ page }) => {
  // 先攞一部真片嘅 slug 同 status（卡片係 div.card > a，href 喺入面條 a）
  await page.goto('/tv');
  const card = page.locator('.grid > .card').first();
  const slug = (await card.locator('a').first().getAttribute('href'))?.replace(/^\/(watch|title)\//, '').split('?')[0] ?? '';
  expect(slug).toBeTruthy();

  // 模擬用戶「舊快照」：status 集數比而家細
  await page.evaluate(([s]) => {
    const fav = [{ slug: s, name: '測試', kind: 'tv', year: 2026, poster: '', status: '更新至01集', ep: 1, at: Date.now() }];
    localStorage.setItem('juhui_fav', JSON.stringify(fav));
    // 唔設 juhui_upd_seen — 應該即刻彈
  }, [slug]);

  await page.goto('/');
  await expect(page.locator('#updSec')).toBeVisible({ timeout: 8000 });
  const row = page.locator('#updList .updrow').first();
  await expect(row).toContainText('→');

  // 撳入去之後 mark seen，再返首頁就唔會再彈同一個
  await row.click();
  await page.waitForLoadState('domcontentloaded');
  await page.goto('/');
  await expect(page.locator('#updSec')).toBeHidden();
});

test('搜尋有結果', async ({ page }) => {
  await page.goto('/search?q=泥面人');
  await expect(page.locator('.grid .card').first()).toBeVisible({ timeout: 10_000 });
});

test('搜尋支援繁體字（權力的遊戲）', async ({ page }) => {
  await page.goto('/search?q=' + encodeURIComponent('權力的遊戲'));
  await expect(page.locator('.grid .card').first()).toBeVisible({ timeout: 20_000 });
});

test('搜尋支援英文片名同英文題材關鍵字', async ({ page }) => {
  await page.goto('/search?q=' + encodeURIComponent('Running Man'));
  await expect(page.locator('.grid .card').first()).toBeVisible({ timeout: 20_000 });
  await page.goto('/search?q=' + encodeURIComponent('korean drama'));
  await expect(page.locator('.grid .card').first()).toBeVisible({ timeout: 20_000 });
});

test('首頁地區分頁會過濾海報軌', async ({ page }) => {
  await page.goto('/');
  const cards = page.locator('[data-hero-rail] .rail .cell');
  const total = await cards.count();
  expect(total).toBeGreaterThan(0);

  const second = page.locator('#railTabs button').nth(1);
  const region = (await second.getAttribute('data-region')) ?? '';
  await second.click();

  const visible = page.locator('[data-hero-rail] .rail .cell:visible');
  expect(await visible.count()).toBeGreaterThan(0);
  expect(await visible.count()).toBeLessThanOrEqual(total);

  for (const r of await visible.evaluateAll((els) =>
    els.map((e) => (e.querySelector('.card') as HTMLElement | null)?.dataset.region ?? '')
  )) {
    expect(r).toContain(region);
  }
});

test('主題切換會寫入 localStorage', async ({ page }) => {
  await page.goto('/');
  const before = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.locator('#themeBtn').click();
  const after = await page.evaluate(() => document.documentElement.dataset.theme);
  const stored = await page.evaluate(() => localStorage.getItem('juhui_theme'));
  expect(after).not.toBe(before);
  expect(stored).toBe(after);
});

test('簡繁切換會轉換介面同片名（預設港式繁體）', async ({ page }) => {
  await page.goto('/tv');
  // 預設港式繁體（OpenCC lazy load 轉換）
  await expect(page.locator('.cathead h1')).toContainText('劇集頻道');

  // 撳一下切簡體
  await page.locator('#langBtn').click();
  await page.waitForFunction(() => document.documentElement.dataset.lang === 'cn');
  await expect(page.locator('.cathead h1')).toContainText('剧集频道');
  expect(await page.getAttribute('html', 'lang')).toBe('zh-Hans');
  await expect(page.locator('.hdr .nav a').first()).toHaveText('首页');

  // 換頁後仍然保持簡體
  await page.goto('/watch/nimen');
  await page.waitForFunction(() => document.documentElement.dataset.lang === 'cn');
  await expect(page.locator('.ephd h2')).toHaveText('选集');

  // 再切返繁體
  await page.locator('#langBtn').click();
  await page.waitForFunction(() => document.documentElement.dataset.lang === 'tw');
  expect(await page.evaluate(() => localStorage.getItem('juhui_lang'))).toBe('tw');
});

test('RSS 有合法 XML', async ({ request }) => {
  const r = await request.get('/feed.xml');
  expect(r.ok()).toBeTruthy();
  const xml = await r.text();
  expect(xml.startsWith('<?xml')).toBeTruthy();
  expect(xml).toContain('<channel>');
});

test('追劇日曆頁渲染（Phase 3）', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('/schedule', { waitUntil: 'load' });
  // 等圖片 onerror / lazyload 塵埃落定（CI headless 較慢）
  await page.waitForTimeout(1500);
  await expect(page.locator('.rhead h1')).toContainText('更新');
  // 今日快訊或近三日至少一區有內容
  const hasCards = (await page.locator('.sccard').count()) > 0;
  const hasDays = (await page.locator('.schday').count()) > 0;
  expect(hasCards || hasDays).toBeTruthy();
  // 過濾資源載入類雜音（CI headless 網絡抖動會出各種 Failed/404），只睇真 JS 錯誤
  expect(
    errs.filter((e) => !/favicon|img\/|Failed to load|net::|404|timeout/i.test(e))
  ).toEqual([]);
});

test('分類頁追更速報 ticker（Phase 3）', async ({ page }) => {
  await page.goto('/tv');
  const ticker = page.locator('.tickerbox');
  if ((await ticker.count()) === 0) return; // 冇更新紀錄嘅日子唔會有 ticker — 合法
  await expect(ticker.first()).toBeVisible();
  await expect(ticker.locator('.tscroll a').first()).toBeVisible();
});

test('UTM 入站會帶去 /track（first-party 歸因）', async ({ page }) => {
  const hits: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/track')) hits.push(r.postData() ?? '');
  });
  await page.goto('/?utm_source=telegram&utm_medium=social&utm_campaign=launch_test');
  await page.waitForTimeout(900);
  expect(hits.some((b) => b.includes('"src":"telegram"') && b.includes('"camp":"launch_test"'))).toBeTruthy();
});

test('首頁區塊次序（Top10 → 本週追劇 → 精選電影 → 熱門劇集 → …）', async ({ page }) => {
  await page.goto('/');
  const order = await page
    .locator('main [data-home-section]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-home-section')));
  expect(order).toEqual(['top10', 'weekly', 'movie', 'tv', 'short', 'variety', 'anime', 'topic']);
});

test('分類頁篩選：顯示全庫命中數＋crossGrid 全庫結果，可還原', async ({ page }) => {
  await page.goto('/tv/');
  const totalText = (await page.locator('#hitsAll').innerText()).replace(/[^\d]/g, '');
  expect(Number(totalText)).toBeGreaterThan(24);
  const chip =
    (await page.locator('[data-facet="type"][data-value="剧情"]').count())
      ? page.locator('[data-facet="type"][data-value="剧情"]')
      : page.locator('[data-facet="type"]').nth(1);
  await chip.click();
  await expect(page.locator('#crossGrid')).toBeVisible({ timeout: 10_000 });
  expect(await page.locator('#crossGrid .card').count()).toBeGreaterThan(0);
  const hits = Number((await page.locator('#cnt').innerText()).replace(/[^\d]/g, ''));
  expect(hits).toBeGreaterThan(24);
  // 撳「全部」還原本頁 24 張 + pagination
  await page.locator('[data-facet="type"][data-value="全部"]').click();
  await expect(page.locator('#crossGrid')).toBeHidden();
  expect(await page.locator('.grid > .card:visible').count()).toBe(24);
});

test('A2HS 提示：隱藏狀態／顯示後可撳可關閉，記住唔再彈', async ({ page }) => {
  await page.goto('/');
  // 未夠 2.5 秒前應該真係 hidden（CSS 唔可以蓋過 hidden attribute）
  expect(await page.locator('#a2hs').evaluate((el) => getComputedStyle(el).display)).toBe('none');
  await expect(page.locator('#a2hs')).toBeVisible({ timeout: 6000 });
  await expect(page.locator('#a2hsOk')).toBeVisible();
  await page.locator('#a2hs #a2hsNo').click();
  await expect(page.locator('#a2hs')).toBeHidden();
  await page.reload();
  await page.waitForTimeout(2800);
  await expect(page.locator('#a2hs')).toBeHidden();
});

test('本週追劇：7 日 tile、今日 active、撳日期可切換、連去 /schedule', async ({ page }) => {
  await page.goto('/');
  const wk = page.locator('[data-weekly]');
  await expect(wk).toBeVisible();
  const days = wk.locator('[data-wk-day]');
  await expect(days).toHaveCount(7);
  await expect(wk.locator('[data-wk-day].on')).toHaveCount(1);
  await expect(wk.locator('[data-wk-body].on')).toHaveCount(1);
  await expect(wk.locator('.wk-all')).toHaveAttribute('href', '/schedule');
  await expect(wk.locator('.wk-body.on .wk-colhd')).toHaveCount(4);
  expect(await wk.locator('.wk-body.on .wk-item').count()).toBeGreaterThan(0);

  const first = days.first();
  const key = await first.getAttribute('data-wk-day');
  await first.click();
  await expect(first).toHaveClass(/\bon\b/);
  await expect(wk.locator(`[data-wk-body="${key}"]`)).toHaveClass(/\bon\b/);
});
