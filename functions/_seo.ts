/**
 * 動態 /title、/watch 頁 shell 的 SEO head 重寫
 *
 * 之前只 replace title/description/canonical，shell（第一套 static 片）嘅
 * JSON-LD、og:title、og:description、og:url、og:image 全部殘留，造成：
 *   - 長尾頁 head 有一套錯片名嘅 Movie/TVSeries + Breadcrumb schema
 *   - og:url／og:image 指住另一套片
 * 呢度一次過清走舊 schema／舊 image，再按實際套片補返正確 meta。
 */

type SeoOpts = {
  title: string;
  desc: string;
  canonical: string;
  image?: string;
  noindex?: boolean;
};

export const escAttr = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** 保留 WebSite／Organization schema；刪走 shell 第一套片嘅 title / breadcrumb / video schema */
export function stripStaleSchema(html: string): string {
  const keep = new Set(['WebSite', 'Organization']);
  return html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>\s*/g, (m, body) => {
    try {
      const j = JSON.parse(body) as { '@type'?: string };
      if (j['@type'] && keep.has(j['@type'])) return m;
    } catch {}
    return '';
  });
}

export function rewriteSeoHead(html: string, opts: SeoOpts): string {
  let out = stripStaleSchema(html);
  const title = escAttr(opts.title);
  const desc = escAttr(opts.desc);
  const canonical = escAttr(opts.canonical);

  out = out.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${title}</title>`);
  out = out.replace(/<meta name="description" content="[^"]*"\s*\/?>/, () => `<meta name="description" content="${desc}">`);
  out = out.replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, () => `<link rel="canonical" href="${canonical}">`);

  out = out.replace(/<meta property="og:title" content="[^"]*"\s*\/?>/, () => `<meta property="og:title" content="${title}">`);
  out = out.replace(/<meta property="og:description" content="[^"]*"\s*\/?>/, () => `<meta property="og:description" content="${desc}">`);
  out = out.replace(/<meta property="og:url" content="[^"]*"\s*\/?>/, () => `<meta property="og:url" content="${canonical}">`);

  // 清走 shell 舊片張圖，再補新圖
  out = out.replace(/<meta property="og:image" content="[^"]*"\s*\/?>\s*/g, '');
  out = out.replace(/<meta name="twitter:image" content="[^"]*"\s*\/?>\s*/g, '');
  if (opts.image) {
    const img = escAttr(opts.image);
    out = out.replace(
      /(<meta name="twitter:card" content="summary_large_image"\s*\/?>)/,
      (_m, tag: string) => `${tag}\n<meta property="og:image" content="${img}">\n<meta name="twitter:image" content="${img}">`
    );
  }

  if (opts.noindex) {
    // 播放頁 noindex 但仍要 follow：等 Google 跟到 canonical /title/ 同內鏈
    const robots = '<meta name="robots" content="noindex,follow">';
    if (/<meta name="robots" content="[^"]*"\s*\/?>/.test(out)) {
      out = out.replace(/<meta name="robots" content="[^"]*"\s*\/?>/, () => robots);
    } else {
      out = out.replace(/<meta name="viewport" content="[^"]*"\s*\/?>/, (m) => `${m}\n${robots}`);
    }
  }
  return out;
}
