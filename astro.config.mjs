import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// 換自己域名就改呢兩行
const SITE = process.env.PUBLIC_SITE ?? 'https://juhui.tv';

export default defineConfig({
  site: SITE,
  trailingSlash: 'ignore',
  integrations: [
    sitemap({
      filter: (p) => !/\/(search|me|admin)(\/|$)/.test(p),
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
