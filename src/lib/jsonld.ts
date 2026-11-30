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
  url: `${site}/watch/${t.slug}`,
  image: t.poster?.startsWith('http') ? t.poster : undefined,
  datePublished: t.year ? `${t.year}-01-01` : undefined,
  genre: t.genres,
  inLanguage: 'zh-Hans',
  description: t.synopsis,
  ...(t.rating
    ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: t.rating, bestRating: 10, ratingCount: 1 } }
    : {}),
});

export const itemList = (site: string, list: { slug: string; name: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  itemListElement: list.map((t, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    url: `${site}/watch/${t.slug}`,
    name: t.name,
  })),
});
