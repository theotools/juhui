import { readFile, writeFile } from 'node:fs/promises';

/**
 * 把 library.json 嘅海報搬去 Cloudflare R2（S3 兼容 API）
 *
 *   R2_ACCOUNT_ID=xxx R2_ACCESS_KEY_ID=xxx R2_SECRET_ACCESS_KEY=xxx \
 *   R2_BUCKET=juhui-posters R2_PUBLIC_BASE=https://img.juhuitv.app npm run mirror
 *
 * 之後 poster 會變成 "posters/xxx.jpg"，前端 posterUrl 會走 /img?k=...
 */
const F = 'src/data/generated/library.json';
const {
  R2_ACCOUNT_ID,
  R2_ACCESS_KEY_ID,
  R2_SECRET_ACCESS_KEY,
  R2_BUCKET,
  R2_PUBLIC_BASE,
} = process.env;

if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) {
  console.log('缺 R2_* 環境變數，跳過 mirror');
  process.exit(0);
}

const { S3Client, HeadObjectCommand, PutObjectCommand } = await import('@aws-sdk/client-s3');
const { default: pLimit } = await import('p-limit');

const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
});

let lib = [];
try {
  lib = JSON.parse(await readFile(F, 'utf8'));
} catch {
  console.log('未有 library.json，跳過');
  process.exit(0);
}

const limit = pLimit(8);
let up = 0;
let skip = 0;
let fail = 0;

const keyOf = (src, slug) => {
  const ext = (String(src).match(/\.(jpe?g|png|webp|avif)/i)?.[1] ?? 'jpg').toLowerCase();
  return `posters/${slug}.${ext === 'jpeg' ? 'jpg' : ext}`;
};

async function mirror(t) {
  const src = String(t.poster ?? '');
  if (!src || src.startsWith('posters/') || src.startsWith('cfimg:')) return void skip++;

  const key = keyOf(src, t.slug);

  try {
    await s3.send(new HeadObjectCommand({ Bucket: R2_BUCKET, Key: key }));
    t.poster = key;
    return void skip++;
  } catch {}

  try {
    const r = await fetch(src, {
      headers: { Referer: new URL(src).origin + '/', 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);

    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 1500) throw new Error('too small');
    if (buf.length > 3_000_000) throw new Error('too large');

    await s3.send(
      new PutObjectCommand({
        Bucket: R2_BUCKET,
        Key: key,
        Body: buf,
        ContentType: r.headers.get('content-type') || 'image/jpeg',
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );
    t.poster = key;
    up++;
  } catch (e) {
    fail++;
    console.warn(`! ${t.slug}: ${e.message}`);
  }
}

await Promise.all(lib.map((t) => limit(() => mirror(t))));
await writeFile(F, JSON.stringify(lib, null, 0));

console.log(`mirror 完成：上傳 ${up} / 跳過 ${skip} / 失敗 ${fail}`);
if (R2_PUBLIC_BASE) console.log(`公開網域：${R2_PUBLIC_BASE}`);
