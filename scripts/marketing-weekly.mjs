/**
 * 每週 Marketing Pack（marketing-weekly workflow）
 * 由 library 抽：
 *  - 本週新上／有更新嘅片（updatedAt 7 日內）
 *  - TG／社群帖文草稿（連 UTM link，UTM 會入 /track）
 *  - 熱門片內容待辦（缺 genres／rating／簡介／繁體名）
 * 輸出：research/marketing/weekly/{latest.md,latest.json,history.jsonl}
 */
import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { loadLibrary } from './library-load.mjs';
import { loadTitleMeta, applyTitleMeta } from './title-meta.mjs';
import { loadStaticSlugs, pickHotTitles, hotScore } from './hot-pool.mjs';

const OUT_DIR = 'research/marketing/weekly';
const SITE = process.env.SITE_URL || 'https://juhuitv.app';
const DAY = 86400_000;
const now = new Date();
const nowMs = now.getTime();
const stamp = now.toISOString().slice(0, 10);
const ymd = stamp.replace(/-/g, '');
const cutoff = nowMs - 7 * DAY;
const KIND_LABEL = { tv: '劇集', movie: '電影', anime: '動漫', variety: '綜藝', short: '短劇' };

const lib = applyTitleMeta(await loadLibrary(), await loadTitleMeta());
const withLines = lib.filter((t) => t?.slug && t?.name && (t.lines?.length ?? 0) > 0);

const encodeSlug = (slug) => encodeURIComponent(slug);
const linkFor = (t, source = 'telegram', campaign = `weekly_${ymd}`) =>
  `${SITE}/watch/${encodeSlug(t.slug)}?utm_source=${encodeURIComponent(source)}&utm_medium=social&utm_campaign=${campaign}`;

const freshAll = withLines
  .filter((t) => Number(t.updatedAt) >= cutoff)
  .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0) || hotScore(b) - hotScore(a));
const fresh = freshAll.slice(0, 12);

const staticSlugs = await loadStaticSlugs();
const hot = pickHotTitles(withLines, { limit: 24, staticSlugs });
const picks = [];
const seen = new Set();
for (const t of [...fresh.slice(0, 6), ...hot]) {
  if (!t?.slug || seen.has(t.slug)) continue;
  seen.add(t.slug);
  picks.push(t);
  if (picks.length >= 6) break;
}

// 熱門 top 100 內容待辦：缺 genres / rating / 簡介 / 繁體名
const top100 = pickHotTitles(withLines, { limit: 100, staticSlugs });
const missingMeta = (t) => ({
  genres: !(t.genres?.length > 0),
  rating: !(Number(t.rating) > 0),
  synopsis: String(t.synopsis ?? '').replace(/\s+/g, '').length < 20,
  nameTw: !String(t.nameTw ?? '').trim(),
});
const backlog = top100
  .map((t) => ({ t, m: missingMeta(t) }))
  .filter(({ m }) => Object.values(m).some(Boolean))
  .slice(0, 15)
  .map(({ t, m }) => ({
    slug: t.slug,
    name: t.name,
    year: t.year,
    kind: t.kind,
    missing: Object.keys(m).filter((k) => m[k]),
    views: t.views ?? 0,
  }));
const backlogCounts = { genres: 0, rating: 0, synopsis: 0, nameTw: 0 };
for (const t of top100) {
  const m = missingMeta(t);
  for (const k of Object.keys(backlogCounts)) if (m[k]) backlogCounts[k]++;
}

const fmtTitle = (t) => `${t.name}${t.year ? `（${t.year}）` : ''} · ${KIND_LABEL[t.kind] ?? t.kind}${t.status ? ` · ${t.status}` : ''}`;
const linkLine = (t, source = 'telegram') => `- [${fmtTitle(t)}](${linkFor(t, source)})`;

const tgDraft =
  `🎬 本週劇匯新片／更新（${stamp}）\n\n` +
  picks
    .slice(0, 5)
    .map((t, i) => `${i + 1}. ${t.name}${t.status ? `（${t.status}）` : ''}`)
    .join('\n') +
  `\n\n👉 全部線上看：${SITE}/?utm_source=telegram&utm_medium=social&utm_campaign=weekly_${ymd}\n` +
  `#劇匯 #JUHUI #本週新片`;

