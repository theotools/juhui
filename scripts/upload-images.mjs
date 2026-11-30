import { readFile, writeFile } from 'node:fs/promises';

/**
 * 把海報上傳去 Cloudflare Images（自動 AVIF/WebP + 多尺寸變體）
 *
 *   CF_IMAGES_ACCOUNT=xxx CF_IMAGES_TOKEN=xxx npm run images
 *
 * 之後 poster 會變成 "cfimg:<id>"，前端 posterUrl 會組 imagedelivery.net URL。
 * 變體要喺 Cloudflare Images 面板預先建好：poster-sm / poster-md / poster-lg
 */
const F = 'src/data/generated/library.json';
const { CF_IMAGES_ACCOUNT, CF_IMAGES_TOKEN } = process.env;

if (!CF_IMAGES_ACCOUNT || !CF_IMAGES_TOKEN) {
  console.log('缺 CF_IMAGES_* 環境變數，跳過 images');
  process.exit(0);
}

const { default: pLimit } = await import('p-limit');
const api = `https://api.cloudflare.com/client/v4/accounts/${CF_IMAGES_ACCOUNT}/images/v1`;

let lib = [];
try {
  lib = JSON.parse(await readFile(F, 'utf8'));
} catch {
  console.log('未有 library.json，跳過');
  process.exit(0);
}

const limit = pLimit(4);
let up = 0;
let skip = 0;
let fail = 0;

async function one(t) {
  const src = String(t.poster ?? '');
  if (!src || src.startsWith('cfimg:')) return void skip++;

  // 只接受完整網址或 /img/ext?u= 代理
  const full = src.startsWith('http')
    ? src
    : src.startsWith('/img/ext')
      ? `https://example.com${src}`
      : '';

  if (!full) return void skip++;

  try {
    const r = await fetch(src.startsWith('http') ? src : full, {
      headers: { Referer: new URL(src.startsWith('http') ? src : full).origin + '/', 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) throw new Error(`src ${r.status}`);

    const buf = await r.arrayBuffer();
    if (buf.byteLength < 1500) throw new Error('too small');

    const fd = new FormData();
    fd.append('file', new Blob([buf]), `${t.slug}.jpg`);
    fd.append('id', t.slug);
    fd.append('requireSignedURLs', 'false');
    fd.append('metadata', JSON.stringify({ kind: t.kind }));

    const res = await fetch(api, {
      method: 'POST',
      headers: { Authorization: `Bearer ${CF_IMAGES_TOKEN}` },
      body: fd,
    });
    const j = await res.json();
    if (!j.success) throw new Error(JSON.stringify(j.errors));

    t.poster = `cfimg:${j.result.id}`;
    up++;
  } catch (e) {
    fail++;
    console.warn(`! ${t.slug}: ${e.message}`);
  }
}

await Promise.all(lib.map((t) => limit(() => one(t))));
await writeFile(F, JSON.stringify(lib, null, 0));
console.log(`images 完成：上傳 ${up} / 跳過 ${skip} / 失敗 ${fail}`);
