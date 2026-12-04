/**
 * 由 favicon.svg 產生 PWA icons（192 / 512 / maskable-512）
 * 用法：node scripts/gen-icons.mjs   （需要 npm 有 sharp；冇就 fallback 用 resvg？—— 直接用 sharp，已喺 deps）
 */
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const svg = readFileSync('public/favicon.svg', 'utf8');

// maskable 版：內容縮入 safe zone（80%），背景填滿
const maskable = svg
  .replace('viewBox="0 0 64 64"', 'viewBox="-8 -8 80 80"')
  .replace('<rect width="64" height="64" rx="16" fill="#0E0E11"/>', '<rect x="-8" y="-8" width="80" height="80" fill="#0E0E11"/>');

await sharp(Buffer.from(svg)).resize(192, 192).png().toFile('public/icon-192.png');
await sharp(Buffer.from(svg)).resize(512, 512).png().toFile('public/icon-512.png');
await sharp(Buffer.from(maskable)).resize(512, 512).png().toFile('public/icon-maskable-512.png');

// Apple touch icon（180，iOS 加主畫面用）
await sharp(Buffer.from(svg)).resize(180, 180).png().toFile('public/apple-touch-icon.png');

console.log('✓ icons: 192 / 512 / maskable-512 / apple-touch-icon (180)');
