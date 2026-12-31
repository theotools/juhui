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
    // 2026-12-22 實測：暫未搵到可用備份 API 域，日後有就加落 apis
    weight: 10,
  },
  /**
   * 最大/1080 資源（yzzy）— 111,789 部大庫，2026-12-16 全鏈路驗證通過：
   * XML-only（無 JSON 模式）→ sync 加咗 XML parser；
   * 雙線路 zykyun$$$1080zyk：zykyun 係 /share/ 分享頁（唔係直 m3u8，parseLines 自然過濾），
   * 1080zyk 100% 直 m3u8（實測 113/113 條全部 .m3u8）→ sync 只收 1080zyk。
   * ts ≈205KB/s 中速，嵌套 playlist（3000k/hls/mixed.m3u8）Player 已支援解嵌套。
   * ⚠️ t=19 係成人寫真分類（福利）— cats 唔好加 19！
   */
  {
    id: 'yzzy',
    name: '最大资源',
    api: 'https://api.yzzyapi.com/api.php/provide/vod',
    apis: [
      'https://api.yzzy-api.com/api.php/provide/vod',
      'https://zuidazy.me/api.php/provide/vod/',
    ],
    weight: 6,
    xml: true,
    /** 分類 ID 全查實測（2026-12-16）：電影 5-11／劇 12-18,54／綜藝 62-65／動漫 41,66-70 */
    cats: [
      { t: 5, name: '动作片' },
      { t: 6, name: '喜剧片' },
      { t: 7, name: '爱情片' },
      { t: 8, name: '科幻片' },
      { t: 9, name: '恐怖片' },
      { t: 10, name: '剧情片' },
      { t: 11, name: '战争片' },
      { t: 12, name: '国产剧' },
      { t: 13, name: '台湾剧' },
      { t: 14, name: '韩国剧' },
      { t: 15, name: '欧美剧' },
      { t: 16, name: '香港剧' },
      { t: 17, name: '泰国剧' },
      { t: 18, name: '日本剧' },
      { t: 41, name: '动画片' },
      { t: 54, name: '海外剧' },
      { t: 62, name: '大陆综艺' },
      { t: 63, name: '港台综艺' },
      { t: 64, name: '日韩综艺' },
      { t: 65, name: '欧美综艺' },
      { t: 66, name: '国产动漫' },
      { t: 67, name: '日韩动漫' },
      { t: 68, name: '欧美动漫' },
    ],
  },
  // 電影天堂資源已死透（800 條線路全 403，2026-12-15 實測）— 拆走慄採集時間
  {
    id: 'wwzy',
    name: '360资源',
    api: 'https://360zy.com/api.php/provide/vod',
    apis: ['https://www.360zy.com/api.php/provide/vod'],
    weight: 7,
  },
  {
    id: 'ikun',
    name: 'iKun资源',
    api: 'https://ikunzyapi.com/api.php/provide/vod',
    apis: ['https://www.ikunzyapi.com/api.php/provide/vod'],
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
    apis: [
      'https://www.suoniapi.com/api.php/provide/vod',
      'https://suonizy.net/api.php/provide/vod/',
    ],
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
    apis: ['https://api.wujinapi.com/api.php/provide/vod'],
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
    apis: [
      'https://api.ffzyapi.com/api.php/provide/vod',
      'https://ffzy5.tv/api.php/provide/vod/',
    ],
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
    apis: [
      'https://www.moduzy.com/api.php/provide/vod',
      'https://www.mdzyapi.com/api.php/provide/vod/',
      // 2026-12-28 實測：主域 moduzy.com timeout，caiji.moduapi.cc API 0.6–1.0s、m3u8/ts 9/9
      'https://caiji.moduapi.cc/api.php/provide/vod',
    ],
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
    apis: ['https://huyazy.net/api.php/provide/vod/'],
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
    apis: [
      'https://hongniuzy2.com/api.php/provide/vod/at/json',
      'http://hongniuzy2.com/api.php/provide/vod/at/json',
    ],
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
    apis: [
      'https://www.jinyingzy.com/api.php/provide/vod',
      'https://jyzyapi.com/provide/vod/',
    ],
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
  /**
   * 2026-12-21 新增 6 个主流源（实测 API OK，直 m3u8；成人分类已由 sync 分类过滤）
   * pages: 100 — 首次抓约 2000 部/源，之后靠 keep 旗累积；sync-fast 增量有 h=24 会自然早停。
   */
  {
    id: 'changzhang',
    name: '厂长资源',
    api: 'https://api.changzhang.tv/api.php/provide/vod/',
    apis: ['https://www.changzhang.tv/api.php/provide/vod/'],
    weight: 8,
    pages: 100,
    keep: true,
  },
  {
    id: 'mangguo',
    name: '芒果资源',
    api: 'https://caiji.mgzyapi.com/api.php/provide/vod/',
    // 2026-12-31 實測：caiji 主域偶爾 timeout；mgzy1–5.tv 五個備份域全部 200、total 93473 同主域一致
    apis: [
      'https://mgzy1.tv/api.php/provide/vod/',
      'https://mgzy2.tv/api.php/provide/vod/',
      'https://mgzy3.tv/api.php/provide/vod/',
      'https://mgzy4.tv/api.php/provide/vod/',
      'https://mgzy5.tv/api.php/provide/vod/',
    ],
    weight: 7,
    pages: 100,
    keep: true,
  },
  {
    id: 'juliang',
    name: '巨量资源',
    api: 'https://api.juliang.live/api/provide/vod/',
    weight: 8,
    pages: 100,
    keep: true,
  },
  {
    id: 'jisu',
    name: '极速资源',
    api: 'https://jszyapi.com/api.php/provide/vod/from/jsm3u8/',
    apis: ['https://www.jszyapi.com/api.php/provide/vod/from/jsm3u8/'],
    weight: 7,
    pages: 100,
    keep: true,
  },
  {
    id: 'dytt',
    name: '天堂资源',
    api: 'http://caiji.dyttzyapi.com/api.php/provide/vod/from/dyttm3u8/',
    weight: 7,
    pages: 100,
    keep: true,
  },
  {
    id: 'muji',
    name: '母鸡资源',
    api: 'https://mujiziyuan00.com/api.php/provide/vod/',
    apis: ['https://mujiziyuan.com/api.php/provide/vod/', 'https://www.mujiziyuan00.com/api.php/provide/vod/'],
    weight: 6,
    pages: 100,
    keep: true,
  },
  /**
   * 2026-12-26 由 ziyuanzu 70 源清單 + 實測加入嘅主流新源（成人源分開 sources-adult.mjs）
   * 設定 pages:60, keep:true：首次抓最新 1,200 部，之後靠 keep 保留 + 增量更新。
   */
  {
    id: 'guangsu',
    name: '光速资源',
    api: 'https://api.guangsuapi.com/api.php/provide/vod/',
    apis: ['https://haohuazy.com/api.php/provide/vod/', 'https://subocj.com/api.php/provide/vod/'],
    weight: 8,
    pages: 60,
    keep: true,
  },
  {
    id: 'haohua',
    name: '豪华资源',
    api: 'https://haohuazy.com/api.php/provide/vod/',
    apis: ['https://api.guangsuapi.com/api.php/provide/vod/', 'https://subocj.com/api.php/provide/vod/'],
    weight: 7,
    pages: 60,
    keep: true,
  },
  {
    id: 'subo',
    name: '速播资源',
    api: 'https://subocj.com/api.php/provide/vod/',
    apis: ['https://api.guangsuapi.com/api.php/provide/vod/', 'https://haohuazy.com/api.php/provide/vod/'],
    weight: 6,
    pages: 60,
    keep: true,
  },
  {
    id: 'youzhi',
    name: '优质资源',
    api: 'https://api.1080zyku.com/inc/apijson.php',
    weight: 8,
    pages: 60,
    keep: true,
  },
  {
    id: 'tianya',
    name: '天涯资源',
    api: 'https://tyyszyapi.com/api.php/provide/vod/',
    weight: 7,
    pages: 60,
    keep: true,
  },
  {
    id: 'aidan',
    name: '艾旦资源',
    api: 'https://lovedan.net/api.php/provide/vod',
    // 2026-12-31 實測：Cloudflare WAF 對 /api.php/provide/vod 回 403 "Sorry, you have been blocked"
    // （www 首頁正常 200、換 UA/路徑/HTTP 都一樣；上游地域／機房 IP 封鎖，暫時冇官方 backup 域）
    weight: 7,
    pages: 60,
    keep: true,
  },
  {
    id: 'maotai',
    name: '茅台资源',
    api: 'https://mtzy5.com/api.php/provide/vod/',
    weight: 7,
    pages: 60,
    keep: true,
  },
  {
    id: 'sakura',
    name: '樱花资源',
    api: 'https://m3u8.apiyhzy.com/api.php/provide/vod',
    weight: 6,
    pages: 60,
    keep: true,
  },
  {
    id: 'yaya',
    name: '鸭鸭资源',
    api: 'https://cj.yayazy.net/api.php/provide/vod/',
    apis: ['https://zuidazy.me/api.php/provide/vod/', 'https://api.niuniuzy.me/api.php/provide/vod/'],
    weight: 7,
    pages: 60,
    keep: true,
  },
  /**
   * 纯净資源 — 2026-12-28 新增：129,416 部；API detail 0.4–1.8s，
   * 經本站 /m3u8 proxy 實測 m3u8+ts 9/9、中位 394KB/s（快過 changzhang）。
   * ⚠️ 唔支援 year= filter（會忽略參數回全庫），舊片 archive 要用深頁 crawl。
   * 同名抽樣同現庫約 72% 重複；同母公司 闪电 樣本只有 28% 重複，兩邊都值得加。
   */
  {
    id: 'chunjing',
    name: '纯净资源',
    api: 'https://api.wsyzy.net/api.php/provide/vod',
    weight: 8,
    pages: 100,
    keep: true,
  },
  /**
   * 闪电資源 — 2026-12-28 新增：127,528 部；API detail 0.4–0.6s、m3u8/ts 9/9、
   * 中位 394KB/s；分類同纯净幾乎一樣但片庫只有約 28% 重疊。
   * ⚠️ 唔支援 year= filter。
   */
  {
    id: 'shandian',
    name: '闪电资源',
    api: 'https://shandianzy.com/api.php/provide/vod',
    weight: 8,
    pages: 100,
    keep: true,
  },
  /**
   * 如意資源 — 2026-12-30 新增：93,359 部；API 4,668 頁、最新片到 2026-12-30。
   * 雙線路 rym3u8$$$ruyi：ruyi 係分享頁，只收 rym3u8 直連 m3u8（避免死線）。
   * CDN（svip.ryiplay18.com 等）m3u8/ts 實測 200/206、ACAO *，可入 directTs 直連。
   */
  {
    id: 'ruyi',
    name: '如意资源',
    api: 'https://cj.rycjapi.com/api.php/provide/vod/',
    apis: ['https://cj.rytvapi.com/api.php/provide/vod/', 'https://bycj.rytvapi.com/api.php/provide/vod/'],
    weight: 7,
    pages: 100,
    keep: true,
    onlyLines: ['rym3u8'],
  },
  /** 自動發現（2026-12-30，連續 2 週達標，score 2300） */
  {
    id: 'auto_iqiyizyapi_com',
    name: '爱奇艺资源站',
    api: 'https://iqiyizyapi.com/api.php/provide/vod',
    weight: 6,
    pages: 60,
    keep: true,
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
