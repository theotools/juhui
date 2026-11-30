import { MeiliSearch } from 'meilisearch';

const host = import.meta.env.PUBLIC_MEILI_HOST;
const key = import.meta.env.PUBLIC_MEILI_KEY;

/** 冇設定 Meilisearch 就係 null，前端會 fallback 去內建索引 */
export const remote = host && key ? new MeiliSearch({ host, apiKey: key }) : null;

export interface Hit {
  slug: string;
  name: string;
  kind: string;
  year: number;
  poster: string;
  status: string;
  rating: number;
}

export interface SearchOpts {
  kind?: string;
  region?: string;
  year?: string;
  page?: number;
  limit?: number;
}

export async function search(q: string, opts: SearchOpts = {}) {
  if (!remote) return null;
  const limit = opts.limit ?? 24;

  const filter = [
    opts.kind && opts.kind !== '全部' && `kind = "${opts.kind}"`,
    opts.region && opts.region !== '全部' && `region = "${opts.region}"`,
    opts.year && opts.year !== '全部' && `year = ${Number(opts.year) || 0}`,
  ].filter(Boolean) as string[];

  const res = await remote.index('titles').search<Hit>(q, {
    limit,
    offset: ((opts.page ?? 1) - 1) * limit,
    filter: filter.length ? filter : undefined,
    attributesToHighlight: ['name'],
  });

  return { hits: res.hits, total: res.estimatedTotalHits ?? 0 };
}
