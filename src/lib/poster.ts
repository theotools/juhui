/**
 * 前端（瀏覽器）用嘅海報網址解析 —— 同 src/data/catalog.ts 嘅 posterUrl 保持一致邏輯。
 *
 * 為咩要分開一份：
 *  - catalog.ts 係 server / build 時用（Node，讀 import.meta.env 冇問題）
 *  - 但 search / me / admin / rank 呢啲頁面嘅圖係「client 動態 render」，
 *    inline script 唔可以 import server 模組，所以要有個 browser 版本。
 *
 * dev（npm run dev）冇 Pages Function，所以全部走直連，唔會一堆 /img/ext 404。
 * build 之後（Cloudflare Pages）就全部走自己嘅代理，順便帶 Referer 繞防盜鏈。
 */
const DEV = import.meta.env.DEV;
const TMDB_DIRECT = 'https://image.tmdb.org/t/p';

export function clientPoster(p: string | undefined | null, size = 'w342'): string {
  const s = String(p ?? '');
  if (!s) return '/favicon.svg';

  const w = Number(size.replace('w', '')) || 342;

  if (s.startsWith('cfimg:')) {
    return `/img?k=posters/${s.slice(6)}&w=${w}`;
  }
  if (s.startsWith('http')) {
    return DEV ? s : `/img/ext?u=${encodeURIComponent(s)}&w=${w}`;
  }
  return DEV ? `${TMDB_DIRECT}/${size}/${s}` : `/img/tmdb/${size}/${s}`;
}
