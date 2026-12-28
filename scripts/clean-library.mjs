/**
 * 片庫資料修正（idempotent，build／sync 前跑）
 *
 * 2026-12-27 archive backfill 時，部分舊片因為來源時間唔可用而 fallback 做「執行當日 now」，
 * 結果舊年份作品全部被當成最新更新，污染追更速報／最新更新排序。
 * 呢度只修正已知 archive fallback 批次嘅 timestamp，還原做 0（= 冇可靠更新時間），
 * 同時清走當時自動寫入嘅「12月27日」假更新日誌。
 *
 * 之後 scripts/sync.mjs 已經唔會再為 archive 新片 fallback 做 now。
 */
import { readFile, writeFile } from 'node:fs/promises';

const LIB = 'src/data/generated/library.json';

/** 2026-12-27（HKT）archive backfill 執行日（UTC 2026-12-26）；當日舊年份 fallback now 全部還原做 0 */
const ARCHIVE_RUN_UTC_DAY = '2026-12-26';

let rows;
try {
  rows = JSON.parse(await readFile(LIB, 'utf8'));
} catch {
  console.log('clean-library: 冇 library.json，skip');
  process.exit(0);
}

let timeFixed = 0;
let logFixed = 0;
for (const t of rows) {
  if (!t?.updatedAt) continue;
  const day = new Date(t.updatedAt).toISOString().slice(0, 10);
  // 當日 archive／新源批次令大量舊年份作品變成「今日更新」；舊年份一律當冇可靠更新時間
  if (day !== ARCHIVE_RUN_UTC_DAY || (t.year ?? 0) > 2019) continue;
  t.updatedAt = 0;
  timeFixed++;
  if (Array.isArray(t.uplog)) {
    const before = t.uplog.length;
    t.uplog = t.uplog.filter((u) => u?.d !== '12月27日');
    logFixed += before - t.uplog.length;
    if (!t.uplog.length) delete t.uplog;
  }
}

if (timeFixed || logFixed) {
  await writeFile(LIB, JSON.stringify(rows));
  console.log(`clean-library: 修正 ${timeFixed} 部 archive fallback updatedAt、清走 ${logFixed} 條假更新日誌`);
} else {
  console.log('clean-library: 冇需要修正');
}
