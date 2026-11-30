/**
 * 直播頻道清單（/live）
 *
 * ⚠️ 下面幾條係**示範流**（公開測試流），證明播放器行得到。
 * 換真嘅直播源：加一個 object 就得，格式係標準 HLS (.m3u8)：
 *
 *   { id: 'rthk31', name: '港台電視 31', cat: '本地', logo: '', url: 'https://xxx/master.m3u8' }
 *
 * 常見來源：
 *  - 電視台官方網頁播放器抓出嚟嘅 .m3u8（版權許可範圍內）
 *  - iptv-org 公開清單（https://github.com/iptv-org/iptv）揀合適地區／類別
 *    ⚠️ iptv-org 有啲頻道涉及版權，上之前自己確認，站內只做代理唔做轉播。
 */
export interface Channel {
  id: string;
  name: string;
  /** 分類 chip：本地 / 香港 / 台灣 / 中國 / 體育 / 新聞… */
  cat: string;
  /** logo 圖址，留空就顯示首字方塊 */
  logo?: string;
  url: string;
}

export const LIVE_CATS = ['全部', '示範'];

export const channels: Channel[] = [
  {
    id: 'demo-big-buck',
    name: '示範台 · Big Buck Bunny',
    cat: '示範',
    url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
  },
  {
    id: 'demo-tears',
    name: '示範台 · Tears of Steel',
    cat: '示範',
    url: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',
  },
];

export const byCat = (cat: string) => (cat === '全部' ? channels : channels.filter((c) => c.cat === cat));
export const byId = (id: string) => channels.find((c) => c.id === id);
