/**
 * Build-time 簡→繁（香港繁體）轉換，用嚟 SSR 直接輸出繁體 HTML／meta，
 * 唔使靠瀏覽器 JS 才轉（Googlebot／AI crawler 見到嘅都係繁體）。
 * 同 src/lib/zh.ts 用同一個 OpenCC cn→tw 詞庫＋「面／麵」修正。
 */
import { Converter } from 'opencc-js';

const cn2tw = Converter({ from: 'cn', to: 'tw' }) as unknown as (text: string) => string;

const NOODLE = [
  '麵條', '麵包', '麵粉', '泡麵', '拉麵', '方便麵', '炒麵', '麵館', '麵糰', '麵團',
  '麵筋', '麵食', '麵線', '麵點', '麵攤', '麵糊', '乾麵', '湯麵', '涼麵', '拌麵',
  '刀削麵', '牛肉麵', '義大利麵', '陽春麵', '麵條兒',
];

const fixMian = (s: string) => {
  if (!s.includes('麵')) return s;
  let out = s.replace(/麵/g, '面');
  for (const w of NOODLE) out = out.split(w.replace('麵', '面')).join(w);
  return out;
};

export const toTw = (s: unknown): string => {
  const raw = String(s ?? '');
  if (!raw) return '';
  return fixMian(cn2tw(raw));
};
