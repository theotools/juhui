import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// 換自己域名就改呢兩行
const SITE = process.env.PUBLIC_SITE ?? 'https://juhuitv.app';

export default defineConfig({
  site: SITE,
  trailingSlash: 'ignore',
  integrations: [
    sitemap({
      // 排除冇 SEO 價值嘅頁：搜尋/追劇/直播/後台全部（admin-health 等都係 admin 開頭）
      // 分類分頁（/tv/2 起）係薄分頁 — 有外部連結就爬到，唔好浪費 crawl budget
      filter: (p) =>
        !/\/(search|me|live|admin(-\w+)?)(\/|$)/.test(p) &&
        !p.includes('feed.xml') &&
        !/^https?:\/\/[^/]+\/(?:tv|movie|short|anime|variety)\/\d+\/?$/.test(p),
      changefreq: 'daily',
      lastmod: new Date(),
      serialize: (item) => ({
        ...item,
        ...(item.url.includes('/watch/') ? { priority: 0.8 } : {}),
      }),
    }),
  ],
  build: { inlineStylesheets: 'auto' },
});
