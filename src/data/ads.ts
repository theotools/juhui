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
 * 版位策略（2026-12-09 定，2026-12-19 M0 更新）：
 *   homeTop     首頁 hero 下面 — 只放自家圖片 banner（唔加第三方 JS，唔影響 LCP）
 *   watchSide   播放頁側欄 — VPN（睇片時眼角見到、長駐、唔騷擾）
 *   watchSide2  播放頁側欄第二張 — 第二間 VPN，做 A/B（兩張會一齊出）
 *   watchBelow  播放頁選集下面 — 大陸 CPA／App 下載類（睇完片先見到）
 *
 * 每個 link 一定要帶 utm_campaign=<slot>，否則 CPA 後台分唔清邊個位賺。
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

/** 統一加 UTM：CPA 後台／聯盟報表靠呢個分版位，唔加就白做 A/B */
const utm = (link: string, slot: string) =>
  `${link}${link.includes('?') ? '&' : '?'}utm_source=juhui&utm_medium=${slot === 'homeTop' ? 'banner' : 'card'}&utm_campaign=${slot}`;

const NORDVPN_URL = 'https://go.nordvpn.net/aff_c?offer_id=15&aff_id=162924&url_id=22500';

/** 播放頁卡頓／全部線路失敗時顯示嘅 VPN 情境提示（Player.astro 動態插入） */
export const vpnHintOffer = {
  link: utm(NORDVPN_URL, 'vpnHint'),
  label: 'NordVPN — 睇劇卡頓時嘅贊助建議',
  title: '片源卡？試下 VPN',
  desc: '跨境睇劇網絡唔穩？NordVPN 限時 75% 折扣，30 日退款保證。',
  cta: '睇 NordVPN',
};

export const ads: {
  homeTop: Ad[];
  watchSide: Ad[];
  watchSide2: Ad[];
  watchBelow: Ad[];
} = {
  // 首頁 hero 下：自家圖片 banner（用自家 SVG，唔使外站、唔使改 CSP、唔使第三方 JS）
  // ⚠️ 有客租就換走呢張；換做 <img src="/img/ext?u=..."> 一樣得（AdSlot 會自動代理）
  homeTop: [
    {
      kind: 'banner',
      img: '/ad-slot.svg',
      link: '/advertise',
      label: '劇匯版位招租 — 4 個版位，靜態卡，零彈窗零插播',
      till: '2027-03-31',
    },
  ],
  // 播放頁側欄：NordVPN（跨境睇劇場景天然合拍：外國劇源要翻牆、私隱、防 ISP 限速）
  watchSide: [
    {
      kind: 'card',
      link: utm(NORDVPN_URL, 'watchSide'),
      label: 'NordVPN — 加密上網，跨境睇劇唔卡頓',
      title: '睇劇唔卡頓，上網要加密',
      desc: 'NordVPN 6 機同用，跨境劇源直連，限時 75% 折扣。30 日退款保證。',
      cta: '攞 75% 折扣',
    },
  ],
  // 側欄第二張：同一 NordVPN affiliate，不同角度／UTM 做 A/B（所有外連都係真 affiliate，唔再放自家招租卡）
  watchSide2: [
    {
      kind: 'card',
      link: utm(NORDVPN_URL, 'watchSide2'),
      label: 'NordVPN — 6 部裝置同用，30 日退款保證',
      title: '多部裝置都要 VPN？',
      desc: 'NordVPN 一個帳戶 6 部裝置同用，手機、平板、電腦一齊加密；30 日內唔啱可以退款。',
      cta: '睇 NordVPN 優惠',
    },
  ],
  // 播放頁選集下面：同一 affiliate，主打追完劇都安心（有真 CPA link 時換走呢張）
  watchBelow: [
    {
      kind: 'card',
      link: utm(NORDVPN_URL, 'watchBelow'),
      label: 'NordVPN — 睇完劇都保護上網私隱',
      title: '追完劇，順便保護上網私隱',
      desc: '免登入睇劇都要保護上網私隱；NordVPN 加密連線，限時 75% 折扣，30 日退款保證。',
      cta: '攞 NordVPN 75% 折扣',
    },
  ],
};

/** 過濾到期廣告 + 空位直接 return null（版面唔會留白） */
export const liveAds = (slot: Ad[]): Ad[] =>
  slot.filter((a) => a.link && (a.kind === 'card' ? a.title : a.img) && (!a.till || a.till >= new Date().toISOString().slice(0, 10)));
