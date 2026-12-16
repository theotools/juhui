# DMCA / 版權投訴應變紀錄

> 記錄每一單針對 juhuitv.app 嘅版權投訴／下架通知 — 未來投訴多咗就可以見趨勢（邊間出品方最進取、集中咩類型、
> 要唔要策略性收埋成個 label）。一單一段落，新唔起舊。

## 應變 SOP（收到新版權投訴時照住做）

1. **記錄**：本檔案加一節（格式跟下面現有條目：日期／來源渠道／claimant／受影響 URL）
2. **查片**：`node` 揾返 slug → 睇 `source` 欄位知來自邊個採集源
3. **評估動作層級**：
   - Google 搜尋層移除（WNC 通知）→ 通常唔使郁，照上線；只記錄＋觀察
   - Cloudflare hosting 層 DMCA（email 收到轉發信，有限時回應）→ 必須處理：
     a. `/admin` 後台或 `overrides.json` 將該 slug `hidden: true`
     b. build + deploy（長尾 Function 頁都會 404）
     c. 回信版權方確認下架完成
4. **門檻指標**：30 日內累積 >10 單、或同一出品方重複出手 ≥3 單 → 開會（即係同老細傾）決定策略性收埋嗰批內容
5. 千祈唔好自動做嘢：「File An Appeal 反通知」會公開個人資料＋承擔法律責任，冇用戶拍板唔好撳

---

## 條目

### #1 — 2026-12-15 · GSC WNC-594600 · Google 搜尋層移除

- **渠通**：Google Search Console message（type WNC），非 hosting 層動作
- **Claimant 主張**：自稱短劇《再睁眼，姜太太她不忍了》中國大陸以外地區版權獨家被許可人，話冇授權任何第三方分發
- **受影響 URL**（得 1 條）：
  - `/watch/再睁眼-姜太太她不忍了-2026/`
- **Lumen 紀錄**：<https://lumendatabase.org/notices/105548720>（幾星期後先出街，到時拎 claimant 全名補記）
- **Reference ID**：`5-7130000042317-0439383205`
- **我哋動作**：無（站內頁面照常 200 上線；播放源經 wujin/huya/hongniu/jinying/baofeng 多源聚合）
- **觀察跟進**：3–4 星期後查 Lumen 睇 claimant 身份；留意有冇下一封 CF 層信
