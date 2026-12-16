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
  {
    id: 'lzi',
    name: '蓝奏资源',
    api: 'https://cj.lziapi.com/api.php/provide/vod/',
    weight: 10,
  },
  // 電影天堂資源已死透（800 條線路全 403，2026-12-15 實測）— 拆走慄採集時間
  {
    id: 'wwzy',
    name: '360资源',
    api: 'https://360zy.com/api.php/provide/vod',
    weight: 7,
  },
  {
    id: 'ikun',
    name: 'iKun资源',
    api: 'https://ikunzyapi.com/api.php/provide/vod',
    weight: 5,
  },
  /**
   * 索尼資源 — 主打「4K電影」分類（type_id=62，838 部真 4K 修復片）
   * CDN（rstu6.com）本地直連會 403，但 /m3u8 proxy 帶 suonizy.com Referer
   * 由 CF 出口已實測解鎖（403→200），播放走 proxy 就得。
   * ⚠️ 2026-12-16 實測 ts ≈82KB/s 慢 → 只留 4K 專區做特色源。
   */
  {
    id: 'sony',
    name: '索尼资源',
    api: 'https://suoniapi.com/api.php/provide/vod',
    weight: 4,
    /** 只抓 4K 專區（t=62），避免同其他源大量重複（150k 條多數撞） */
    cats: [{ t: 62, name: '4K电影' }],
  },
  /**
   * 無盡資源 — 老牌大庫（126k 條），CDN ppqrrs.com 同樣要 proxy + Referer 偽裝。
   * ⚠️ 2026-12-16 實測 ts ≈59KB/s 全場最慢 → weight 降尾，純冗餘備用。
   */
  {
    id: 'wujin',
    name: '无尽资源',
    api: 'https://api.wujinapi.me/api.php/provide/vod',
    weight: 3,
  },
  /**
   * 非凡資源 — iKanPP 都用緊嘅上游大庫（99,586 部，2026-12-15 probe 確認）。
   * 雙線路 feifan$$$ffm3u8：feifan 條線係 /share/ 分享頁（唔係直 m3u8，
   * probe 会標死），真正可用係 ffm3u8 直連。sync 兩條都會收，probe 自動淘汰死嗰條。
   */
  {
    id: 'feifan',
    name: '非凡资源',
    api: 'https://cj.ffzyapi.com/api.php/provide/vod',
    weight: 7,
  },
  /**
   * 魔都資源 — 同樣係 iKanPP 線路表常客（93,351 部）。
   * 單線 modum3u8 直 m3u8（play.modujx11.com 等），播放域多變。
   * ⚠️ 2026-12-16 實測 ts ≈158KB/s 慢 → weight 降，排尾做冗餘備用。
   */
  {
    id: 'modu',
    name: '魔都资源',
    api: 'https://moduzy.com/api.php/provide/vod',
    weight: 4,
  },
  /**
   * 虎牙資源 — 2026-12-16 重磅發現：115,428 部大庫，hym3u8 CDN（1080p.huyall.com）
   * 實測 ts ≈1500–1960KB/s 三連測全快 — 全網最快源、冇之一！
   * hyyun$$$hym3u8 雙線路；hym3u8 直 m3u8。/play/xxx 短鏈已由 normalizePlayUrl 處理。
   */
  {
    id: 'huya',
    name: '虎牙资源',
    api: 'https://www.huyaapi.com/api.php/provide/vod',
    weight: 10,
  },
  /**
   * 红牛資源 — 2026-12-16 實測（120,428 部，API 直連 OK）。
   * m3u8 CDN（hn.bfvvs.com）實測 ts ≈456–679KB/s，係全網最快源之一！
   * 特別 pattern：play URL 係 /play/xxx 短鏈，要補 /index.m3u8 先係真 HLS
   * （sync 嘅 parseLines normalizeUrl 已處理）。
   */
  {
    id: 'hongniu',
    name: '红牛资源',
    api: 'https://www.hongniuzy2.com/api.php/provide/vod/at/json',
    weight: 9,
  },
  /**
   * 金鹰資源 — 121,007 部，API 直連 OK；m3u8 響應極快（45–121ms）。
   * jinyingm3u8 同樣係 /play/xxx 短鏈 pattern（要補 /index.m3u8）。
   */
  {
    id: 'jinying',
    name: '金鹰资源',
    api: 'https://jinyingzy.com/api.php/provide/vod',
    weight: 8,
  },
  /**
   * 暴风資源 — 上次以為死咗嘅源原來在（175,512 部全網最大庫之一）！
   * bfzym3u8 直 m3u8（v.baofeng9.com），ts ≈281KB/s 中上速度。
   */
  {
    id: 'baofeng',
    name: '暴风资源',
    api: 'https://bfzyapi.com/api.php/provide/vod',
    weight: 7,
  },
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
