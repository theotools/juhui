/**
 * Seed-Catalog Merge Utility
 * =========================
 * Read the static hand-written seed entries from src/data/catalog.ts
 * and find best-matching macCMS scraped entries in src/data/generated/library.json
 * by fuzzy normalized title comparison (incl. 繁/簡, season suffixes, punctuation).
 *
 * Output: a JSON patch file that maps each seed slug to a list of real macCMS
 * lines. You can then:
 *   1) paste the matching lines into catalog.ts seed entries directly (Option A), OR
 *   2) add them to a "seed-links.json" that library.ts will overlay (Option B)
 *
 * Recommended: Option B — cleanest and auto-refreshes with every sync.
 *
 * Usage:
 *   node scripts/seed-merge.mjs                # preview mode (console)
 *   node scripts/seed-merge.mjs --write        # writes src/data/generated/seed-links.json
 *   node scripts/seed-merge.mjs --write --strict  # require exact match after normalization
 */
import { readFile, writeFile } from 'node:fs/promises';

const OUT_LIB = 'src/data/generated/library.json';
const OUT_SEED = 'src/data/catalog.ts';
const OUT_PATCH = 'src/data/generated/seed-links.json';
const WRITE = process.argv.includes('--write');
const STRICT = process.argv.includes('--strict');

const normTitle = (s) =>
  String(s ?? '')
    .replace(/第[一二三四五六七八九十\d]+[季集]/g, '')
    .replace(/Season\s*\d+/gi, '')
    .replace(/[\s·・:：,，.。·\-—_()（）\[\]【】]/g, '')
    .toLowerCase();

function parseCatalog(src) {
  // 簡易 parse：捉 { slug: '...', ... } 區塊
  const blocks = src.split(/\{[ \t]*slug:/).slice(1);
  const out = [];
  for (const b of blocks) {
    const name = (b.match(/name:\s*'([^']+)'/) || [])[1];
    const nameTw = (b.match(/nameTw:\s*'([^']+)'/) || [])[1];
    const year = Number((b.match(/year:\s*(\d{4})/) || [])[1]) || 0;
    if (!name) continue;
    out.push({ slug: name, name, nameTw: nameTw ?? '', year });
  }
  return out;
}

const catalogSrc = await readFile(OUT_SEED, 'utf8');
const seeds = parseCatalog(catalogSrc);
const lib = JSON.parse(await readFile(OUT_LIB, 'utf8'));

// Build an index by normalized name + nameTw
const idx = new Map();
for (const t of lib) {
  for (const v of [t.name, t.nameTw]) {
    const k = normTitle(v);
    if (!k) continue;
    if (!idx.has(k)) idx.set(k, []);
    idx.get(k).push(t);
  }
}

const matched = [];
const unmatched = [];

for (const s of seeds) {
  const keys = [normTitle(s.name)];
  if (s.nameTw) keys.push(normTitle(s.nameTw));

  let hit = null;
  let matchedKey = '';
  for (const k of keys) {
    if (idx.has(k)) {
      hit = idx.get(k)[0];
      matchedKey = k;
      break;
    }
  }
  // fallback: prefix/contains matching if STRICT not required
  if (!hit && !STRICT) {
    for (const [k, arr] of idx) {
      if (k.startsWith(normTitle(s.name).slice(0, 8))) {
        hit = arr[0];
        matchedKey = k;
        break;
      }
    }
  }

  if (hit?.lines?.length) {
    matched.push({
      seedSlug: s.name,           // catalog.ts 條目的 name 就是 seed slug 識別
      matchedVia: hit.name,       // 採集庫真正嘅條目名
      lines: hit.lines.map((l) => ({
        name: l.name,
        weight: l.weight,
        health: l.health,
        episodes: l.episodes,
      })),
    });
  } else {
    unmatched.push({ name: s.name, reason: hit ? 'hit-but-no-lines' : 'not-found' });
  }
}

console.log(`====== 命中（${matched.length} / ${seeds.length}）======`);
for (const f of matched) {
  console.log(`✓ ${f.seedSlug}  ←  採集名：${f.matchedVia}`);
  for (const l of f.lines.slice(0, 3)) {
    console.log(`    [${l.name}] ${l.episodes.length} 集`);
  }
  if (f.lines.length > 3) console.log(`    …以及 ${f.lines.length - 3} 條其他線路`);
}

console.log(`\n====== 未命中（${unmatched.length}）======`);
for (const u of unmatched) console.log(`- ${u.name}  (${u.reason})`);

if (WRITE) {
  await writeFile(OUT_PATCH, JSON.stringify(matched, null, 2));
  console.log(`\n✓ 已寫入 ${OUT_PATCH} — 請在 library.ts 加入 seed-links.json 加載邏輯`);
} else {
  console.log('\n（dry-run 模式，如要寫入請加 --write）');
}
