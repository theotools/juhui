# iKanPP official top-50 fallback pilot

> 由 2026-12-30 開始，每週一由 OpenCode automation 喺本地（住宅 IP）跑一次，結果追加去 `history.jsonl`。連續 4 週後再決定要唔要接入 fallback。
> 手動備用：`.github/workflows/ikanpp-pilot.yml`（workflow_dispatch）。⚠️ GitHub runner datacenter IP 會被 iKanPP fortress 當 scanner（`scanner_rejected`），只做覆蓋率檢查會得 0，所以唔用 GitHub schedule 做正式量測。

## 取樣

- 來源：`src/data/generated/library.json`（JUHUI 片庫）
- 條件：有播放線路、`year >= 今年-2`（2024+），按 `views` 由高至低取 top 50。
- 只用 iKanPP 公開 `GET /api/lines?name=...&year=...&kind=...`；`official:*` 線先計。

## 每週量度

1. **覆蓋率**：`/api/lines` 有結果（matched）／有至少一條 `official:*`（officialCovered）。
2. **解流成功率**：`POST /__fortress/play-session` 拎 session 後 `GET /api/play?...` 回 200 有簽名 URL。
3. **速度**：簽名 CDN URL 請求 `Range: bytes=0-2097151`（2 MiB），記 TTFB、total ms、KB/s（取中位數同平均）。
4. **成本**：pilot 只做 client 直連官方簽名 CDN，估算邊緣成本 US$0；未計 proxy／轉碼／維護成本。
5. 每套片最多抽 2 條 official 線量度，其餘只計覆蓋率。

## 2026-12-30 baseline（top 50）

- matched：50/50（100%）
- official 覆蓋：33/50（66%），official 線合共 128 條（有覆蓋片平均 3.88 條）
- official 解流：44/53（83%）
- 2 MiB 樣本成功率：44/53（83%）
- 解流延遲 p50：1,305 ms；TTFB p50：297 ms；速度 p50：1,200 KB/s
- 估算成本：US$0（direct signed CDN；未計開發／營運）

## 備註

- Node fetch 會俾 iKanPP Cloudflare WAF 403，所以 script 用 Playwright Chromium 喺站內同源 fetch。
- 呢個試點針對 2024+ 熱門片；舊片／冷門片 official 覆蓋會低好多，唔好直接外推全庫。
