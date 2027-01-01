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
  '@id': `${site}/#website`,
  name: '劇匯 JUHUI',
  alternateName: ['JUHUI', '劇匯', '剧汇'],
  url: `${site}/`,
  inLanguage: ['zh-Hans', 'zh-Hant'],
  publisher: { '@id': `${site}/#organization` },
  potentialAction: {
    '@type': 'SearchAction',
    target: { '@type': 'EntryPoint', urlTemplate: `${site}/search?q={q}` },
    'query-input': 'required name=q',
  },
});

/** 品牌實體：畀 Google／AI 知道「劇匯 JUHUI」係邊個實體，同 WebSite／VideoObject 互相引用 */
export const organization = (site: string) => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${site}/#organization`,
  name: '劇匯 JUHUI',
  alternateName: ['劇匯', 'JUHUI', '剧汇 JUHUI', 'juhuitv.app'],
  url: `${site}/`,
  logo: {
    '@type': 'ImageObject',
    url: `${site}/icon-512.png`,
    width: 512,
    height: 512,
  },
  description: '港式繁體影視索引站：免費、免登入、零彈窗，整理劇集、電影、短劇、動漫同綜藝嘅第三方播放連結。',
  slogan: '免費、免登入、零彈窗嘅港式繁體影視索引站',
  email: 'hello@juhuitv.app',
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer support',
    email: 'hello@juhuitv.app',
    availableLanguage: ['zh-Hant', 'zh-Hans'],
  },
  sameAs: ['https://t.me/juhuitvapp'],
  knowsAbout: ['劇集', '電影', '短劇', '動漫', '綜藝', '線上看', '影視索引'],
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
  // 片源只有年份，冇真實首播日；唔再扮 datePublished（之前 year-01-01 係假日期）
  ...(t.genres?.length ? { genre: t.genres } : {}),
  inLanguage: 'zh-Hant',
  description: t.synopsis,
  publisher: { '@id': `${site}/#organization` },
});

/**
 * VideoObject — GSC「影片索引」核心 schema。
 * 冇呢個 GSC video report 就靠 og:image 之類硬估，抓唔到縮圖就出「無法取得縮圖／縮圖是透明的」通知。
 * thumbnailUrl 一定要係我哋自己 proxy 嘅 JPEG（唔好採集源直鏈）。
 */
export const videoLd = (site: string, t: TitleLike, pagePath?: string) => {
  const updatedAt = (t as { updatedAt?: number }).updatedAt;
  return {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: t.name,
    alternateName: t.nameTw || undefined,
    description: t.synopsis || `${t.name} 高清線上睇`,
    thumbnailUrl: [`${site}/img/ext?u=${encodeURIComponent(t.poster)}`],
    // 冇真實更新時間就唔好扮 year-01-01；有 updatedAt 先用真日期
    ...(updatedAt ? { uploadDate: new Date(updatedAt).toISOString() } : {}),
    embedUrl: `${site}/watch/${t.slug}`,
    url: pagePath ? `${site}${pagePath}` : `${site}/watch/${t.slug}`,
    inLanguage: 'zh-Hant',
    publisher: { '@id': `${site}/#organization` },
  };
};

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

export const faqPage = (site: string, items: { q: string; a: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  url: `${site}/faq/`,
  mainEntity: items.map((x) => ({
    '@type': 'Question',
    name: x.q,
    acceptedAnswer: { '@type': 'Answer', text: x.a },
  })),
});

/** 片名頁 FAQPage（URL 用該片 title 頁） */
export const titleFaqLd = (url: string, items: { q: string; a: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  url,
  mainEntity: items.map((x) => ({
    '@type': 'Question',
    name: x.q,
    acceptedAnswer: { '@type': 'Answer', text: x.a },
  })),
});
