/**
 * iKanPP official top-50 fallback pilot（2026-12-30）
 *
 * 目的：用 JUHUI 現時熱門片（library.json 內 2024+、有線、views 最高 top 50）做 4 週 pilot：
 *   1) iKanPP /api/lines 搵到嘅官方線覆蓋率；
 *   2) /__fortress/play-session → /api/play 解簽名 URL 成功率／延遲；
 *   3) 簽名 CDN URL 2MB Range 實測 TTFB／速度；
 *   4) 估算成本（official 係 client 直連簽名 CDN，pilot 下 proxy／轉碼成本 = US$0）。
 *
 * iKanPP 有 Cloudflare WAF，Node fetch 會 403；呢個 script 用 Playwright Chromium 喺
 * https://www.ikanpp.com/ 同源 fetch（唔使登入、唔使 token），並模擬非 webdriver 環境拎 play session。
 *
 * 用法：
 *   npm run pilot:ikanpp                  # 出 latest.json（唔 append history）
 *   node scripts/ikanpp-pilot.mjs --append  # 追加一行 summary 去 history.jsonl（每週 workflow 用）
 *   PILOT_TOP=10 npm run pilot:ikanpp      # 快速試 10 部
 */
import { mkdir, readFile, writeFile, appendFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';

const TOP_N = Math.max(1, Math.min(100, Number(process.env.PILOT_TOP ?? 50) || 50));
const MIN_YEAR = Number(process.env.PILOT_MIN_YEAR ?? new Date().getFullYear() - 2) || 2024;
const APPEND = process.argv.includes('--append');
const OUT_DIR = 'research/ikanpp-pilot';
const LIB = 'src/data/generated/library.json';
const SEED = 'src/data/generated/library-seed.json.gz';
const SITE = 'https://www.ikanpp.com/';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const MEDIA_RANGE = 'bytes=0-2097151'; // 2 MiB sample
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (arr) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};
const avg = (arr) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null);

async function loadTopTitles() {
  let lib;
  try {
    lib = JSON.parse(await readFile(LIB, 'utf8'));
  } catch {
    // CI checkout 冇 ignored 嘅 library.json → 用 repo 內 gzip 種子 fallback
    lib = JSON.parse(gunzipSync(await readFile(SEED)).toString('utf8'));
  }
  return lib
    .filter((t) => t?.name && t?.lines?.length && Number(t.year) >= MIN_YEAR)
    .sort((a, b) => (b.views ?? 0) - (a.views ?? 0) || (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, TOP_N)
    .map((t) => ({
      slug: t.slug,
      name: String(t.name).replace(/\s+/g, ' ').trim(),
      year: Number(t.year) || 0,
      kind: t.kind,
      rating: Number(t.rating) || 0,
      views: Number(t.views) || 0,
      lines: t.lines?.length ?? 0,
    }));
}

async function measureMedia(mediaUrl, kind, ua = UA) {
  const t0 = Date.now();
  let target = mediaUrl;
  let playlistMs = null;
  try {
    if (String(kind ?? '').includes('m3u8') || /\.m3u8(\?|$)/i.test(mediaUrl)) {
      const pr = await fetch(mediaUrl, {
        headers: { 'User-Agent': ua, Accept: '*/*' },
        signal: AbortSignal.timeout(15000),
      });
      playlistMs = Date.now() - t0;
      if (!pr.ok) return { ok: false, error: `playlist HTTP ${pr.status}`, playlistMs };
      const text = await pr.text();
      if (!text.includes('#EXTM3U')) return { ok: false, error: 'not m3u8', playlistMs };
      let cur = mediaUrl;
      let mediaText = text;
      for (let d = 0; d < 2; d++) {
        const ln = mediaText
          .split(/\r?\n/)
          .map((s) => s.trim())
          .find((l) => l && !l.startsWith('#'));
        if (!ln) return { ok: false, error: 'empty playlist', playlistMs };
        const next = new URL(ln, cur).href;
        if (/\.m3u8(\?|$)/i.test(next)) {
          const mr = await fetch(next, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(15000) });
          if (!mr.ok) return { ok: false, error: `media playlist HTTP ${mr.status}`, playlistMs };
          cur = next;
          mediaText = await mr.text();
          continue;
        }
        target = next;
        break;
      }
    }
    const t1 = Date.now();
    const r = await fetch(target, {
      headers: { 'User-Agent': ua, Accept: '*/*', Range: MEDIA_RANGE },
      signal: AbortSignal.timeout(15000),
    });
    const ttfbMs = Date.now() - t1;
    const buf = await r.arrayBuffer();
    const totalMs = Date.now() - t1;
    let host = '';
    try {
      host = new URL(target).hostname;
    } catch {}
    return {
      ok: (r.status === 200 || r.status === 206) && buf.byteLength > 0,
      status: r.status,
      host,
      bytes: buf.byteLength,
      playlistMs,
      ttfbMs,
      totalMs,
      kbps: buf.byteLength ? Math.round(buf.byteLength / Math.max(1, totalMs)) : 0,
      acao: r.headers.get('access-control-allow-origin') || '',
      error: r.ok ? null : `HTTP ${r.status}`,
    };
  } catch (e) {
    return { ok: false, error: e.message, playlistMs };
  }
}

