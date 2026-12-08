/**
 * 廣告位設定 — config 驅動，唔用任何第三方廣告網絡（無追蹤、無彈窗）
 * =========================================================================
 *
 * 點樣用：
 *   - 每個 slot（版位）留空陣列 `[]` → 嗰個位完全唔 render（真・零廣告）
 *   - 填資料 → 自動出現喺對應版位
 *   - 兩種廣告形態：
 *       img  有橫額圖（banner）→ 照圖 render
 *       text 文字卡（title/desc/cta）→ 香檳金主題卡，同站風格一致
 *     兩樣都填 → 文字卡優先（banner 會蓋過文字卡？唔會 — 只 render 一種，文字卡先）
 *
 * 欄位說明：
 *   kind    'banner'（圖）| 'card'（文字卡，預設）
 *   img     banner 圖 URL（16:9 或 1200x300 最好）
 *   link    撳出去嘅網址（要 https://；affiliate link 直接貼）
 *   label   無障礙標籤
 *   title   文字卡大標（card 用）
 *   desc    文字卡描述一行（card 用）
 *   cta     文字卡按鈕文字，例如「攞 75% 折扣」（card 用）
 *   till    可選：到期日（YYYY-MM-DD），過咗自動唔顯示
 *
 * 版位策略（2026-12-09 定）：
 *   homeTop     首頁 hero 下面 — 保持乾淨做品牌，暫時唔賣
 *   watchSide   播放頁側欄最頂 — VPN 類（睇片時眼角見到、長駐、唔騷擾）
 *   watchBelow  播放頁選集下面 — 大陸 CPA／App 下載類（睇完片先見到）
 */
interface Ad {
  kind?: 'banner' | 'card';
  img?: string;
  link: string;
  label: string;
  title?: string;
  desc?: string;
  cta?: string;
  till?: string;
}

export const ads: { homeTop: Ad[]; watchSide: Ad[]; watchBelow: Ad[] } = {
  // 首頁保持乾淨 — 品牌位，暫時唔放廣告
  homeTop: [],
  // 播放頁側欄：NordVPN（跨境睇劇場景天然合拍：外國劇源要翻牆、私隱、防 ISP 限速）
  watchSide: [
    {
      kind: 'card',
      link: 'https://go.nordvpn.net/aff_c?offer_id=15&aff_id=162924&url_id=22500',
      label: 'NordVPN — 加密上網，跨境睇劇唔卡頓',
      title: '睇劇唔卡頓，上網要加密',
      desc: 'NordVPN 6 機同用，跨境劇源直連，限時 75% 折扣。30 日退款保證。',
      cta: '攞 75% 折扣',
    },
  ],
  // 播放頁下面：大陸 CPA（匯成）— 等用戶拎 link 後填
  watchBelow: [],
};

/** 過濾到期廣告 + 空位直接 return null（版面唔會留白） */
export const liveAds = (slot: Ad[]): Ad[] =>
  slot.filter((a) => a.link && (a.kind === 'card' ? a.title : a.img) && (!a.till || a.till >= new Date().toISOString().slice(0, 10)));
