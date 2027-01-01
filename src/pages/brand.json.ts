import type { APIRoute } from 'astro';
import { organization } from '../lib/jsonld';

const SITE = process.env.PUBLIC_SITE ?? 'https://juhuitv.app';

export const GET: APIRoute = () => {
  const body = {
    ...organization(SITE),
    '@context': 'https://schema.org',
    '@type': 'Organization',
    url: `${SITE}/`,
    brand: {
      name: '劇匯 JUHUI',
      alternateName: ['劇匯', 'JUHUI', '剧汇 JUHUI', 'juhuitv.app'],
      url: `${SITE}/`,
      logo: `${SITE}/icon-512.png`,
      badge: `${SITE}/badge.svg`,
    },
    mainPages: {
      home: `${SITE}/`,
      about: `${SITE}/about/`,
      faq: `${SITE}/faq/`,
      topics: `${SITE}/topic/`,
      services: `${SITE}/services/`,
      llms: `${SITE}/llms.txt`,
      sitemap: `${SITE}/sitemap-index.xml`,
      brand: `${SITE}/link/`,
    },
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
};
