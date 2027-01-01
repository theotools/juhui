export interface Topic {
  slug: string;
  tag: string;
  title: string;
  desc: string;
  kind: string;
  genre?: string;
  /** 區分同 kind 專題嘅額外條件（index 卡顯示實際片數＋獨立封面用） */
  region?: string;
  minRating?: number;
}

export const topics: Topic[] = [
  { slug: '2026-trending', tag: '年度熱播', title: '2026 年度必追熱劇', desc: '年度口碑爆款 · 全民追更熱議', kind: 'tv', minRating: 7.5 },
  { slug: 'high-rated-suspense', tag: '燒腦神作', title: '高分燒腦懸疑劇榜', desc: '層層反轉 · 窒息推理', kind: 'tv', genre: '懸疑' },
  { slug: 'binge-short', tag: '爽感逆襲', title: '熬夜上頭精品短劇', desc: '戰神逆襲 · 節奏飛快', kind: 'short' },
  { slug: 'korean-hits', tag: '現象級韓劇', title: '口碑炸裂高分韓劇', desc: '話題之作 · 演技炸裂', kind: 'tv', region: '韓國', minRating: 7.5 },
  { slug: 'variety', tag: '下飯神器', title: '人氣爆笑下飯綜藝', desc: '爆笑真人秀 · 治癒觀察', kind: 'variety' },
  { slug: 'costume-epic', tag: '東方史詩', title: '古裝權謀仙俠神作', desc: '朝堂弈局 · 江湖快意', kind: 'anime', genre: '熱血' },
  { slug: 'suspense-movie', tag: '燒腦電影', title: '高分懸疑電影', desc: '層層反轉 · 高分燒腦', kind: 'movie', genre: '懸疑', minRating: 7 },
  { slug: 'sci-fi-movie', tag: '科幻大片', title: '高分科幻電影', desc: '未來世界 · 視覺震撼', kind: 'movie', genre: '科幻', minRating: 6.5 },
  { slug: 'romance-kdrama', tag: '浪漫韓劇', title: '高分浪漫韓劇', desc: '心動愛情 · 口碑韓劇', kind: 'tv', region: '韓國', genre: '愛情', minRating: 7 },
  { slug: 'crime-drama', tag: '犯罪神劇', title: '高分犯罪劇集', desc: '罪案追兇 · 反轉不斷', kind: 'tv', genre: '犯罪', minRating: 8 },
  { slug: 'fantasy-anime', tag: '奇幻動漫', title: '高分奇幻動漫', desc: '異世界冒險 · 高分動畫', kind: 'anime', genre: '奇幻', minRating: 7.5 },
  { slug: 'ancient-costume-tv', tag: '古裝劇', title: '高分古裝劇集', desc: '朝堂權謀 · 江湖恩怨', kind: 'tv', genre: '古裝', minRating: 8 },
  { slug: 'time-travel-short', tag: '穿越短劇', title: '穿越重生短劇', desc: '重生逆襲 · 節奏明快', kind: 'short', genre: '穿越' },
  { slug: 'reality-variety', tag: '實境綜藝', title: '實境真人秀', desc: '真人實境 · 爆笑下飯', kind: 'variety', genre: '真人秀' },
];

/** 專題篩選：kind + genre + region + minRating 一齊套用（pool 泛型 — Title 等有呢啲欄位嘅型別都食得） */
export const topicFilter = <T extends { kind: string; genres?: string[]; region?: string; rating?: number }>(
  t: Topic,
  pool: T[]
) =>
  pool.filter(
    (x) =>
      x.kind === t.kind &&
      (!t.genre || x.genres?.includes(t.genre)) &&
      (!t.region || x.region === t.region) &&
      (!t.minRating || (x.rating ?? 0) >= t.minRating)
  );

export const byTopicSlug = (s: string) => topics.find((t) => t.slug === s);

/** 專題展示順序：高分優先（未評分排後），再新近更新／年份 */
export const sortTopic = <T extends { rating?: number; updatedAt?: number; year?: number }>(list: T[]) =>
  [...list].sort(
    (a, b) =>
      (b.rating ?? 0) - (a.rating ?? 0) ||
      (b.updatedAt ?? 0) - (a.updatedAt ?? 0) ||
      (b.year ?? 0) - (a.year ?? 0)
  );
