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
  { slug: '2026-trending', tag: '年度热播', title: '2026年度必追热剧', desc: '年度口碑爆款 · 全民追更热议', kind: 'tv', minRating: 7.5 },
  { slug: 'high-rated-suspense', tag: '烧脑神作', title: '高分烧脑悬疑剧榜', desc: '层层反转 · 窒息推理', kind: 'tv', genre: '悬疑' },
  { slug: 'binge-short', tag: '爽感逆袭', title: '熬夜上头精品短剧', desc: '战神逆袭 · 节奏飞快', kind: 'short' },
  { slug: 'korean-hits', tag: '现象级韩剧', title: '口碑炸裂高分韩剧', desc: '话题之作 · 演技炸裂', kind: 'tv', region: '韩国', minRating: 7.5 },
  { slug: 'variety', tag: '下饭神器', title: '人气爆笑下饭综艺', desc: '爆笑真人秀 · 治愈观察', kind: 'variety' },
  { slug: 'costume-epic', tag: '东方史诗', title: '古装权谋仙侠神作', desc: '朝堂弈局 · 江湖快意', kind: 'anime', genre: '热血' },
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
