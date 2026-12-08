import type { APIRoute } from 'astro';
import { catalog } from '../data/library';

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
    <title>剧汇 JUHUI · 最新上架</title>
    <link>${base}/</link>
    <description>热播剧集、电影、短剧与动漫，每日更新</description>
    <language>zh-Hans</language>
    <atom:link href="${base}/feed.xml" rel="self" type="application/rss+xml" />
    <link rel="hub" href="https://pubsubhubbub.appspot.com/" />
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items
  .map(
    (t) => `    <item>
      <title>${esc(t.name)}</title>
      <link>${base}/watch/${t.slug}</link>
      <guid isPermaLink="true">${base}/watch/${t.slug}</guid>
      <pubDate>${new Date(t.updatedAt ?? Date.now()).toUTCString()}</pubDate>
      <description>${esc(t.synopsis)}</description>
      ${t.poster ? `<enclosure url="${esc(t.poster)}" type="image/jpeg" />` : ''}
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
