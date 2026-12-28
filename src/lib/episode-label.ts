/**
 * 集數標籤正規化（screenshot 式「20261227期 / 特別加更」）
 *
 * macCMS 嘅 vod_play_url 每集本身有 label；sync 已經存落 episodes[].label，
 * 但舊 UI 只出 n。呢度只做「顯示用」正規化，唔改片庫 schema、唔使重新 sync。
 */
export interface EpisodeDisplay {
  n: number;
  /** 按鈕主標：普通劇集係 "35"；綜藝日期係 "20261227期"；期數係 "第10期" */
  main: string;
  /** 可選附註：特別加更／上／下／最夯美食特輯… */
  note?: string;
  /** 完整顯示（Player 頂部、title/aria）：第35集、20261227期（特別加更）… */
  full: string;
  /** 需要佔兩格（日期／附註／長主標） */
  wide: boolean;
}

type EpisodeLike = { n: number; label?: string };
type LineLike = { episodes?: EpisodeLike[] };

const cleanSpace = (s: string) => s.replace(/\s+/g, ' ').trim();

function cleanNote(raw: string): string {
  let x = cleanSpace(String(raw ?? ''));
  x = x.replace(/^[\s\-–—:：|·,，]+/, '').replace(/[\s\-–—:：|·,，]+$/, '');
  for (let i = 0; i < 3; i++) {
    if (/^[\(（\[【].*[\)）\]】]$/.test(x)) x = x.slice(1, -1).trim();
    else break;
  }
  if (!x) return '';
  return x.length > 40 ? `${x.slice(0, 39)}…` : x;
}

function validYmd(y: string, m: string, d: string): boolean {
  const yy = Number(y);
  const mm = Number(m);
  const dd = Number(d);
  return yy >= 1900 && yy <= 2100 && mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31;
}

/** 將一條 macCMS label 轉成 UI 用主標＋附註 */
export function displayEpisode(raw: string | undefined, n: number, kind = ''): EpisodeDisplay {
  const unit = kind === 'variety' ? '期' : '集';
  const base = `第${n}${unit}`;
  const label = cleanSpace(String(raw ?? ''));
  if (!label) return { n, main: String(n), full: base, wide: false };

  // 綜藝日期：第20261227期 / 20261227 / 20261227(最夯美食特輯) / 2026-12-27
  const dm = label.match(/^第?\s*(\d{4})[-/.]?(\d{2})[-/.]?(\d{2})\s*期?\s*(.*)$/);
  if (dm && validYmd(dm[1], dm[2], dm[3])) {
    const date = `${dm[1]}${dm[2]}${dm[3]}期`;
    const note = cleanNote(dm[4]);
    const full = note ? `${date}（${note}）` : date;
    return { n, main: date, ...(note ? { note } : {}), full, wide: true };
  }

  // 韓綜集數：E512.260103 / E512-260103
  const em = label.match(/^[Ee](\d{1,4})[.\-_\s]+(\d{2})(\d{2})(\d{2})\s*(.*)$/);
  if (em) {
    const date = `20${em[2]}-${em[3]}-${em[4]}`;
    const extra = cleanNote(em[5]);
    const note = cleanNote(extra ? `${date} ${extra}` : date);
    return { n, main: `E${em[1]}`, note, full: `E${em[1]}（${note}）`, wide: true };
  }

  // 第10期 / 第10期上 / 第10期（特別加更）
  const pm = label.match(/^第?\s*(\d{1,4})\s*期\s*(.*)$/);
  if (pm) {
    const main = `第${pm[1]}期`;
    const note = cleanNote(pm[2]);
    const full = note ? `${main}（${note}）` : main;
    return { n, main, ...(note ? { note } : {}), full, wide: true };
  }

  // 第35集 / 第35集（特別加更）→ 主標保留數字，附註另起一行
  const jm = label.match(/^第?\s*(\d{1,5})\s*[集话話回]\s*(.*)$/);
  if (jm) {
    const main = jm[1];
    const note = cleanNote(jm[2]);
    const full = note ? `第${main}集（${note}）` : `第${main}集`;
    return { n, main, ...(note ? { note } : {}), full, wide: !!note };
  }

  // 1(超清) / 1080P(高清SDR) 呢類版本 label
  const bm = label.match(/^(\d{1,5})\s*[\(（\[【]\s*(.+?)\s*[\)）\]】]\s*$/);
  if (bm) {
    const main = bm[1];
    const note = cleanNote(bm[2]);
    return { n, main, ...(note ? { note } : {}), full: `第${main}集（${note}）`, wide: true };
  }

  // 單純數字
  if (/^\d{1,5}$/.test(label)) {
    return { n, main: label, full: `第${label}集`, wide: false };
  }

  // 數字開頭＋空格／冒號附註
  const nm = label.match(/^(\d{1,5})[\s:：\-]+(.+)$/);
  if (nm) {
    const main = nm[1];
    const note = cleanNote(nm[2]);
    return { n, main, ...(note ? { note } : {}), full: `第${main}集（${note}）`, wide: true };
  }

  // 描述式 label（例如「宇宙夫妇→…」）或電影版本（HD中字）→ 用原 label 做附註
  const note = cleanNote(label);
  const main = kind === 'variety' ? `第${n}期` : String(n);
  return { n, main, ...(note ? { note } : {}), full: note ? `${base}（${note}）` : base, wide: true };
}

/** 由所有線路砌 n→display；標籤優先揀 label 最齊嘅線，避免某條線冇 label 蓋過齊嘅線 */
export function buildEpisodeDisplays(lines: LineLike[], kind = '', maxN = 0): Record<number, EpisodeDisplay> {
  const ranked = lines
    .map((line) => {
      const eps = line.episodes ?? [];
      return { eps, labelled: eps.filter((e) => String(e.label ?? '').trim()).length, total: eps.length };
    })
    .sort((a, b) => b.labelled - a.labelled || b.total - a.total);

  const rawByN = new Map<number, string>();
  for (const { eps } of ranked) {
    for (const e of eps) {
      if (!rawByN.has(e.n) && String(e.label ?? '').trim()) rawByN.set(e.n, String(e.label));
    }
  }

  const out: Record<number, EpisodeDisplay> = {};
  for (let n = 1; n <= maxN; n++) out[n] = displayEpisode(rawByN.get(n), n, kind);
  return out;
}

/** 壓縮成俾 client script 用嘅 JSON：{ "139": ["20261219期","","20261219期",1] } */
export function packEpisodeMeta(displays: Record<number, EpisodeDisplay>): Record<string, [string, string, string, 0 | 1]> {
  const out: Record<string, [string, string, string, 0 | 1]> = {};
  for (const [k, d] of Object.entries(displays)) {
    // 同舊 UI 一樣嘅普通集數唔使傳，client fallback 返 n
    if (d.main === String(d.n) && !d.note) continue;
    out[k] = [d.main, d.note ?? '', d.full, d.wide ? 1 : 0];
  }
  return out;
}