async function main() {
  const titles = await loadTopTitles();
  if (!titles.length) throw new Error(`library.json 冇 ${MIN_YEAR}+ 片，pilot 中止`);

  // iKanPP fortress 會拒 HeadlessChrome / datacenter scanner；本地預設開有頭 Chromium（Windows 直開／Linux 用 xvfb-run）
  const browser = await chromium.launch({
    headless: process.env.PILOT_HEADLESS === '1',
    args: ['--disable-blink-features=AutomationControlled'],
  });
  // ⚠️ 唔好硬套 Windows UA：Linux CI 上 navigator.platform 同 UA 唔夾會被 iKanPP fortress 當 scanner
  const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: 1366, height: 768 } });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  let apiCalls = 0;

  await page.goto(SITE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const mediaUA = (await page.evaluate(() => navigator.userAgent).catch(() => UA)) || UA;
  // 等 Cloudflare 挑戰（如有）完成，避免喺 challenge 頁面 fetch API 得 403／空 lines
  for (let i = 0; i < 20; i++) {
    const okPage = await page
      .evaluate(() => /iKanPP|爱看片片/i.test(document.title) && !!document.querySelector('a[href*="/title/"]'))
      .catch(() => false);
    if (okPage) break;
    await page.waitForTimeout(500);
  }
  const pageTitle = await page.title().catch(() => '');
  console.log(`iKanPP page: ${pageTitle || '(no title)'} · UA=${mediaUA}`);

  const acquireSession = async () => {
    let last = { ok: false, status: 0, expiresIn: null, bodyPreview: '' };
    for (let attempt = 0; attempt < 3; attempt++) {
      apiCalls++;
      last = await page.evaluate(async () => {
        const r = await fetch('/__fortress/play-session', {
          method: 'POST',
          credentials: 'same-origin',
          referrerPolicy: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ wd: false, ts: Date.now() }),
        });
        const text = await r.text().catch(() => '');
        let j = null;
        try {
          j = JSON.parse(text);
        } catch {}
        return { ok: r.ok, status: r.status, expiresIn: j?.expiresIn ?? null, bodyPreview: text.slice(0, 120) };
      });
      if (last.ok) break;
      await page.waitForTimeout(1200);
    }
    return last;
  };

  const sess = await acquireSession();
  console.log(
    `iKanPP play session: ${sess.ok ? 'OK' : 'FAIL'} (HTTP ${sess.status}, expiresIn=${sess.expiresIn ?? '?'}s)${sess.ok ? '' : ` body=${sess.bodyPreview}`}`
  );

  const results = [];
  for (let n = 0; n < titles.length; n++) {
    const t = titles[n];
    const row = { ...t, matched: false, lines: 0, officialLines: 0, attempts: [] };
    try {
      apiCalls++;
      let res = null;
      for (let lineTry = 0; lineTry < 3; lineTry++) {
        res = await page.evaluate(
          async ({ name, year, kind }) => {
            const get = async (q) => {
              const r = await fetch('/api/lines?' + q.toString(), { referrerPolicy: 'same-origin' });
              const text = await r.text().catch(() => '');
              let j = null;
              try {
                j = JSON.parse(text);
              } catch {}
              return { status: r.status, ok: r.ok, json: j, textPreview: text.slice(0, 120) };
            };
            let r = await get(new URLSearchParams({ name, year: String(year || ''), kind: String(kind || '') }));
            if (!r.ok) r = await get(new URLSearchParams({ name, year: String(year || '') }));
            if (!r.ok) return { ok: false, status: r.status, lines: [], textPreview: r.textPreview };
            const j = r.json ?? {};
            const lines = Array.isArray(j.lines) ? j.lines : [];
            return {
              ok: true,
              pending: !!j.pending,
              lines: lines.map((l) => ({
                sourceId: String(l.sourceId ?? ''),
                sourceName: String(l.sourceName ?? ''),
                preferred: !!l.preferred,
                adIntro: !!l.adIntro,
                firstUrl: l.episodes?.[0]?.url ?? '',
                episodes: Array.isArray(l.episodes) ? l.episodes.length : 0,
              })),
              textPreview: lines.length ? '' : r.textPreview,
            };
          },
          { name: t.name, year: t.year, kind: t.kind }
        );
        if (!res.ok || res.lines.length) break;
        await sleep(450);
      }

      if (res.ok) {
        row.matched = res.lines.length > 0;
        row.pending = !!res.pending;
        if (!row.matched) row.linesPreview = res.textPreview;
        row.lines = res.lines.length;
        const official = res.lines.filter((l) => l.sourceId.startsWith('official:') && l.firstUrl);
        row.officialLines = official.length;
        row.officialSourceIds = official.map((l) => l.sourceId);

        // Pilot 量度：每套片最多量 2 條 official 線（兩條都係代表；其餘計覆蓋率）
        for (const line of official.slice(0, 2)) {
          const att = {
            sourceId: line.sourceId,
            sourceName: line.sourceName,
            playUrl: line.firstUrl,
          };
          attempts: for (let retry = 0; retry < 2; retry++) {
            apiCalls++;
            const tPlay = Date.now();
            const play = await page.evaluate(async (u) => {
              const r = await fetch(u, { referrerPolicy: 'same-origin' });
              const j = await r.json().catch(() => ({}));
              return { status: r.status, json: j };
            }, line.firstUrl);
            att.playResolveMs = Date.now() - tPlay;
            att.playStatus = play.status;
            if (play.status === 403 && play.json?.error === 'play_session_required' && retry === 0) {
              const again = await acquireSession();
              att.sessionRetry = again.ok;
              continue attempts;
            }
            att.playOk = play.status === 200 && !!play.json?.url;
            att.playKind = play.json?.kind ?? null;
            att.playLine = play.json?.line ?? null;
            att.expiresInSec = Number(play.json?.expires ?? 0)
              ? Math.max(0, Number(play.json.expires) - Math.floor(Date.now() / 1000))
              : null;
            if (!att.playOk) {
              att.playError = play.json?.error ?? `HTTP ${play.status}`;
              break;
            }
            const media = await measureMedia(play.json.url, play.json.kind, mediaUA);
            att.media = media;
            att.mediaOk = media.ok;
            break;
          }
          row.attempts.push(att);
        }
      } else {
        row.linesError = `HTTP ${res.status}`;
      }
    } catch (e) {
      row.error = e.message;
    }
    results.push(row);
    if ((n + 1) % 10 === 0 || n === titles.length - 1) {
      console.log(`pilot ${n + 1}/${titles.length} · matched=${results.filter((x) => x.matched).length} · officialCovered=${results.filter((x) => x.officialLines > 0).length}`);
    }
    await sleep(180); // 客氣啲，唔好狂打對手 API
  }

  await browser.close();

  const covered = results.filter((r) => r.officialLines > 0);
  const attempts = results.flatMap((r) => r.attempts);
  const playOk = attempts.filter((a) => a.playOk);
  const mediaOk = attempts.filter((a) => a.media?.ok);
  const mediaSpeeds = mediaOk.map((a) => a.media.kbps).filter((x) => x > 0);
  const mediaTtfbs = mediaOk.map((a) => a.media.ttfbMs).filter((x) => x != null);
  const playMs = playOk.map((a) => a.playResolveMs).filter((x) => x != null);
  const totalMediaBytes = mediaOk.reduce((n, a) => n + (a.media.bytes ?? 0), 0);

  const summary = {
    generatedAt: new Date().toISOString(),
    source: SITE,
    selection: { top: TOP_N, minYear: MIN_YEAR, criteria: 'library.json titles with lines, year >= minYear, views desc' },
    titles: results.length,
    matched: results.filter((r) => r.matched).length,
    matchRate: results.length ? +(results.filter((r) => r.matched).length / results.length * 100).toFixed(1) : 0,
    officialCovered: covered.length,
    officialCoverageRate: results.length ? +(covered.length / results.length * 100).toFixed(1) : 0,
    officialLinesTotal: results.reduce((n, r) => n + r.officialLines, 0),
    officialLinesAvgOnCovered: covered.length ? +(results.reduce((n, r) => n + r.officialLines, 0) / covered.length).toFixed(2) : 0,
    officialAttempts: attempts.length,
    playResolveSuccess: playOk.length,
    playResolveRate: attempts.length ? +(playOk.length / attempts.length * 100).toFixed(1) : 0,
    mediaSuccess: mediaOk.length,
    mediaSuccessRate: attempts.length ? +(mediaOk.length / attempts.length * 100).toFixed(1) : 0,
    playResolveMsAvg: avg(playMs),
    playResolveMsP50: median(playMs),
    mediaTtfbMsAvg: avg(mediaTtfbs),
    mediaTtfbMsP50: median(mediaTtfbs),
    mediaKbpsAvg: avg(mediaSpeeds),
    mediaKbpsP50: median(mediaSpeeds),
    mediaBytesSampled: totalMediaBytes,
    apiCalls,
    estimatedCostUsd: 0,
    costNote: 'Pilot 只用 client 直連官方簽名 CDN；未計 proxy／轉碼／fallback 開發成本，估算邊緣成本 US$0。',
    sessionOk: sess.ok,
    sessionHttp: sess.status,
    pageTitle,
  };

  const report = { summary, results };

  // GitHub Actions runner（datacenter IP）會被 iKanPP fortress 當 scanner，matched = 0 係預期環境限制，
  // 唔應該當 workflow failure 寄紅信，亦唔好覆寫／append 走本地正式量度數據。
  if (process.env.CI && summary.matched === 0) {
    console.log('CI runner IP 被 iKanPP 當 scanner（matched=0）— 手動備用完成，正式量度由本地住宅 IP automation 負責，graceful exit 0。');
    return;
  }

  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(`${OUT_DIR}/latest.json`, JSON.stringify(report, null, 2));
  if (APPEND) {
    await appendFile(
      `${OUT_DIR}/history.jsonl`,
      JSON.stringify({
        runAt: summary.generatedAt,
        titles: summary.titles,
        matchRate: summary.matchRate,
        officialCovered: summary.officialCovered,
        officialCoverageRate: summary.officialCoverageRate,
        officialAttempts: summary.officialAttempts,
        playResolveRate: summary.playResolveRate,
        mediaSuccessRate: summary.mediaSuccessRate,
        mediaTtfbMsP50: summary.mediaTtfbMsP50,
        mediaKbpsP50: summary.mediaKbpsP50,
        estimatedCostUsd: summary.estimatedCostUsd,
      }) + '\n'
    );
  }

  console.log('\n── iKanPP official top fallback pilot summary ──');
  console.log(JSON.stringify(summary, null, 2));
  console.log(`\n報告：${OUT_DIR}/latest.json${APPEND ? '（已追加 history.jsonl）' : ''}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
