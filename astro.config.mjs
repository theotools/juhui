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
      // 2026-12-16 iKanPP 模式：/watch/ 播放頁 noindex（收錄主力係 /title/ 詳情頁）— sitemap 收 title、唔收 watch
      filter: (p) =>
        !/\/(search|me|live|spin|admin(-\w+)?)(\/|$)/.test(p) &&
        !p.includes('feed.xml') &&
        !/^https?:\/\/[^/]+\/(?:tv|movie|short|anime|variety)\/\d+\/?$/.test(p) &&
        !/\/watch\//.test(p),
      changefreq: 'daily',
      lastmod: new Date(),
      serialize: (item) => {
        // title 詳情頁 canonical 係無 slash 版 — sitemap loc 要一致，
        // 唔係 GSC 會報「Google 揀嘅標準網頁同用戶嘅選擇唔同」（重複網頁）
        const url = item.url.includes('/title/') ? item.url.replace(/\/$/, '') : item.url;
        return {
          ...item,
          url,
          ...(item.url.includes('/title/') ? { priority: 0.8 } : {}),
        };
      },
    }),
  ],
  build: { inlineStylesheets: 'auto' },
});
