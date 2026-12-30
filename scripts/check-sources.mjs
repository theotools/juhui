/**
 * 驗證 macCMS 採集源（只讀，不寫入 library）
 *
 *   npm run check:sources
 *   node scripts/check-sources.mjs --feed https://www.ziyuanzu.com/download/ziyuanzu-cms-interfaces.json
 *   node scripts/check-sources.mjs --group main|adult|all
 *
 * 檢查：ac=list&pg=1 HTTP 200、合法 JSON/XML、有 list/class、回傳速度、總量、sample title/type。
 * 同時檢查每個源嘅 apis backup 域，report 會列出 workingApi／primaryOk／backupOk。
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { sources as mainSources } from './sources.mjs';
import { adultSources } from './sources-adult.mjs';

const args = process.argv.slice(2);
const getArg = (name, def = '') => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] ?? def : def;
};
const feed = getArg('--feed');
const group = getArg('--group', 'main');
const jsonOut = getArg('--json');
const CONC = Math.max(1, Math.min(12, Number(process.env.CONC ?? 8) || 8));

const parseText = (text, xml = false) => {
  if (xml || text.trimStart().startsWith('<')) {
    const videos = [...text.matchAll(/<video>([\s\S]*?)<\/video>/g)];
    const name = videos[0]?.[1]?.match(/<name>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/name>/)?.[1] ?? '';
    const count = /recordcount="(\d+)"/.exec(text)?.[1] ?? String(videos.length);
    return { list: videos.map(() => ({})), total: Number(count) || videos.length, pagecount: undefined, first: name, type: '' };
  }
  try {
    const j = JSON.parse(text);
    if (!j || !Array.isArray(j.list)) return null;
    const v = j.list[0] ?? {};
    return {
      list: j.list,
      total: Number(j.total) || 0,
      pagecount: Number(j.pagecount) || 0,
      limit: j.limit,
      first: String(v.vod_name ?? ''),
      type: String(v.type_name ?? ''),
    };
  } catch {
    return null;
  }
};

async function checkApi(base, item) {
  const t0 = Date.now();
  try {
    const u = new URL(base);
    u.searchParams.set('ac', 'list');
    u.searchParams.set('pg', '1');
    if (item.key) u.searchParams.set('key', item.key);
    const r = await fetch(u.href, {
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json, application/xml, text/xml' },
      signal: AbortSignal.timeout(Number(process.env.TIMEOUT ?? 10000) || 10000),
    });
    const text = await r.text();
    const ms = Date.now() - t0;
    if (!r.ok) return { api: base, ok: false, ms, status: r.status, note: `HTTP ${r.status}` };
    const parsed = parseText(text, item.xml);
    if (!parsed) return { api: base, ok: false, ms, status: r.status, note: 'not json/xml' };
    return { api: base, ok: true, ms, status: r.status, total: parsed.total, pages: parsed.pagecount, first: parsed.first, type: parsed.type };
  } catch (e) {
    return { api: base, ok: false, ms: Date.now() - t0, note: e.message };
  }
}

async function check(item) {
  const bases = [...new Set([item.api, ...(Array.isArray(item.apis) ? item.apis : [])].filter(Boolean))];
  const tries = [];
  let firstOk = null;
  for (const base of bases) {
    const r = await checkApi(base, item);
    tries.push(r);
    if (r.ok && !firstOk) firstOk = r;
  }
  const backupTotal = Math.max(0, bases.length - 1);
  const backupOk = tries.slice(1).filter((t) => t.ok).length;
  if (firstOk) {
    return {
      ...item,
      ...firstOk,
      api: item.api,
      apiUsed: firstOk.api,
      primaryOk: !!tries[0]?.ok,
      backupOk,
      backupTotal,
      tries,
    };
  }
  return {
    ...item,
    ...(tries[0] ?? { ok: false, note: 'no api' }),
    api: item.api,
    apiUsed: '',
    ok: false,
    primaryOk: false,
    backupOk,
    backupTotal,
    tries,
  };
}

let items = [];
if (feed) {
  try {
    const r = await fetch(feed, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15000) });
    const arr = await r.json();
    items = (Array.isArray(arr) ? arr : []).map((x, i) => ({
      id: `feed${i + 1}`,
      name: x.name ?? x.title ?? '',
      api: x.apiUrl ?? x.api ?? x.url ?? '',
      group: 'feed',
    }));
  } catch (e) {
    console.error('feed 讀取失敗：', e.message);
    process.exit(1);
  }
} else {
  if (group === 'main' || group === 'all') items.push(...mainSources.map((s) => ({ ...s, group: 'main' })));
  if (group === 'adult' || group === 'all') items.push(...adultSources.map((s) => ({ ...s, group: 'adult' })));
}
items = items.filter((x) => x.api);

const results = [];
const queue = [...items];
async function worker() {
  while (queue.length) {
    const x = queue.shift();
    results.push(await check(x));
  }
}
await Promise.all(Array.from({ length: Math.min(CONC, items.length || 1) }, worker));

const ok = results.filter((r) => r.ok).sort((a, b) => (b.total ?? 0) - (a.total ?? 0));
const bad = results.filter((r) => !r.ok);
console.log(`\n源檢查：${results.length} 個（OK ${ok.length} / FAIL ${bad.length}）\n`);
for (const r of ok) {
  const backup = r.backupTotal ? ` backup=${r.backupOk}/${r.backupTotal}${r.primaryOk ? '' : ` (primary死→${r.apiUsed})`}` : '';
  console.log(
    `OK  ${String(r.id || '').padEnd(12)} ${String(r.name || '').slice(0, 10).padEnd(10)} ${String(r.ms + 'ms').padStart(7)} total=${String(r.total ?? '?').padStart(7)} pages=${String(r.pages ?? '?').padStart(5)}  ${r.type} / ${r.first}${backup}`
  );
}
if (bad.length) {
  console.log('\nFAIL');
  for (const r of bad) console.log(`ERR ${String(r.id || '').padEnd(12)} ${String(r.name || '').slice(0, 12).padEnd(12)} ${r.note}  ${r.api}`);
}
if (jsonOut) {
  const report = {
    generatedAt: new Date().toISOString(),
    group: feed ? 'feed' : group,
    feed: feed || null,
    total: results.length,
    ok: ok.length,
    fail: bad.length,
    results: [...results].sort((a, b) => Number(b.ok) - Number(a.ok) || Number(b.total ?? 0) - Number(a.total ?? 0)),
  };
  await mkdir(path.dirname(jsonOut), { recursive: true });
  await writeFile(jsonOut, JSON.stringify(report, null, 2));
  console.log(`\nJSON report → ${jsonOut}`);
}
