/**
 * 長尾 watch 頁（方案 B 輕量版）
 *
 * static /watch/<slug> 只預渲染 600 部熱門；其餘 6 萬部打嚟呢度：
 *   1. slug 喺 static 名單 → env.ASSETS.fetch() 直出 static 頁（唔好自己 render）
 *   2. 否則讀 /lib/index.json（slug→分塊）＋ /lib/chunk-N.json，攞到片資料
 *   3. 拎一頁 static watch 頁做「layout 殼」（header/footer/CSS/player JS 全部照用）
 *      replace <main> 內容 → 完整 watch 頁
 *   4. 搵唔到片 → 404 頁
 *
 * 冇新 dependency，全部 Pages Functions 原生。
 */
import staticSlugs from '../_static-slugs.json';

interface Episode {
  n: number;
  label?: string;
  url: string;
}
interface Line {
  name: string;
  episodes: Episode[];
}
interface Title {
  slug: string;
  kind: string;
  name: string;
  nameTw?: string;
  year: number;
  rating?: number;
  status?: string;
  episodes?: number;
  genres?: string[];
  region?: string;
  poster: string;
  synopsis?: string;
  director?: string[];
  actors?: string[];
  lines?: Line[];
  uplog?: { d: string; s: string }[];
}