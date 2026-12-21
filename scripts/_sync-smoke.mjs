/**
 * 一次性驗證：起一個假 macCMS 接口 → 跑 scripts/sync.mjs → 檢查 library.json
 *   node scripts/_sync-smoke.mjs
 * 跑完會自動還原 sources.mjs 同刪 library.json。
 */
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFile, writeFile, copyFile, rm } from 'node:fs/promises';

const PAGE_SIZE = 5;
const PAGES = 4;
const TOTAL = PAGE_SIZE * PAGES;

const mk = (i) => ({
  vod_name: `測試劇集 ${i}`,
  vod_pic: `https://img.example.com/p${i}.jpg`,
  vod_year: '2026',
  vod_score: '8.5',
  vod_remarks: `更新至${(i % 7) + 1}集`,
  vod_area: '华语',
  type_name: i % 5 === 0 ? '电影' : '国产剧',
  vod_class: '悬疑,犯罪',
  vod_content: `<p>簡介 ${i}</p>`,
  vod_play_from: '線路A$$$線路B',
  vod_play_url:
    `第1集$https://a.example.com/${i}/1.m3u8#第2集$https://a.example.com/${i}/2.m3u8` +
    `$$$第1集$https://b.example.com/${i}/1.m3u8`,
});

const server = createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname !== '/api.php/provide/vod/') return res.writeHead(404).end('not found');
  const pg = Number(u.searchParams.get('pg') || 1);
  const list = Array.from({ length: PAGE_SIZE }, (_, k) => mk(pg * 100 + k));
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ list, page: pg, pagecount: PAGES, total: TOTAL }));
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
console.log(`mock api → http://127.0.0.1:${port}/api.php/provide/vod/`);

const SRC = 'scripts/sources.mjs';
const BAK = 'scripts/_sources.bak.mjs';
const LIB = 'src/data/generated/library.json';

await copyFile(SRC, BAK);
// 先備份真片庫（finally 還原），再清空等 mock sync 由零開始採
let libBackup = null;
try { libBackup = await readFile(LIB); } catch {}
await rm(LIB, { force: true });

await writeFile(
  SRC,
  `export const sources = [{ id: 'mock', name: 'Mock', api: 'http://127.0.0.1:${port}/broken/api.php/provide/vod/', apis: ['http://127.0.0.1:${port}/api.php/provide/vod/'], weight: 9 }];
export const KEEP_KINDS = ['电视剧', '电影'];
export const DEFAULT_MAX_PAGES = ${PAGES};
export const IMAGE_PROXY = '';
export const STALE_DAYS = 0;
`
);

const run = () =>
  new Promise((resolve, reject) => {
    const p = spawn(process.execPath, ['scripts/sync.mjs'], {
      stdio: 'inherit',
      env: { ...process.env, MAX_PAGES: String(PAGES), CONCURRENCY: '2', NO_SEED: '1' },
    });
    p.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`sync exit ${code}`))));
  });

let failed = 0;
try {
  // libBackup 已喺檔案頂 backup 好（rm 之前）— CI 流程 smoke → build → playwright 跑完要還原返
  await run();

  const lib = JSON.parse(await readFile(LIB, 'utf8'));
  const check = (name, cond, extra = '') => {
    console.log(`${cond ? '✓' : '✗'} ${name}${extra ? ` — ${extra}` : ''}`);
    if (!cond) failed++;
  };

  check('抓到全部片', lib.length === TOTAL, `${lib.length}/${TOTAL}`);
  check('每部有 2 條線路', lib.every((t) => t.lines?.length === 2));
  check('線路名有 A/B', lib.every((t) => t.lines.map((l) => l.name).join() === '線路A,線路B'));
  check('集數正確', lib.every((t) => t.episodes === 2 && t.lines[0].episodes.length === 2));
  check('有 kind', lib.every((t) => ['tv', 'movie'].includes(t.kind)));
  check('海報／簡介有去標籤', lib.every((t) => t.poster.startsWith('https://img.example.com/') && !t.synopsis.includes('<')));
  check('slug 唯一', new Set(lib.map((t) => t.slug)).size === lib.length);
  check('有 slug 帶年份', lib.every((t) => /-2026$/.test(t.slug)));
} catch (e) {
  console.error('✗ 執行失敗：', e.message);
  failed++;
} finally {
  await copyFile(BAK, SRC);
  await rm(BAK, { force: true });
  // 還原真片庫（有 backup 先還；唔好 rm 淨空 — 後續 build 要用）
  try {
    if (libBackup) await writeFile(LIB, libBackup);
    else await rm(LIB, { force: true });
  } catch {}
  server.close();
}

console.log(failed ? `\n✗ ${failed} 項失敗` : '\n✓ sync 全部通過');
process.exit(failed ? 1 : 0);