const socialDraft =
  `本週精選｜${picks.slice(0, 3).map((t) => t.name).join('／')} 已經上線！\n` +
  `完整片庫＋繁英搜尋：${SITE}/?utm_source=social&utm_medium=social&utm_campaign=weekly_${ymd}`;

const md = [
  `# JUHUI 每週 Marketing Pack — ${stamp}`,
  '',
  `> 自動由片庫產生；日期以 UTC 計，UTM 已帶齊（telegram / social），連結會入 \`/track\`。`,
  '',
  `## 今週數據`,
  '',
  `- 片庫：${lib.length.toLocaleString()} 部（有線 ${withLines.length.toLocaleString()}）`,
  `- 7 日內有更新：${freshAll.length} 部`,
  `- 熱門 top 100 內容缺口：缺 genres ${backlogCounts.genres}、缺 rating ${backlogCounts.rating}、缺簡介 ${backlogCounts.synopsis}、缺繁體名 ${backlogCounts.nameTw}`,
  '',
  `## 本週新片／更新（${fresh.length ? `${fresh.length} 部` : '冇 7 日內新資料 → 用熱門精選頂住'}）`,
  '',
  ...(fresh.length ? fresh.map((t) => linkLine(t, 'telegram')) : picks.map((t) => linkLine(t, 'telegram'))),
  '',
  `## TG 帖文草稿（可直接 copy）`,
  '',
  '```text',
  tgDraft,
  '```',
  '',
  `## 社群／短片文案草稿`,
  '',
  '```text',
  socialDraft,
  '```',
  '',
  `## 本週精選連結（TG / Social）`,
  '',
  ...picks.map(
    (t) => `- **${fmtTitle(t)}** — [TG](${linkFor(t, 'telegram')}) · [Social](${linkFor(t, 'social')})`
  ),
  '',
  `## SEO／GEO 內容待辦（熱門 top 100 優先）`,
  '',
  ...(backlog.length
    ? backlog.map((b) => `- ${b.name}（${b.year}，${KIND_LABEL[b.kind] ?? b.kind}）— 補 ${b.missing.join('、')}（views ${b.views}）`)
    : ['- 今日 top 100 metadata 齊全 ✅']),
  '',
  `## 每週節奏建議`,
  '',
  '- 星期一：TG 帖文（帶 `utm_source=telegram`）＋社群／短片文案（`utm_source=social`）。',
  '- 星期二至四：由「內容待辦」揀 2–3 部熱門片補廣東話簡介／FAQ，順手更新對應 topic hub。',
  '- 星期五：睇 GSC／BWT／`/admin-ads` UTM 數據，下週保留有效渠道、砍走冇轉化嘅內容。',
  '',
].join('\n');

const json = {
  generatedAt: now.toISOString(),
  site: SITE,
  campaign: `weekly_${ymd}`,
  counts: {
    library: lib.length,
    withLines: withLines.length,
    fresh7d: freshAll.length,
    backlog: backlogCounts,
  },
  fresh: fresh.map((t) => ({ slug: t.slug, name: t.name, year: t.year, kind: t.kind, status: t.status, updatedAt: t.updatedAt, link: linkFor(t) })),
  picks: picks.map((t) => ({
    slug: t.slug,
    name: t.name,
    year: t.year,
    kind: t.kind,
    status: t.status,
    telegram: linkFor(t, 'telegram'),
    social: linkFor(t, 'social'),
  })),
  drafts: { telegram: tgDraft, social: socialDraft },
  backlog,
};

await mkdir(OUT_DIR, { recursive: true });
await writeFile(`${OUT_DIR}/latest.md`, md);
await writeFile(`${OUT_DIR}/latest.json`, JSON.stringify(json, null, 2));
await appendFile(
  `${OUT_DIR}/history.jsonl`,
  JSON.stringify({
    runAt: json.generatedAt,
    campaign: json.campaign,
    library: lib.length,
    fresh7d: freshAll.length,
    picks: picks.map((t) => t.slug),
    backlog: backlogCounts,
  }) + '\n'
);

console.log(`marketing pack → ${OUT_DIR}/latest.md`);
console.log(`本週新片／更新 ${freshAll.length} 部；picks ${picks.length}；內容待辦 ${backlog.length} 項`);
console.log(tgDraft);
