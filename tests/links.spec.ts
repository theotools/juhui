import { test, expect } from '@playwright/test';
import fg from 'fast-glob';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

// yzzy 加源後線路池 ~90k 條，舊檔自然淘汰率高（2026-12-17 夜間實測本地 22–55% 波動；
// CI runner 打中國 CDN 更死 — MAX_DEAD_PCT=35 由 e2e.yml env 控制）。呢個 test 只係煙霧警報，
// 死線清理交返 sync-auto probe workflow 專責。
const MAX_DEAD_PCT = Number(process.env.MAX_DEAD_PCT ?? 45);

/** 內部連結都要有對應檔案 */
test('無內部 404', async () => {
  const files = await fg('dist/**/*.html');
  expect(files.length).toBeGreaterThan(0);

  const missing = new Set<string>();

  for (const f of files) {
    const html = await readFile(f, 'utf8');
    for (const m of html.matchAll(/href="(\/[^"#?]*)/g)) {
      const href = m[1];
      if (/\$\{/.test(href)) continue; // JS template literal（inline script 內），唔係真連結
      if (/^\/(_astro|m3u8|img|stream|api|track)/.test(href)) continue;
      // /watch/* /title/* /star/* 長尾由 Pages Function 動態 render，dist 冇檔係正常（方案 B 輕量版）
      if (/^\/(watch|title|star)\//.test(href)) continue;
      if (/\.(xml|txt|svg|ico|json)$/.test(href)) continue;

      const clean = href.replace(/\/$/, '');
      const candidates = [
        path.join('dist', clean, 'index.html'),
        path.join('dist', `${clean}.html`),
        path.join('dist', clean),
      ];
      if (!clean) continue;
      if (!candidates.some((c) => existsSync(c))) missing.add(`${href}  ←  ${f}`);
    }
  }

  console.log(`掃描 ${files.length} 頁，斷鏈 ${missing.size}`);
  expect([...missing].slice(0, 20)).toEqual([]);
});

/** SEO 基本盤 */
test('每頁有 title / canonical', async () => {
  const files = await fg(['dist/**/*.html', '!dist/me/**', '!dist/search/**', '!dist/admin/**', '!dist/sources/**']);
  // Search Console 驗證檔（google503c…html 呢類）係 Google 指定嘅原樣檔案，
  // 冇 title/canonical 係正常，唔好拿嚟測
  const real = files.filter((f) => !/^google[a-z0-9]+\.html$/i.test(path.basename(f)));

  for (const f of real.slice(0, 200)) {
    const html = await readFile(f, 'utf8');
    expect(html, f).toMatch(/<title>[^<]{4,}<\/title>/);
    expect(html, f).toMatch(/rel="canonical"/);

    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      expect(() => JSON.parse(m[1]), `${f} ld+json`).not.toThrow();
    }
  }
});

/** m3u8 抽樣（有採集資料先跑） */
test('m3u8 存活率', async ({ request }) => {
  // CI runner 喺海外機房，中國 CDN 線路實測可達 100% 死鏈（地區封鎖/節點屏蔽），
  // 存活率只有喺接近真實用戶網絡環境先有意義 — CI 一律跳過，本地/probe workflow 負責把關
  test.setTimeout(240_000); // 抽樣 40 條 × 12s timeout 理論最長 480s；240s 上限（線路池大咗之後 30s 預設唔夠）
  if (process.env.CI) test.skip(true, 'CI 環境打中國 CDN 冇代表性，由 probe workflow 把關');
  const lib = JSON.parse(await readFile('src/data/generated/library.json', 'utf8').catch(() => '[]'));
  const urls: string[] = [];
  for (const t of lib) for (const l of t.lines ?? []) {
    const ep = l.episodes?.[0];
    if (ep?.url) urls.push(ep.url);
  }
  if (!urls.length) test.skip(true, '未有採集資料（先 npm run sync）');

  const sample = urls.sort(() => Math.random() - 0.5).slice(0, Number(process.env.SAMPLE ?? 80));
  const dead: string[] = [];

  for (const u of sample) {
    const r = await request.get(u, { headers: { Range: 'bytes=0-2047' }, timeout: 12_000 }).catch(() => null);
    const body = r ? await r.text().catch(() => '') : '';
    if (!r || !r.ok() || !body.includes('#EXTM3U')) dead.push(u);
  }

  const pct = sample.length ? (dead.length / sample.length) * 100 : 0;
  console.log(`抽樣 ${sample.length}，死鏈 ${dead.length}（${pct.toFixed(1)}%）`);
  expect(pct).toBeLessThanOrEqual(MAX_DEAD_PCT);
});
