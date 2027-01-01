import type { APIRoute } from 'astro';
import { catalog, posterUrl } from '../data/library';

const esc = (s = '') =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const GET: APIRoute = ({ site }) => {
  const base = (site?.origin ?? 'https://juhuitv.app').replace(/\/$/, '');
  const items = [...catalog]
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0) || b.year - a.year)
    .slice(0, 50);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>劇匯 JUHUI · 最新上架</title>
    <link>${base}/</link>
    <description>熱播劇集、電影、短劇與動漫，每日更新</description>
    <language>zh-Hant</language>
    <atom:link href="${base}/feed.xml" rel="self" type="application/rss+xml" />
    <link rel="hub" href="https://pubsubhubbub.appspot.com/" />
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items
  .map(
    (t) => `    <item>
      <title>${esc(t.name)}</title>
      <link>${base}/title/${t.slug}</link>
      <guid isPermaLink="true">${base}/title/${t.slug}</guid>
      <pubDate>${new Date(t.updatedAt ?? Date.now()).toUTCString()}</pubDate>
      <description>${esc(t.synopsis)}</description>
      ${t.poster ? `<enclosure url="${esc(new URL(posterUrl(t.poster, 'w342'), base).href)}" type="${/\.png(\?|$)/i.test(t.poster) ? 'image/png' : /\.webp(\?|$)/i.test(t.poster) ? 'image/webp' : /\.gif(\?|$)/i.test(t.poster) ? 'image/gif' : 'image/jpeg'}" />` : ''}
      ${t.genres.map((g) => `<category>${esc(g)}</category>`).join('')}
    </item>`
  )
  .join('\n')}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      'content-type': 'application/rss+xml; charset=utf-8',
      'cache-control': 'public, max-age=1800',
    },
  });
};
