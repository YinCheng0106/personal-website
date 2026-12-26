# 攝影作品發布指南

**目前只供準備。** 首批以 12–24 張為目標，少至一張也可以。只要有一張缺少授權，就先排除該張。合成樣圖、校樣、私人清單和原檔一律留在本機。公開網站不需要 R2 金鑰。

## 1. 站主先核准費用、儲存空間及網域

- [ ] 確認 Cloudflare 帳戶、預算、現有用量與管理權。經核准後才[開通 R2](https://developers.cloudflare.com/r2/get-started/)。在 R2 Object Storage 建立專用 bucket `yincheng-photos`，預設選 **Standard**。確認是空的，關閉 `r2.dev`，不設公開圖檔到期刪除規則。
- [ ] **另准 DNS 與公開讀取**。確認 `yincheng.app` 位於同一帳戶，子網域沒有衝突。在 bucket 的 Settings → Custom Domains → Add 輸入 `photos.yincheng.app`，核對 DNS 變更後連接，等到 Active。核對 TLS 與 HTTPS 直連。這個[自訂網域](https://developers.cloudflare.com/r2/buckets/public-buckets/)會公開物件，私人資料不可放入。
- [ ] 僅對此主機確認 [Browser Cache TTL](https://developers.cloudflare.com/cache/how-to/edge-browser-cache-ttl/) 尊重原始標頭，避免改寫圖片、快取鍵或強制覆寫 TTL。WebP 可被[預設快取](https://developers.cloudflare.com/cache/concepts/default-cache-behavior/)，沒有快取標頭的 404 也可能留存 3 分鐘。先上傳再查網址。建議物件標頭為 `public, max-age=300, s-maxage=3600`，實際命中與保存時間仍須實測。
- [ ] **另准建立憑證**。若使用 S3 工具，進入 R2 → Account Details → API Tokens → Manage，建立只限此 bucket 的 [Object Read & Write](https://developers.cloudflare.com/r2/api/tokens/) 短效權限。獨立查驗來源時另用 Object Read only。公開網址驗證無須金鑰。勿授予 Admin 或整個帳戶的物件權限。
- [ ] 在私人電腦使用 [AWS CLI](https://developers.cloudflare.com/r2/examples/aws/aws-cli/) 的專用設定檔 `yincheng-photos`，區域填 `auto`，將該帳戶的 R2 S3 API 端點設為本機變數 `R2_ENDPOINT`。只在受保護的憑證儲存區設定 Access Key ID 與 Secret Access Key。不要寫入程式庫、網站環境、指令列、CI 或 QA 紀錄。

## 2. 私下選片與逐張確認

用 Bun 1.4.5 和專案鎖定的 Sharp 0.35.6，在專案根目錄執行。使用權限 700、未同步且位於 Git 以外的私人目錄。將 `proof`、`exportDir`、`plan` 分別設為全新的校樣目錄、匯出目錄與清單檔案路徑，三者互不包含。`one`、`two` 是選定的 JPEG 或 PNG 路徑。關閉指令追蹤，避免在共用歷史留下路徑。

```sh
umask 077
bun --no-env-file scripts/photos.ts import "$proof" "$one" "$two"
```

1. 離線開啟 `proof.html`，檢查人物、窗面反射、車牌、地點、場地授權、著作權、期限與公開渠道。保留私人同意紀錄及撤回表。依校樣設定每張的 `id`，有疑慮就執行 `bun --no-env-file scripts/photos.ts reject "$proof" "$id"`。
2. 編輯同名 JSON 的排序與替代文字。只填經核准的圖說、年份、概略地點與器材等[選填欄位](photos.md#private-workflow)。預設保留所有權利。逐字排除座標、序號、精確時間與來源路徑。文字檢查無法判斷所有情境。
3. 執行 `bun --no-env-file scripts/photos.ts prepare "$proof" "$id"`。檢查候選資料與每個 WebP 的構圖、方向、色彩、暗部及細節。用實機確認高 DPR 的清晰度與流量。確定該版本可供網站、CDN 及搜尋索引使用後，手動將完整回條（含 `:website+cdn+index`）設為 `receipt`，逐張執行 `bun --no-env-file scripts/photos.ts approve "$proof" "$id" "$receipt"`。不可自動串接核准。
4. 全批決定後，依序執行下列指令。任一步失敗就停止。保留原檔、私人紀錄及離線備份。若修改排序、文字或影像，重新製作並核准受影響的版本，改用新匯出路徑。

```sh
bun --no-env-file scripts/photos.ts export "$proof" "$exportDir" &&
bun --no-env-file scripts/photos.ts verify "$proof" "$exportDir" &&
bun --no-env-file scripts/photos.ts inventory "$proof" "$exportDir" > "$plan"
```

## 3. 另准指定物件上傳

核對撤回表、回條、`manifestSHA256` 與每個物件。只有 `kind=collection` 可提請核准，`example` 永不外送。以 `manifestBytes` 加上其餘環境變數估算容量，須留在 [Vercel 每次部署合計 64 KB](https://vercel.com/docs/environment-variables) 內。超限就縮小批次或另行審查清單交付方式。**上傳即可能公開，先取得本批授權。**

只取清單中該筆的 `key`，核對檔案 SHA-256、大小及遠端目標。用支援[條件寫入](https://docs.aws.amazon.com/cli/latest/reference/s3api/put-object.html)的 AWS CLI 逐筆執行，禁止整個目錄同步。不要上傳 JSON 或私人目錄。若鍵已存在，停止並核對，避免覆蓋。

```sh
aws --profile yincheng-photos --region auto --endpoint-url "$R2_ENDPOINT" \
  s3api put-object --bucket yincheng-photos --key "$key" \
  --body "$exportDir/$key" --content-type image/webp \
  --cache-control 'public, max-age=300, s-maxage=3600' --if-none-match '*'
```

對每筆 `url` 用不跟隨重新導向的 GET，要求 200、`image/webp`、預期的 Cache-Control、長度與 SHA-256，並比對下載檔與已查驗檔案完全相同。重讀記下 `CF-Cache-Status` 和 `Age`，核對實際快取、缺圖、重試及經核准的撤圖演練。遇到 3xx、404、轉檔或摘要不同就暫停。

## 4. 更新網站、替換與撤回

- **另准正式發布**。只將已核准的 `manifest.json` 原始 UTF-8 內容（含末尾換行）設為伺服器建置與執行環境的 `PHOTOS_MANIFEST`。在 `src/lib/photo-collection.ts` 以相同 SHA-256 設定 `releaseSHA256`。未設定時保持關閉。用正式設定驗證實圖、導覽、檢視器、深層連結、canonical、唯一一筆圖庫 sitemap、RSS、OG 與 CSP。Preview 固定顯示示意圖，不能直接升版。合併與正式部署都要另准。
- **替換**。同一作品用 `bun --no-env-file scripts/photos.ts replace "$proof" "$id" "$replacement" "$newProof"` 建立新批次，保留連結並重新逐張核准。依新摘要產生新鍵，先驗證新檔，再更新清單。不同作品使用新 ID。
- **撤回或移除舊檔須另准**。先登記撤回，阻止舊版回復，移除清單項目與所有相關版本、尺寸。最後一張撤下時一併關閉發布閘門。[刪除來源物件](https://developers.cloudflare.com/r2/objects/delete-objects/)後[逐一清除 CDN 網址](https://developers.cloudflare.com/cache/how-to/purge-cache/purge-by-single-file/)，涵蓋所有別名與快取變體。從 S3、公開網域、舊部署及全新瀏覽器工作階段複查。R2 的[強一致性](https://developers.cloudflare.com/r2/reference/consistency/)不會清除快取，已下載的副本也無法收回。
