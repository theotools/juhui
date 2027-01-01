/**
 * 分類頁 / 首頁的「純前端篩選」。
 *
 * 點解唔用 query / 唔用 SSR：
 *  - 靜態 build 出嚟嘅 grid 已經有齊 24 張卡，篩選只係 show/hide，唔需要再請求
 *  - 保留 SEO（爬蟲照樣見到全部卡片）
 *  - 切換 chip 唔會整頁刷新，體驗同 App 一樣
 *
 * 用法：任何頁面嘅 <script> 內 `import { bindFilters } from '../lib/filters'`，
 * 再喺 HTML 加 `data-filters` 容器 + `.grid` 卡片（PosterCard 已帶 data-* 屬性）。
 */

/** 由容器讀出「當前選中值」：{ type: '全部', region: '华语', ... } */
function stateFrom(container: HTMLElement) {
  const out: Record<string, string> = {};
  container.querySelectorAll<HTMLElement>('[data-facet].on').forEach((b) => {
    const facet = b.dataset.facet ?? '';
    out[facet] = (b.dataset.value ?? b.textContent ?? '').trim();
  });
  return out;
}

const norm = (s: string | undefined | null) => String(s ?? '').toLowerCase();

/** 年份 chip：'2022 及更早' / '全部' 要特別處理 */
function yearHit(chip: string, year: number): boolean {
  if (!chip || chip === '全部') return true;
  if (chip.includes('更早')) {
    const n = Number(chip.replace(/[^\d]/g, ''));
    return Number.isFinite(n) ? year <= n : true;
  }
  return String(year) === chip.replace(/[^\d]/g, '');
}

function cardHit(card: HTMLElement, state: Record<string, string>): boolean {
  for (const [facet, value] of Object.entries(state)) {
    if (!value || value === '全部') continue;

    if (facet === 'type' || facet === 'genre') {
      const genres = norm(card.dataset.genres);
      if (!genres.includes(norm(value))) return false;
    } else if (facet === 'region') {
      // chip 名同 data-region（bucket 值）唔一定 1:1（中国↔华语、日韩 chip 橫跨日本/韩国兩桶）
      const chips: Record<string, string[]> = {
        華語: ['華語'],
        中国: ['華語'],
        中國: ['華語'],
        日本: ['日本', '日韓'],
        韓國: ['韓國', '日韓'],
        日韓: ['日本', '韓國', '日韓'],
        歐美: ['歐美'],
        日韓歐美: ['日本', '韓國', '日韓', '歐美'],
      };
      const want = (chips[value.trim()] ?? [value.trim()]).map((v) => norm(v));
      const region = norm(card.dataset.region);
      // 少數片 region 係 raw 國家名（泰國/印度兜底唔歸類）— 直 including 都試埋
      if (!want.some((w) => region === w || region.includes(w))) return false;
    } else if (facet === 'year') {
      if (!yearHit(value, Number(card.dataset.year) || 0)) return false;
    } else if (facet === 'lang') {
      // 语言 chip：data-lang 空白代表「未標記」— 揀咗具體語言時未標記都出（唔好突然清空）
      const want = norm(value);
      const has = norm(card.dataset.lang);
      if (has && !has.includes(want)) return false;
    } else if (facet === 'quality') {
      if ((card.dataset.quality ?? '') !== value) return false;
    } else if (facet === 'state') {
      // 狀態二元：連載中 = status 未含完結字眼；已完结相反
      const st = norm(card.querySelector('.badge')?.textContent ?? '');
      const isEnd = /完|hd国语|hd國語|hd中字|正片/.test(st);
      if (value === '连载中' && isEnd) return false;
      if (value === '已完结' && !isEnd) return false;
    }
  }
  return true;
}

export function bindFilters(opts: { grid?: string; count?: string; empty?: string } = {}) {
  const container = document.querySelector<HTMLElement>('[data-filters]');
  const grid = document.querySelector<HTMLElement>(opts.grid ?? '.grid');
  if (!container || !grid) return;

  const countEl = opts.count ? document.querySelector<HTMLElement>(opts.count) : null;
  const emptyEl = opts.empty ? document.querySelector<HTMLElement>(opts.empty) : null;

  /** 只揀 grid 直屬嘅海報卡；`.watchbtn.card` 係卡入面嘅按鈕，唔好計埋 */
  const cardsOf = () => [...grid.querySelectorAll<HTMLElement>(':scope > .card')];

  const apply = () => {
    const state = stateFrom(container);
    const cards = cardsOf();

    let n = 0;
    for (const c of cards) {
      const ok = cardHit(c, state);
      c.style.display = ok ? '' : 'none';
      if (ok) n += 1;
    }
    if (countEl) countEl.textContent = String(n);
    if (emptyEl) emptyEl.style.display = n ? 'none' : '';
  };

  // 點 chip：同 facet 一組只留一個 .on（Base.astro 已有全域 handler，呢度只負責篩選）
  container.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement)?.closest<HTMLElement>('[data-facet]');
    if (!b) return;
    const facet = b.dataset.facet ?? '';
    container.querySelectorAll<HTMLElement>(`[data-facet="${facet}"]`).forEach((x) => x.classList.remove('on'));
    b.classList.add('on');
    apply();
  });

  // 排序：最新更新 / 評分最高 / 最多播放（重排 DOM，唔重新 render）
  container.addEventListener('sort', (e) => {
    const key = (e as CustomEvent<string>).detail;
    const cards = cardsOf();
    const num = (c: HTMLElement, k: string) => Number(c.dataset[k]) || 0;

    // 最新更新：真實 updatedAt → 年份 → 評分
    const updated = (c: HTMLElement) => Number(c.dataset.updated) || 0;
    const sorted = cards.sort((a, b) => {
      if (key === '评分最高') return num(b, 'rating') - num(a, 'rating');
      if (key === '最多播放') return num(b, 'views') - num(a, 'views');
      return updated(b) - updated(a) || num(b, 'year') - num(a, 'year') || num(b, 'rating') - num(a, 'rating');
    });
    for (const c of sorted) grid.appendChild(c);
    apply();
  });

  apply();
}
