/**
 * 一次性驗證：塞一份「採集結果」落 generated/library.json → build → 檢查產出 HTML。
 *   node scripts/_build-smoke.mjs
 * 跑完會還原（刪返 library.json）。
 */
import { spawn } from 'node:child_process';
import { writeFile, readFile, rm } from 'node:fs/promises';

const LIB = 'src/data/generated/library.json';

const lib = [
  {
    slug: 'jiasheng-2026',
    kind: 'tv',
    name: '假數據測試劇',
    nameTw: '假數據測試劇',
    year: 2026,
    rating: 9.1,
    status: '全8集',
    episodes: 3,
    genres: ['悬疑', '犯罪'],
    region: '华语',
    poster: 'nKhiK99WZohc3fJsTXJLf4SrSEY.jpg',
    synopsis: '用嚟驗證 build 流程嘅假片。',
    views: 0,
    source: 'smoke',
    updatedAt: Date.now(),
    lines: [
      {
        name: '測試線路 A',
        episodes: [
          { n: 1, label: '第1集', url: 'https://a.example.com/1.m3u8' },
          { n: 2, label: '第2集', url: 'https://a.example.com/2.m3u8' },
          { n: 3, label: '第3集', url: 'https://a.example.com/3.m3u8' },
        ],
      },
      {
        name: '測試線路 B',
        episodes: [{ n: 1, label: '第1集', url: 'https://b.example.com/1.m3u8' }],
      },
    ],
  },
];

const filler = Array.from({ length: 29 }, (_, i) => ({
  slug: `page-test-${i}`,
  kind: 'tv',
  name: `分頁測試 ${i}`,
  year: 2026,
  rating: 6,
  status: '全1集',
  episodes: 1,
  genres: ['剧情'],
  region: '华语',
  poster: 'nKhiK99WZohc3fJsTXJLf4SrSEY.jpg',
  synopsis: '分頁測試用。',
  updatedAt: Date.now() - (i + 1) * 1000,
}));

let failed = 0;
let backup = null;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? '✓' : '✗'} ${name}${extra ? ` — ${extra}` : ''}`);
  if (!cond) failed++;
};

const run = () =>
  new Promise((resolve, reject) => {
    const p = spawn('npm run build', { shell: true, stdio: 'pipe' });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('exit', (code) => (code === 0 ? resolve(out) : reject(new Error(out.slice(-1500)))));
  });

try {
  // 備份真片庫（如果有）：跑完還原，唔好整走 CI 後續 build 嘅糧食
  try {
    backup = await readFile(LIB);
  } catch {}

  // 1 部真片 + 29 部填充 → tv 一定超過 24 張，可以驗分頁
  await writeFile(LIB, JSON.stringify([...lib, ...filler]));

  const out = await run();
  check('build 成功', true, `${(out.match(/(\d+) page\(s\) built/) ?? [])[1] ?? '?'} 頁`);

  const html = await readFile('dist/watch/jiasheng-2026/index.html', 'utf8');

  check('生成 watch 頁', html.includes('假數據測試劇'));
  check('選集有 3 集', (html.match(/href="\/watch\/jiasheng-2026\?ep=\d"/g) ?? []).length >= 3);
  check('線路資料有出', html.includes('測試線路 A') && html.includes('測試線路 B'));
  check('冇示範流提示', !html.includes('示範流'));
  check('有 JSON-LD', html.includes('application/ld+json'));
  check('有 canonical', html.includes('rel="canonical"'));
  check('標題含集數', /<title>[^<]*第1集[^<]*<\/title>/.test(html));

  const idx = await readFile('dist/index.html', 'utf8');
  check('首頁有呢部片', idx.includes('jiasheng-2026'));

  const rank = await readFile('dist/rank/index.html', 'utf8');
  check('榜單有呢部片', rank.includes('jiasheng-2026'));

  const sitemap = await readFile('dist/sitemap-0.xml', 'utf8');
  // 2026-12-16 iKanPP 模式：sitemap 收 /title/ 詳情頁（播放頁 noindex 唔入 sitemap）
  check('sitemap 有 title 頁', sitemap.includes('/title/jiasheng-2026'));

  // 分頁：tv 總數 = 種子 tv + 填充，第一頁 24 張、第二頁係餘數
  const p1 = await readFile('dist/tv/index.html', 'utf8');
  const p2 = await readFile('dist/tv/2/index.html', 'utf8');

  // 卡片 2026-12-18 改咗結構：div.card > a ＋ button（以前 <a class="card">）
  const n1 = (p1.match(/<div class="card"/g) ?? []).length;
  const n2 = (p2.match(/<div class="card"/g) ?? []).length;

  check('/tv 第一頁 24 張', n1 === 24, `實際 ${n1}`);
  check('/tv/2 第二頁有餘數', n2 > 0 && n2 <= 24, `實際 ${n2}`);
  check('第一頁有 next', /rel="next"/.test(p1));
  check('第二頁有 prev', /rel="prev"/.test(p2));
  check('/tv canonical 無頁碼', /rel="canonical" href="[^"]*\/tv\/"/.test(p1));
  check('/tv/2 canonical 帶頁碼', /rel="canonical" href="[^"]*\/tv\/2\/"/.test(p2));
  check('/tv/2 標題帶頁碼', /第2[页頁]/.test(p2));
} catch (e) {
  console.error('✗ 執行失敗：', e.message);
  failed++;
} finally {
  // ⚠️ 還原真片庫（唔好刪走！）：CI e2e 順序係 smoke → build → playwright，
  // 如果呢度 rm 掉 library.json，跟住嗰個 build 就冇片庫 — schedule 空白、watch 全變長尾（2026-12-15 CI 三連紅元兇）
  try {
    if (backup) await writeFile(LIB, backup);
    else await rm(LIB, { force: true }); // 真係冇 backup 先當佢原本唔存在
  } catch {}
}

console.log(failed ? `\n✗ ${failed} 項失敗` : '\n✓ build 全部通過');
process.exit(failed ? 1 : 0);
