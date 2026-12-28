export const ld = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');

export interface TitleLike {
  slug: string;
  kind: string;
  name: string;
  nameTw?: string;
  year: number;
  rating?: number;
  genres: string[];
  poster: string;
  synopsis: string;
}

export const website = (site: string) => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: '剧汇',
  alternateName: ['JUHUI', '剧汇线上看'],
  url: site,
  inLanguage: ['zh-Hans', 'zh-Hant'],
  potentialAction: {
    '@type': 'SearchAction',
    target: { '@type': 'EntryPoint', urlTemplate: `${site}/search?q={q}` },
    'query-input': 'required name=q',
  },
});

export const breadcrumb = (site: string, trail: [string, string][]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: trail.map(([name, path], i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name,
    item: `${site}${path}`,
  })),
});

export const titleLd = (site: string, t: TitleLike) => ({
  '@context': 'https://schema.org',
  '@type': t.kind === 'movie' ? 'Movie' : 'TVSeries',
  name: t.name,
  alternateName: t.nameTw || undefined,
  // 收錄主力係 title 型詳情頁（播放頁 noindex）— Movie/TVSeries schema url 一致指詳情頁
  url: `${site}/title/${t.slug}`,
  // 縮圖用返我哋自己 /img 代理（唔用採集源直鏈 — 有防盜鏈嘅源 Google 抓唔到，GSC 會話「無法取得縮圖」）
  image: `${site}/img/ext?u=${encodeURIComponent(t.poster)}`,
  datePublished: t.year ? `${t.year}-01-01` : undefined,
  genre: t.genres,
  inLanguage: 'zh-Hant',
  description: t.synopsis,
  ...(t.rating
    ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: t.rating, bestRating: 10, ratingCount: 1 } }
    : {}),
});

/**
 * VideoObject — GSC「影片索引」核心 schema。
 * 冇呢個 GSC video report 就靠 og:image 之類硬估，抓唔到縮圖就出「無法取得縮圖／縮圖是透明的」通知。
 * thumbnailUrl 一定要係我哋自己 proxy 嘅 JPEG（唔好採集源直鏈）。
 */
export const videoLd = (site: string, t: TitleLike, pagePath?: string) => ({
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  name: t.name,
  alternateName: t.nameTw || undefined,
  description: t.synopsis || `${t.name} 高清線上睇`,
  thumbnailUrl: [`${site}/img/ext?u=${encodeURIComponent(t.poster)}`],
  uploadDate: new Date((t as { updatedAt?: number }).updatedAt ?? Date.parse(`${t.year || '2026'}-01-01`)).toISOString(),
  embedUrl: `${site}/watch/${t.slug}`,
  url: pagePath ? `${site}${pagePath}` : `${site}/watch/${t.slug}`,
  inLanguage: 'zh-Hant',
});

export const itemList = (site: string, list: { slug: string; name: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  itemListElement: list.map((t, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    url: `${site}/title/${t.slug}`,
    name: t.name,
  })),
});
