/**
 * 熱門片內容補全（src/data/title-meta.json）
 * 由 build／postbuild／marketing-weekly 共用：只補缺失欄位，唔會蓋過 sync 已有嘅有效資料。
 */
import { readFile } from 'node:fs/promises';

export const TITLE_META_PATH = 'src/data/title-meta.json';

export async function loadTitleMeta(file = TITLE_META_PATH) {
  try {
    const j = JSON.parse(await readFile(file, 'utf8'));
    return j && typeof j === 'object' ? j : {};
  } catch {
    return {};
  }
}

/** 回傳新 array（唔改原本 rows）；meta 只填 nameTw／rating／genres／synopsis 等缺失位 */
export function applyTitleMeta(rows, meta) {
  if (!meta || !Object.keys(meta).length) return rows;
  return rows.map((t) => {
    const m = t?.slug ? meta[t.slug] : null;
    if (!m) return t;
    const out = { ...t };
    if (!out.nameTw && m.nameTw) out.nameTw = m.nameTw;
    if (!(Number(out.rating) > 0) && Number(m.rating) > 0) out.rating = m.rating;
    if (!(out.genres?.length > 0) && m.genres?.length) out.genres = m.genres;
    if (String(out.synopsis ?? '').replace(/\s+/g, '').length < 20 && m.synopsis) out.synopsis = m.synopsis;
    if (m.introTw) out.introTw = m.introTw;
    if (m.faq?.length) out.faq = m.faq;
    return out;
  });
}
