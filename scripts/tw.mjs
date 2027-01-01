/** Node scripts 用：同 src/lib/tw.ts 一樣嘅簡→繁（SSR／chunks 預先轉繁體） */
import { Converter } from 'opencc-js';

const cn2tw = Converter({ from: 'cn', to: 'tw' });

const NOODLE = [
  '麵條', '麵包', '麵粉', '泡麵', '拉麵', '方便麵', '炒麵', '麵館', '麵糰', '麵團',
  '麵筋', '麵食', '麵線', '麵點', '麵攤', '麵糊', '乾麵', '湯麵', '涼麵', '拌麵',
  '刀削麵', '牛肉麵', '義大利麵', '陽春麵', '麵條兒',
];

const fixMian = (s) => {
  if (!s.includes('麵')) return s;
  let out = s.replace(/麵/g, '面');
  for (const w of NOODLE) out = out.split(w.replace('麵', '面')).join(w);
  return out;
};

export const toTw = (s) => {
  const raw = String(s ?? '');
  if (!raw) return '';
  return fixMian(cn2tw(raw));
};

/** 將 library row 嘅展示文字轉繁體（slug／URL／line name 保持不變） */
export const twRow = (t) => ({
  ...t,
  name: toTw(t.name),
  nameTw: t.nameTw ? toTw(t.nameTw) : t.nameTw,
  synopsis: toTw(t.synopsis),
  genres: Array.isArray(t.genres) ? t.genres.map(toTw) : t.genres,
  region: toTw(t.region),
  status: t.status ? toTw(t.status) : t.status,
  lang: t.lang ? toTw(t.lang) : t.lang,
  quality: t.quality ? toTw(t.quality) : t.quality,
  director: Array.isArray(t.director) ? t.director.map(toTw) : t.director,
  actors: Array.isArray(t.actors) ? t.actors.map(toTw) : t.actors,
  uplog: Array.isArray(t.uplog) ? t.uplog.map((x) => ({ ...x, s: toTw(x.s) })) : t.uplog,
});
