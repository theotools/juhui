/**
 * 廣告位設定 — config 驅動，唔用任何第三方廣告網絡（無追蹤、無彈窗）
 * =========================================================================
 *
 * 點樣用：
 *   - 每個 slot（版位）留空陣列 `[]` → 嗰個位完全唔 render（真・零廣告）
 *   - 填資料 → 自動出現喺對應版位
 *   - 廣告係「自售」性質：你自己搵贊助商（網店 / 代購 / App 推廣），
 *     講好月費同橫額圖，填落度就得，唔使改 code
 *
 * 欄位說明：
 *   img     橫額圖 URL（建議 16:9 或 1200x300）
 *   link    撳出去嘅網址（要 https://）
 *   label   無障礙標籤同 fallback 文字
 *   till    可選：到期日（YYYY-MM-DD），過咗自動唔顯示 — 免得廣告過期都唔知
 *
 * 建議賣位（對應下面 slot key）：
 *   homeTop     首頁 hero 下面（最貴，月費定價）
 *   watchSide   播放頁側欄（相關推薦上面，長駐）
 *   watchBelow  播放頁選集下面（適合 App 下載類）
 */
interface Ad {
  img: string;
  link: string;
  label: string;
  till?: string;
}

export const ads: { homeTop: Ad[]; watchSide: Ad[]; watchBelow: Ad[] } = {
  homeTop: [],
  watchSide: [],
  watchBelow: [],
};

/** 過濾到期廣告 + 空位直接 return null（版面唔會留白） */
export const liveAds = (slot: Ad[]): Ad[] =>
  slot.filter((a) => a.img && a.link && (!a.till || a.till >= new Date().toISOString().slice(0, 10)));
