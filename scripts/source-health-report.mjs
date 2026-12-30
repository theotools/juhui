/**
 * 每週片源健康報告（由 source-health workflow 跑）
 * 輸入：library.json（cache／seed）＋ api-latest.json（check-sources --json）＋ source-status.json（sync quarantine 狀態）
 * 輸出：research/ops/source-health/latest.json + history.jsonl（供人／後續 automation 跟進）
 */
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { sources as mainSources } from './sources.mjs';
import { computeSourceHealth } from './source-health.mjs';
import { loadLibrary } from './library-load.mjs';
import { loadStaticSlugs, pickHotTitles } from './hot-pool.mjs';

const OUT_DIR = 'research/ops/source-health';
const API_REPORT = `${OUT_DIR}/api-latest.json`;
const SYNC_STATUS = 'src/data/generated/source-status.json';
const HOT_LIMIT = Number(process.env.HOT_LIMIT ?? 600) || 600;

const lib = await loadLibrary();
let apiReport = null;
try {
  apiReport = JSON.parse(await readFile(API_REPORT, 'utf8'));
} catch {}
let syncStatus = {};
try {
  syncStatus = JSON.parse(await readFile(SYNC_STATUS, 'utf8')) || {};
} catch {}

const now = Date.now();
const health = computeSourceHealth(lib, { sampledTitles: null, speedTest: false });
const staticSlugs = await loadStaticSlugs();
const hotTitles = pickHotTitles(lib, { limit: HOT_LIMIT, staticSlugs });
let hotLines = 0;
let hotOk = 0;
let hotDead = 0;
let hotUnknown = 0;
let hotAffected = 0;
for (const t of hotTitles) {
  let affected = false;
  for (const l of t.lines ?? []) {
    hotLines++;
    if (l.health === 'ok') hotOk++;
    else if (l.health === 'dead') {
      hotDead++;
      affected = true;
    } else hotUnknown++;
    if ((l.fail ?? 0) > 0) affected = true;
  }
  if (affected) hotAffected++;
}

const apiResults = apiReport?.results ?? [];
const apiFail = apiResults.filter((r) => !r.ok);
const primaryDeadBackupOk = apiResults.filter((r) => r.ok && r.primaryOk === false);
const backupBroken = apiResults.filter((r) => r.ok && r.backupTotal > 0 && r.backupOk === 0);
const noBackupConfigured = apiResults.filter((r) => r.ok && !r.backupTotal).map((r) => r.id);
const quarantined = Object.entries(syncStatus)
  .filter(([, st]) => (st.failCount ?? 0) >= 3 && now < (st.quarantinedUntil ?? 0))
  .map(([id, st]) => ({ id, failCount: st.failCount, lastError: st.lastError, quarantinedUntil: new Date(st.quarantinedUntil).toISOString() }));
const failingSources = Object.entries(syncStatus)
  .filter(([, st]) => (st.failCount ?? 0) > 0)
  .map(([id, st]) => ({ id, failCount: st.failCount, lastFailAt: st.lastFailAt ? new Date(st.lastFailAt).toISOString() : null, lastError: st.lastError, workingApi: st.workingApi || '' }));

const alerts = [];
if (apiFail.length) alerts.push(`API FAIL: ${apiFail.map((r) => r.id || r.name).join(', ')}`);
for (const r of primaryDeadBackupOk) alerts.push(`primary 死、backup 頂住：${r.id} → ${r.apiUsed}`);
for (const r of backupBroken) alerts.push(`backup 全部失效：${r.id}`);
for (const q of quarantined) alerts.push(`quarantine：${q.id}（${q.lastError}）`);
if (hotAffected) alerts.push(`熱門 ${HOT_LIMIT} 有 ${hotAffected} 部含 dead／fail 線路`);
if (!apiReport) alerts.push('未有 api-latest.json（check-sources 未跑？）');

const report = {
  generatedAt: new Date().toISOString(),
  totalTitles: lib.length,
  hot: {
    limit: HOT_LIMIT,
    titles: hotTitles.length,
    titlesAffected: hotAffected,
    lines: hotLines,
    ok: hotOk,
    dead: hotDead,
    unknown: hotUnknown,
    deadRate: hotLines ? +(hotDead / hotLines * 100).toFixed(2) : 0,
    affectedRate: hotTitles.length ? +(hotAffected / hotTitles.length * 100).toFixed(2) : 0,
  },
  api: {
    tested: apiResults.length,
    ok: apiResults.filter((r) => r.ok).length,
    fail: apiFail.length,
    primaryDeadBackupOk: primaryDeadBackupOk.map((r) => ({ id: r.id, name: r.name, apiUsed: r.apiUsed })),
    backupBroken: backupBroken.map((r) => r.id),
    noBackupConfigured,
    failList: apiFail.map((r) => ({ id: r.id, name: r.name, note: r.note, api: r.api })),
    sources: apiResults.map((r) => ({
      id: r.id,
      name: r.name,
      ok: r.ok,
      ms: r.ms ?? null,
      total: r.total ?? null,
      apiUsed: r.apiUsed ?? null,
      primaryOk: r.primaryOk ?? null,
      backupOk: r.backupOk ?? 0,
      backupTotal: r.backupTotal ?? 0,
      note: r.note ?? null,
    })),
  },
  sync: { failingSources, quarantined },
  lines: {
    configuredSources: mainSources.length,
    ranked: health.sources.slice(0, 20),
    problemSources: health.sources.filter((s) => s.dead > 0 || s.fail > 0).slice(0, 30),
  },
  alerts,
};

await mkdir(OUT_DIR, { recursive: true });
await writeFile(`${OUT_DIR}/latest.json`, JSON.stringify(report, null, 2));
await appendFile(
  `${OUT_DIR}/history.jsonl`,
  JSON.stringify({
    runAt: report.generatedAt,
    totalTitles: report.totalTitles,
    apiOk: report.api.ok,
    apiFail: report.api.fail,
    primaryDeadBackupOk: report.api.primaryDeadBackupOk.length,
    hotTitles: report.hot.titles,
    hotAffected: report.hot.titlesAffected,
    hotDeadLines: report.hot.dead,
    hotDeadRate: report.hot.deadRate,
    quarantined: quarantined.length,
    alerts: alerts.length,
  }) + '\n'
);

console.log(`source health report → ${OUT_DIR}/latest.json`);
console.log(`- 片庫 ${lib.length} 部；熱門 ${hotTitles.length} 部，其中 ${hotAffected} 部有 dead/fail 線（dead ${hotDead}/${hotLines}）`);
console.log(`- API：${report.api.ok}/${report.api.tested} OK，primary 死 backup 頂住 ${primaryDeadBackupOk.length} 個，quarantine ${quarantined.length} 個`);
if (alerts.length) console.log('Alerts:\n  - ' + alerts.join('\n  - '));
