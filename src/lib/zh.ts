/**
 * 簡 ↔ 繁 轉換（用 OpenCC 詞庫，唔使 server / 第三方 API）
 *
 * 為咩唔自己寫對照表：一對多嘅字（干/乾/幹、后/後、发/發/髮…）自己寫好易錯，
 * 而且「方向」唔可以靠反轉表 ——「線路」唔可以變「線街」。
 * OpenCC 係詞庫級轉換，`cn2t` / `t2cn` 兩邊都有正式表。
 *
 * 體積：cn2t + t2cn 大約 1.2 MB（gzip 後 ~350 KB）→ 改成 dynamic import，
 * 唔會拖慢首屏；只有真正需要轉換（預設繁體 boot／撳簡繁掣／搜尋）才下載。
 */
type Conv = (text: string) => string;
let cn2tw: Conv | null = null;
let tw2cn: Conv | null = null;
let initPromise: Promise<void> | null = null;

/** 第一次用到才動態載入 OpenCC（全部 caller 共用同一個 promise） */
export function initZh(): Promise<void> {
  if (cn2tw && tw2cn) return Promise.resolve();
  if (!initPromise) {
    initPromise = import('opencc-js')
      .then(({ Converter }) => {
        cn2tw = Converter({ from: 'cn', to: 'tw' }) as unknown as Conv;
        tw2cn = Converter({ from: 'tw', to: 'cn' }) as unknown as Conv;
      })
      .catch(() => {
        initPromise = null;
      });
  }
  return initPromise;
}

export type Lang = 'cn' | 'tw';

/**
 * OpenCC 嘅已知陷阱：「面」單字（唔係詞組）會變「麵」，
 * 所以「泥面人」會變「泥麵人」。我哋預設改返做「面」，
 * 只保留真正食得嘅麵食詞。
 */
const NOODLE = [
  '麵條', '麵包', '麵粉', '泡麵', '拉麵', '方便麵', '炒麵', '麵館', '麵糰', '麵團',
  '麵筋', '麵食', '麵線', '麵點', '麵攤', '麵糊', '乾麵', '湯麵', '涼麵', '拌麵',
  '刀削麵', '牛肉麵', '義大利麵', '陽春麵', '麵條兒',
];

export const fixMian = (s: string) => {
  if (!s.includes('麵')) return s;
  let out = s.replace(/麵/g, '面');
  for (const w of NOODLE) out = out.split(w.replace('麵', '面')).join(w);
  return out;
};

/** 詞庫級簡繁轉換（已修正「面／麵」）；未 init 前會原樣返回，caller 可先 await initZh() */
export const convert = (text: string, lang: Lang): string => {
  if (lang === 'tw') return cn2tw ? fixMian(cn2tw(text)) : text;
  return tw2cn ? tw2cn(text) : text;
};

const original = new WeakMap<Text, string>();
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE']);

/** 走一次 DOM 所有 text node：首次記住原文，之後切幾多次都還原到 */
export async function applyLang(lang: Lang) {
  if (typeof document === 'undefined') return;
  await initZh();

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);

  for (const node of nodes) {
    const parent = node.parentElement;
    if (!parent || SKIP.has(parent.tagName) || parent.closest('[data-no-lang]')) continue;

    if (!original.has(node)) original.set(node, node.nodeValue ?? '');
    const src = original.get(node)!;

    // 片名用片庫嘅官方繁體譯名（data-tw），唔好靠機器轉
    const official = parent.closest<HTMLElement>('[data-tw]')?.getAttribute('data-tw') ?? '';
    const next = lang === 'tw' && official ? official : convert(src, lang);

    if (node.nodeValue !== next) node.nodeValue = next;
  }

  // title / aria-label / placeholder 都跟住轉（記住原始值，避免二次轉換）
  document.querySelectorAll<HTMLElement>('[title], [aria-label], [placeholder]').forEach((el) => {
    for (const attr of ['title', 'aria-label', 'placeholder'] as const) {
      const cur = el.getAttribute(attr);
      if (cur == null) continue;
      const key = `data-orig-${attr}`;
      if (!el.hasAttribute(key)) el.setAttribute(key, cur);
      el.setAttribute(attr, convert(el.getAttribute(key)!, lang));
    }
  });

  document.documentElement.dataset.lang = lang;
  document.documentElement.lang = lang === 'tw' ? 'zh-Hant' : 'zh-Hans';
}

/** 預設港式繁體（HK/TW/MY 定位）；只有用戶明確揀咗簡體才用 cn */
export const storedLang = (): Lang => {
  try {
    return localStorage.getItem('juhui_lang') === 'cn' ? 'cn' : 'tw';
  } catch {
    return 'tw';
  }
};

export const setLang = async (lang: Lang): Promise<void> => {
  try {
    localStorage.setItem('juhui_lang', lang);
  } catch {}
  await applyLang(lang);
};
