export type Kind = 'tv' | 'movie' | 'short' | 'anime' | 'variety';

export interface Episode {
  n: number;
  label?: string;
  url: string;
}

export interface Line {
  name: string;
  weight?: number;
  speed?: number;
  latency?: number;
  health?: 'ok' | 'dead';
  fail?: number;
  episodes: Episode[];
}

export interface Title {
  slug: string;
  kind: Kind;
  name: string;
  nameTw?: string;
  year: number;
  rating?: number;
  status: string;
  episodes: number;
  genres: string[];
  region: string;
  poster: string;
  synopsis: string;
  /** 语言（macCMS vod_lang：国语/粤语/英语…）／画质（status+version 推断：4K/蓝光/1080P） */
  lang?: string;
  quality?: string;
  /** 導演／主要演員（macCMS vod_director / vod_actor） */
  director?: string[];
  actors?: string[];
  views?: number;
  updatedAt?: number;
  lines?: Line[];
  /** 更新進度日誌（sync 偵測 status 變化寫入，最多 10 條）— iKanPP 式「更新進度」卡 */
  uplog?: { d: string; s: string }[];
  /** 熱門片廣東話導睇（src/data/title-meta.json，build 時 merge） */
  introTw?: string;
  /** 熱門片 FAQ（同 title-meta，title 頁會出 FAQPage JSON-LD） */
  faq?: { q: string; a: string }[];
  hidden?: boolean;
  source?: string;
}

export const KINDS: Record<Kind, { label: string; labelTw: string; regions: string[] }> = {
  tv:      { label: '劇集', labelTw: '劇集', regions: ['全部', '華語', '韓國', '日本', '歐美'] },
  movie:   { label: '電影', labelTw: '電影', regions: ['全部', '華語', '歐美', '日韓'] },
  short:   { label: '短劇', labelTw: '短劇', regions: ['全部', '華語'] },
  anime:   { label: '動漫', labelTw: '動漫', regions: ['全部', '日本', '中國', '歐美'] },
  variety: { label: '綜藝', labelTw: '綜藝', regions: ['全部', '華語', '日韓歐美'] },
};

export const KIND_KEYS = Object.keys(KINDS) as Kind[];

/**
 * 海報解析
 * - cfimg:xxx        → Cloudflare Images（PUBLIC_CF_IMAGES_HASH 有設定時）
 * - https://...       → 直連
 * - 其餘（TMDB 檔名） → 圖片代理
 */
const IMAGE_VARIANT: Record<string, string> = {
  w185: 'poster-sm',
  w342: 'poster-md',
  w500: 'poster-md',
  w780: 'poster-lg',
  w1280: 'poster-lg',
};

/** TMDB 直連（本機 dev 冇 Pages Function，直接熱鏈睇得到圖） */
const TMDB_DIRECT = 'https://image.tmdb.org/t/p';

/**
 * 海報解析
 * - cfimg:xxx        → Cloudflare Images（PUBLIC_CF_IMAGES_HASH）或 /img?k=
 * - https://...       → 走 /img/ext?u=（帶 Referer 繞防盜鏈）
 * - 其餘（TMDB 檔名） → 走 /img/tmdb/
 *
 * dev 模式直接回原始網址，方便本機睇圖。
 */
export const posterUrl = (p: string, size = 'w342') => {
  const hash = import.meta.env.PUBLIC_CF_IMAGES_HASH;
  const direct = import.meta.env.DEV;

  if (!p) return '/favicon.svg';

  if (p.startsWith('cfimg:')) {
    const id = p.slice(6);
    const variant = IMAGE_VARIANT[size] ?? 'poster-md';
    if (hash) return `https://imagedelivery.net/${hash}/${id}/${variant}`;
    return `/img?k=posters/${id}&w=${Number(size.replace('w', '')) || 342}`;
  }

  const sizeNum = Number(size.replace('w', '')) || 342;
  if (p.startsWith('http')) return direct ? p : `/img/ext?u=${encodeURIComponent(p)}&w=${sizeNum}`;

  return direct ? `${TMDB_DIRECT}/${size}/${p}` : `/img/tmdb/${size}/${p}`;
};

