/**
 * 批量匯入的逐筆校驗：任何垃圾資料都唔會入庫。
 */
const KINDS = new Set(['tv', 'movie', 'short', 'anime', 'variety']);

export const slugify = (s: string, y: number) =>
  `${String(s)
    .replace(/[^\p{Script=Han}\w]+/gu, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)}-${y || 0}`;

export interface Row {
  slug: string;
  kind: string;
  name: string;
  name_tw: string | null;
  year: number;
  rating: number;
  status: string | null;
  episodes: number;
  genres: string;
  region: string | null;
  poster: string | null;
  synopsis: string | null;
  lines: string;
}

type Episode = { n: number; label: string; url: string };
type Line = { name: string; episodes: Episode[] };

export function normalize(raw: unknown, i: number): Row | string {
  if (!raw || typeof raw !== 'object') return `第 ${i + 1} 筆唔係物件`;
  const r = raw as Record<string, any>;

  const name = String(r.name ?? r.vod_name ?? '').trim();
  if (!name) return `第 ${i + 1} 筆冇片名`;

  const kind = KINDS.has(r.kind) ? r.kind : 'tv';
  const year = Math.max(0, Math.min(2100, Number(r.year ?? String(r.vod_year ?? '').slice(0, 4)) || 0));

  const rawLines: any[] = Array.isArray(r.lines) ? r.lines : [];
  const lines: Line[] = rawLines
    .map((l, li) => ({
      name: String(l?.name ?? `線路 ${li + 1}`).slice(0, 24),
      episodes: (Array.isArray(l?.episodes) ? l.episodes : [])
        .map((e: any, ei: number): Episode => ({
          n: Number(e?.n) || ei + 1,
          label: String(e?.label ?? ei + 1).slice(0, 24),
          url: String(e?.url ?? '').trim(),
        }))
        .filter((e: Episode) => /^https?:\/\/.+\.(m3u8|mp4)(\?|$)/i.test(e.url)),
    }))
    .filter((l) => l.episodes.length);

  if (!lines.length) return `第 ${i + 1} 筆「${name}」冇有效 m3u8／mp4 地址`;

  const genres = (
    Array.isArray(r.genres) ? r.genres : String(r.genres ?? r.vod_class ?? '').split(/[,，/]/)
  )
    .map((g: unknown) => String(g).trim())
    .filter(Boolean)
    .slice(0, 4)
    .join(',');

  return {
    slug: String(r.slug || slugify(name, year)).slice(0, 80),
    kind,
    name: name.slice(0, 120),
    name_tw: (r.nameTw ?? r.name_tw) ? String(r.nameTw ?? r.name_tw).slice(0, 120) : null,
    year,
    rating: Math.max(0, Math.min(10, Number(r.rating) || 0)),
    status: r.status ? String(r.status).slice(0, 40) : null,
    episodes: Math.max(1, ...lines.map((l) => l.episodes.length)),
    genres,
    region: r.region ? String(r.region).slice(0, 20) : null,
    poster: r.poster ? String(r.poster).slice(0, 400) : null,
    synopsis: r.synopsis ? String(r.synopsis).slice(0, 400) : null,
    lines: JSON.stringify(lines),
  };
}
