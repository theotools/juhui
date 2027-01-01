/**
 * 線路分組（iKanPP 式播放頁 UX）
 *
 * 兩大組：
 *   优选线路    — 質優採集源（金鹰/虎牙/红牛/暴風/非凡/量子…，weight ≥ 7）
 *                 UI badge 跟足 iKanPP 用「官方直连」字眼（用戶拍板 2026-12-16）
 *   含广告·备用 — 慢源／帶 adIntro 嘅源（索尼/無盡/魔都…），預設摺疊
 *
 * 判定準則：weight 由 sync 採集時寫入（跟 sources.mjs）；
 *   weight ≥ 7 → 优选；否則备用。
 */

export interface GroupableLine {
  name?: string;
  weight?: number;
  speed?: number;
}

/** line.weight ≥ 7 為优选（金鹰8/红牛9/虎牙10/暴風7/非凡7…；索尼4/無盡3/魔都4 沉底） */
export const isPreferred = (l: GroupableLine) => (l.weight ?? 5) >= 7;

/** 線路名 → 靚名映射（採集源 raw 名太工程味，照 iKanPP 語感包裝） */
const PRETTY: Record<string, string> = {
  hym3u8: '4K極速',
  huya: '4K極速',
  jinyingm3u8: '高清專線',
  jinying: '高清專線',
  hnm3u8: '藍光專線',
  hongniu: '藍光專線',
  ffm3u8: '海外專線',
  feifan: '海外專線',
  bfzym3u8: '藍光備用',
  baofeng: '藍光備用',
  rym3u8: '如意線路',
  ruyi: '如意線路',
};

/** 包裝線路顯示名：hym3u8 → 4K极速、1080zyk → 1080zyk（冇 mapping 就去尾巴名） */
export const prettyLineName = (raw: string) => {
  const k = String(raw ?? '').trim();
  if (PRETTY[k]) return PRETTY[k];
  // 去走「xxm3u8」尾
  const bare = k.replace(/m3u8$/i, '').replace(/[_-]+$/, '').trim();
  return bare || k;
};