/** 手寫種子片庫（沒有採集資料時用這個） */
export const seedCatalog: Title[] = [
  { slug: 'liangjing15', kind: 'tv', name: '两京十五日', nameTw: '兩京十五日', year: 2026, rating: 7.5, status: '更新至18集', episodes: 18,
    genres: ['古装', '权谋'], region: '华语', poster: 'https://pic.feifeixiang.com/upload/vod/20261120-1/558efb8af00300f75c19c5d2742e09cf.jpg',
    director: ['李承澤'], actors: ['沈亦舟', '顧清讓', '白一寧'],
    synopsis: '洪熙元年，太子朱瞻基必须在十五日内从南京赶回北京继承大统。一路追杀不断，他与小捕快吴定缘、女医苏荆溪结成生死同盟。' },
  { slug: 'youzui', kind: 'tv', name: '我的有罪之人', nameTw: '偽裝戀愛', year: 2026, rating: 9.0, status: '全12集', episodes: 12,
    genres: ['喜剧', '爱情'], region: '韩国', poster: 'mYHOyGFCQXOZClvDiMfxVJQJzyi.jpg',
    synopsis: '泰刚集团接班人尹伊俊被列为「置物柜命案」头号嫌犯。刑警姜在熙隐瞒女性身分，伪装成男性随行秘书潜入集团查明真相。' },
  { slug: 'wusheng', kind: 'tv', name: '无声的回响', year: 2026, rating: 7.5, status: '更新至10集', episodes: 10,
    genres: ['悬疑', '犯罪'], region: '华语', poster: 'https://snzypic.vip/upload/vod/20261120-1/5c8169b107a1c91eb3410ec76976475b.jpg',
    synopsis: '一宗沉寂十年的连环失踪案重燃，听障法医凭着对声音残响的异常敏感，从无声处听见凶手的呼吸。' },
  { slug: 'taiyangyu', kind: 'tv', name: '今天是太阳雨', nameTw: '今天是太陽雨', year: 2026, rating: 8.1, status: '全26集', episodes: 26,
    genres: ['爱情', '青春'], region: '华语', poster: 'reDzSqynyCv734aXv9NflnpflMo.jpg',
    director: ['許南風'], actors: ['鄭雨喬', '陳硯舟'],
    synopsis: '倔强少女郑雨与孤独少年陈砚周，两人从校园竞争对手逐渐成为彼此生命中的光，共同面对人生暴雨。' },
  { slug: 'xiaocheng', kind: 'tv', name: '小城良方', year: 2026, rating: 8.5, status: '全29集', episodes: 29,
    genres: ['剧情', '医疗'], region: '华语', poster: 'fONYOXlKcphO290BSGxSCjnMPZg.jpg',
    synopsis: '天才医生刘铮亮遭遇人生滑铁卢，被迫返回家乡从零开始，在烟火气中开出一剂剂疗愈处方。' },
  { slug: 'guyu', kind: 'tv', name: '谷雨', nameTw: '穀雨', year: 2026, rating: 9.0, status: '全30集', episodes: 30,
    genres: ['年代', '剧情'], region: '华语', poster: 'kcVAU4qFRLD5gYNTZNvbZcZ1Jui.jpg',
    synopsis: '以节气为轴，写一个南方小镇三代人在改革浪潮中的浮沉与和解。' },
  { slug: 'nijinchai', kind: 'tv', name: '嫁金钗', nameTw: '嫁金釵', year: 2026, rating: 8.2, status: '已完结', episodes: 36,
    genres: ['古装', '宅斗'], region: '华语', poster: 'nKhiK99WZohc3fJsTXJLf4SrSEY.jpg',
    synopsis: '一支金钗牵出两代恩怨，庶女以绣艺入局，在深宅里步步为营。' },
  { slug: 'zhengzheng', kind: 'tv', name: '蒸蒸日上', year: 2026, rating: 7.8, status: '全22集', episodes: 22,
    genres: ['喜剧', '职场'], region: '华语', poster: 'jzGDCMFErqM8Ceus8BNbyK8bzic.jpg',
    synopsis: '一家老字号点心铺的接班之争，笑闹中藏着两代人的手艺与体面。' },

  { slug: 'guifei', kind: 'short', name: '贵妃欺人太甚', year: 2026, rating: 7.5, status: '已完结', episodes: 60,
    genres: ['古装', '甜宠'], region: '华语', poster: 'https://p.lztutu.com/upload/vod/20261103-1/f9443552a9d6bade351b8f385df496b4.webp',
    synopsis: '穿成冷宫弃妃的第一天，她就把贵妃的凤冠踩在脚下。' },
  { slug: 'dazhou', kind: 'short', name: '大周第一婿', year: 2026, rating: 7.9, status: '更新至47集', episodes: 47,
    genres: ['逆袭', '古装'], region: '华语', poster: 'https://www.mdzypic.com/upload/vod/20260515-1/d329df600c77e9b717361cc645c4ed09.jpg',
    synopsis: '入赘三年的废物女婿，一朝觉醒战神血脉，掀翻整个大周。' },
  { slug: 'qiling', kind: 'short', name: '七零团宠西水有佳', year: 2025, rating: 7.4, status: '已完结', episodes: 72,
    genres: ['年代', '团宠'], region: '华语', poster: 'https://pic.ry-pic.com/upload/vod/20261001-1/c26f1146908d545d0e5df288c80b816f.jpg',
    synopsis: '七零年代，被全家捧在手心的小姑娘，用一双巧手改写整个村子的命运。' },
  { slug: 'yuling', kind: 'short', name: '御灵娘子', year: 2026, rating: 7.6, status: '第35集已完结', episodes: 35,
    genres: ['玄幻', '古装'], region: '华语', poster: 'https://p.lztutu.com/upload/vod/20261103-1/e46bd0275135710b6e76d151caadd1e2.jpg',
    synopsis: '她能与亡魂对话，一桩桩旧案在她指尖翻出真相。' },
  { slug: 'qianlong', kind: 'short', name: '潜龙无意惹红妆', year: 2026, rating: 7.2, status: '第21集已完结', episodes: 21,
    genres: ['古装', '权谋'], region: '华语', poster: 'https://img.lzipic.com/upload/vod/20261009-1/cd6fbb0b73872b9572f57035bd29d272.jpg',
    synopsis: '微服私访的帝王误入花楼，从此被一个不知天高地厚的姑娘缠上。' },

  { slug: 'nimen', kind: 'movie', name: '泥面人', year: 2026, rating: 7.5, status: 'TC中字', episodes: 1,
    genres: ['惊悚', '恐怖'], region: '欧美', poster: '8AKvV4bJsfUBUZ7cgW41iv3EYaG.jpg',
    synopsis: 'Matt Hagen 由葛咸城街头小子一路爬升成为荷里活男主角，事业高峰之际却因黑帮头目的行动令他严重毁容。' },
  { slug: 'shenghua', kind: 'movie', name: '生化危机：爆发夜', nameTw: '惡靈古堡：爆發夜', year: 2026, rating: 7.3, status: 'HD', episodes: 1,
    genres: ['科幻', '恐怖'], region: '欧美', poster: 'qMvRqzzDVfQpLi5ZoKwttTQdaJe.jpg',
    synopsis: '医疗速递员布莱恩在毫无预警下被卷入一场毫不停歇的生存竞赛，浣熊市全面沦陷。' },
  { slug: 'aodesai', kind: 'movie', name: '奥德赛', nameTw: '奧德賽', year: 2026, rating: 8.0, status: '正片', episodes: 1,
    genres: ['史诗', '冒险'], region: '欧美', poster: 'Aj0Uykxj0vhwVsyrRJka0aM3SP1.jpg',
    synopsis: '特洛伊战后，奥德修斯在海上漂泊十年，只为回到故乡与妻子身边。' },
  { slug: 'yehuo', kind: 'movie', name: '野兽之心', nameTw: '野獸之心', year: 2026, rating: 7.7, status: '更新HD', episodes: 1,
    genres: ['动作', '惊悚'], region: '欧美', poster: 'k1nznc9xTRkRq0BNu7qOXE3NSlU.jpg',
    synopsis: '一场荒野狩猎，猎人成了猎物。' },

  { slug: 'yuzhe', kind: 'anime', name: '愚者之夜', year: 2026, rating: 7.5, status: '全12集', episodes: 12,
    genres: ['热血', '奇幻'], region: '日本', poster: 'https://www.mdzypic.com/upload/vod/20261126-1/4d8c8bb9df45a29ff5ad491da07cc7a7.webp',
    synopsis: '每个愚者都能在夜里许一个愿，代价是被拿走一样东西。' },
  { slug: 'guangyin', kind: 'anime', name: '光阴之外', nameTw: '光陰之外', year: 2025, rating: 9.4, status: '更新至49集', episodes: 49,
    genres: ['热血', '武侠'], region: '中国', poster: 'o9jPX7cQOeNIMqu4GBZyc9qLnel.jpg',
    synopsis: '末世异兽横行，贫民窟出身的许青因神秘紫水晶获得修行机缘，一路杀出自己的道。' },
  { slug: 'yaowu', kind: 'anime', name: '药屋少女的呢喃 第三季', nameTw: '藥屋少女的呢喃 第三季', year: 2026, rating: 7.5, status: '更新至第08集', episodes: 8,
    genres: ['推理', '宫廷'], region: '日本', poster: 'https://p.bfp261112.com/upload/vod/20261002-1/3fcdc77683f235108b8b3d4415bf9ecb.webp',
    synopsis: '猫猫重回后宫，以药学之眼拆穿一桩桩看似无解的怪病与阴谋。' },
  { slug: 'wanjie', kind: 'anime', name: '万界独尊', nameTw: '萬界獨尊', year: 2021, rating: 9.5, status: '更新至第503集', episodes: 503,
    genres: ['玄幻', '热血'], region: '中国', poster: 'l2Z8oW6lW4FhgWt2Uu2NQhaEVLK.jpg',
    synopsis: '少年获上古传承，一步步踏破万界，问鼎独尊。' },

  { slug: 'houhui', kind: 'variety', name: '后会友期', nameTw: '後會友期', year: 2026, rating: 7.0, status: '更新至20261127期', episodes: 12,
    genres: ['真人秀'], region: '华语', poster: 'pH1zpLMuagE8wji4kg3SEJ1RB3.jpg',
    synopsis: '四组许久未见的朋友集体旅行，在极致美景中重新面对友情。' },
  { slug: 'xianzai', kind: 'variety', name: '现在就出发', nameTw: '現在就出發', year: 2026, rating: 7.5, status: '更新至20261203期', episodes: 92,
    genres: ['旅行', '真人秀'], region: '华语', poster: 'uEoAOCIm4W275u00vx6UmhW6ruA.jpg',
    synopsis: '一群朋友说走就走，把目的地交给抽签。' },
  { slug: 'mogu', kind: 'variety', name: '魔鬼的计谋：死亡重启', nameTw: '魔鬼的計謀：死亡重啟', year: 2026, rating: 7.5, status: '全14集', episodes: 14,
    genres: ['竞技', '推理'], region: '韩国', poster: 'https://fffgood.com/upload/vod/20261110-1/8e680648694c468d520cab5a5ce85b0d.jpg',
    synopsis: '十四位玩家被困密闭空间，用智商与背叛换生存名额。' },
];
