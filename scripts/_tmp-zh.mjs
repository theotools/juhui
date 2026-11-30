import { readFileSync } from 'node:fs';
import { convert } from '../src/lib/zh.ts';

const src = readFileSync('src/data/catalog.ts', 'utf8');
const names = [...src.matchAll(/\{ slug: '([^']+)', kind: '([^']+)', name: '([^']+)',( nameTw: '([^']+)',)?/g)].map((m) => ({
  slug: m[1],
  name: m[3],
  tw: m[5] || null,
}));

let fail = 0;
console.log('片名轉換：');
for (const n of names) {
  const got = convert(n.name, 'tw');
  const want = n.tw ?? null;
  const ok = want ? got === want : true;
  if (want && !ok) fail++;
  console.log(`  ${want ? (ok ? '✓' : '✗') : '·'} ${n.name} → ${got}${want && !ok ? `（片庫寫 ${want}）` : ''}`);
}

const ui = [
  ['剧集', '劇集'], ['电影', '電影'], ['短剧', '短劇'], ['动漫', '動漫'], ['综艺', '綜藝'],
  ['选集', '選集'], ['播放线路', '播放線路'], ['更新时间', '更新時間'], ['评分', '評分'],
  ['简介', '簡介'], ['相关推荐', '相關推薦'], ['我的追剧', '我的追劇'], ['加入追剧', '加入追劇'],
  ['简体', '簡體'], ['繁體', '繁體'], ['台湾', '臺灣'], ['头发', '頭髮'], ['干杯', '乾杯'],
  ['面条', '麵條'], ['牛肉面', '牛肉麵'], ['全面', '全面'], ['地面', '地面'],
];
console.log('\n介面詞彙：');
for (const [cn, tw] of ui) {
  const got = convert(cn, 'tw');
  const back = convert(got, 'cn');
  const ok = got === tw && back === cn;
  if (!ok) fail++;
  console.log(`  ${ok ? '✓' : '✗'} ${cn} → ${got} → ${back}`);
}

console.log(fail ? `\n✗ ${fail} 項失敗` : '\n✓ 簡繁全部通過');
process.exit(fail ? 1 : 0);
