/**
 * 假 macCMS 接口（帶 CORS），用嚟手動測 /sources 片源工具。
 *   node scripts/_mock-api.mjs 8099
 * 然後喺 /sources 貼 http://127.0.0.1:8099/api.php/provide/vod/
 */
import { createServer } from 'node:http';

const PORT = Number(process.argv[2] ?? 8099);
const PAGE_SIZE = 6;
const PAGES = 3;

const TYPES = ['国产剧', '韩国剧', '动作片', '日本动漫', '综艺', '国产短剧'];

const mk = (i) => ({
  vod_name: `示例片 ${i}`,
  vod_pic: `https://picsum.photos/seed/${i}/342/513`,
  vod_year: String(2026 - (i % 3)),
  vod_score: (6 + (i % 4)).toFixed(1),
  vod_remarks: `更新至${(i % 9) + 1}集`,
  vod_area: ['华语', '韩国', '欧美', '日本'][i % 4],
  type_name: TYPES[i % TYPES.length],
  vod_class: ['悬疑', '犯罪', '爱情', '古装'][i % 4] + ',' + ['剧情', '喜剧'][i % 2],
  vod_content: `<p>呢部係示例片 ${i}，用嚟測試片源工具。</p>`,
  vod_play_from: 'ffm3u8$$$ldm3u8',
  vod_play_url:
    Array.from({ length: (i % 5) + 1 }, (_, n) => `第${n + 1}集$https://cdn${n}.example.com/${i}/${n + 1}.m3u8`).join('#') +
    '$$$' +
    `第1集$https://backup.example.com/${i}/1.m3u8`,
});

createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': 'GET,OPTIONS',
  };

  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
  if (u.pathname !== '/api.php/provide/vod/') return res.writeHead(404, cors).end('not found');

  const pg = Math.max(1, Number(u.searchParams.get('pg') || 1));
  const list = pg > PAGES ? [] : Array.from({ length: PAGE_SIZE }, (_, k) => mk((pg - 1) * PAGE_SIZE + k));

  res.writeHead(200, { ...cors, 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ code: 1, msg: 'ok', page: pg, pagecount: PAGES, limit: PAGE_SIZE, total: PAGE_SIZE * PAGES, list }));
}).listen(PORT, '127.0.0.1', () => {
  console.log(`mock macCMS → http://127.0.0.1:${PORT}/api.php/provide/vod/  (${PAGE_SIZE * PAGES} 部)`);
});
