/**
 * 採集源清單（蘋果CMS / macCMS 標準接口）
 * ---------------------------------------------------------------
 * 呢個檔案係 scripts/sync.mjs 唯一讀嘅設定。
 * 加一個源 = 喺陣列加一個 object，然後 npm run sync。
 *
 * 接口格式（macCMS v10）：
 *   GET {api}?ac=detail&pg=1
 *   → { list:[{ vod_name, vod_pic, vod_year, vod_score, vod_remarks,
 *               vod_area, type_name, vod_content, vod_class,
 *               vod_play_from, vod_play_url }], page, pagecount, total }
 *
 * vod_play_from 用 $$$ 分線路，vod_play_url 同序用 $$$ 分線路、# 分集、$ 分「集名/地址」。
 *
 * ⚠️ 下面三個係示範網址，換成你自己搵到嘅源。有啲站要 ?key=xxx。
 * ⚠️ 寧多莫少：一個源死咗仲有第二個，同一部片會自動合併線路。
 */
export const sources = [
  // {
  //   id: 'ff',
  //   name: '線路 A',
  //   api: 'https://a.example.com/api.php/provide/vod/',
  //   key: process.env.SRC_A_KEY ?? '',
  //   weight: 10,
  // },
  // {
  //   id: 'ld',
  //   name: '線路 B',
  //   api: 'https://b.example.com/api.php/provide/vod/',
  //   weight: 6,
  // },
];

/** 只保留呢幾類，其餘丟棄（對應 macCMS 的 type_name） */
export const KEEP_KINDS = ['电视剧', '电影', '动漫', '综艺', '短剧'];

/** 每個源最多抓幾頁（一頁通常 20 條），可用 MAX_PAGES 環境變數覆蓋 */
export const DEFAULT_MAX_PAGES = 40;

/**
 * 圖片代理：採集站通常有防盜鏈，直連會 403。
 * 留空 = 保留原始網址（手動／本機測試用）。
 * 設成 'https://img.your-domain.com/img/ext?u=' 就會把所有海報改走自己代理。
 */
export const IMAGE_PROXY = process.env.IMAGE_PROXY ?? '';

/** 超過幾多日冇再喺採集站出現就下架（sync 會寫 lastSeen） */
export const STALE_DAYS = Number(process.env.STALE_DAYS ?? 7);
