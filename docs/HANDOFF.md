# vn-bhxh-lump 專案交接

## 專案定位與地區標記
- **產品名稱**：VN BHXH Lump-Sum Calc（中文：越南一次領回社保試算；越文：Tính BHXH một lần）
- **Slug / Repo**：`vn-bhxh-lump` / `peterkuo/vn-bhxh-lump`（待 GH 發布員統一建倉）
- **地區分類**：**(A) 類硬法規／硬格式地區限定 App**，ISO 3166-1 alpha-2 地區代碼：**`VN`**（公開清單 `webApps` 標記 `data-region="VN"`）。
- **語系政策**：產品內文 UI 支援 `[vi, en]`（首選語系不支援時自動回退 `en`）；`tools/directory-names.json` 已填齊全 18 語系簡短名稱並附越南地區標示。
- **目前版本**：`v001 · Beta`（`version.js` 為 `v001`，頁首純文字低調顯示 `v001 · Beta by TaiOne`）。

## 預覽編號、圖示與離線單檔
- 執行 `node tools/icons.mjs` 產生客製幾何 PNG 圖示（180/192/512）、`node tools/prepare-preview.mjs` 確認 `v001` 並建置 `offline.html`。
- `offline.html` 為單檔零 CDN 離線包，僅保留 `#moreApps`（`https://peterkuo.github.io/webApps/`）與 `#feedback`（`https://peterkuo.github.io/webApps/feedback/`）精確白名單連結，含完整 MIT License。
- `#share` 位於「？」彈窗頂端（依 R053 純個人試算工具分流），主頁保持極簡 80/20。

## 本機預覽與測試指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```
共用庫品質閘門：
```sh
node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs vn-bhxh-lump --strict
node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs vn-bhxh-lump
```

## GitHub 儲存庫、Pages 與公開目錄狀態
- **目前狀態**：已完成本機開發、全數驗收與乾淨本機 `git commit`（分支 `main`），**待 GH 發布員統一建倉、推送、啟用 Pages 與投遞 `directory-queue`**。
- **預期公開網址**：`https://peterkuo.github.io/vn-bhxh-lump/`（`main` `/` 根目錄部署，HTTPS 強制，公開清單需帶 `data-region="VN"` 與 `Beta` 標籤）。
- **Local 測試清單**：已透過 `node C:\projects\webApp\webapp-kit\tools\catalog.mjs --add vn-bhxh-lump "VN BHXH Lump-Sum Calc"` 登記。

## 已測項目與結果
- `node tools/icons.mjs`：PASS
- `node tools/prepare-preview.mjs`：PASS（`v001`，產出零 CDN `offline.html`）
- `node --test tools/verify.mjs`：PASS（覆蓋 `calc.js` 2014 前 1.5×／2014 起 2.0×、2014 前畸零月順延進位、1–6 月=0.5 年 / 7–11 月=1 年、未滿 1 年 22% 上限 2× MBQTL、2025/2026 官方 CPI 係數、`[vi, en]` 語系回退、18 語 `directory-names.json`、離線白名單與 SW 一致性）
- `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs vn-bhxh-lump --strict`：PASS（0 error, 0 warn）
- `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs vn-bhxh-lump`：PASS（5/5 gates，於 `concurrency-gate.mjs` 保護下執行並立即釋放槽位）

## 免責與法規常數依據
- 主畫面結果區與「？」說明頁均明示「僅供本機試算參考，非正式法律／稅務／財務意見」。
- 法規常數依據：
  - 越南《社會保險法》（Luật BHXH số 41/2024/QH15，2025/07/01 生效）第 70 條第 3 款與第 5 條第 6 款（2014 年前每年 1.5 個月、2014 年起每年 2.0 個月、2014 年前畸零月轉入 2014 年起計算、1–6 月進位 0.5 年、7–11 月進位 1 年、未滿 1 年按實繳 22% 且不超過 2 個月 MBQTL）。
  - 2026 年度薪資物價調整係數（Hệ số trượt giá）：越南社會保險局 Công văn 340/BHXH-CSXH（依 Nghị định 158/2025/NĐ-CP & 159/2025/NĐ-CP）。
  - 2025 年度薪資物價調整係數：Thông tư 01/2025/TT-BLĐTBXH。

## 已知限制與下一步
- 本試算以標準強制／自願社保通用 CPI 調整表為基準（1995 年前 1995–2026 完整表），不含國家對自願社保之預算補助扣除或特定行業早退條件判定。
- 待 GH 發布員統一建倉、推送、啟用 Pages 並投遞 `directory-queue`（標註 `data-region="VN"`）。
- 待轉正（移除 `Beta` 標記）前須補齊全 18 語系 UI 評估與 5 角色黑盒假人驗貨（Persona QA）。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-27T02:52:46.135Z
- **GitHub 儲存庫**：https://github.com/peterkuo/vn-bhxh-lump（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/vn-bhxh-lump/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs vn-bhxh-lump --sync --queue` 投遞至 `webApps` 待合批收錄。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。

## v003 本機候選增量

phase6 wave5 VN-BHXH-LUMP-P2-001 無效月薪被舊值取代 local_candidate。Chrome 網頁、離線與邊界恢復證據見 _codex-review/lifecycle-20261229/phase6/wave5/T4/vn-bhxh-lump.json。保留既有工作，未提交、發布或獨立驗收。

## 本機交接

phase9 T4 v003 本機靜態增量。0 錯誤、5 警告 → 0 錯誤、2 警告。LAW_META、複核期限缺完整適用起訖、原始複核日及官方依據，兩項保留待查。 Chrome 桌機與手機尺寸、網頁與離線證據見 _codex-review/lifecycle-20261229/phase9/T4/vn-bhxh-lump.json。未提交、發布或獨立驗收。

## v003 A 軌 `calculator-kit` 同位取代完成紀錄（2027-01-01）
- **版號**：`v003 · Beta`（保留 `origin/main` `v002` 之正常進版，含 v003 本機既有 `<html data-region="VN">`、`#language` 移入 `<dialog>`、`--top-gap: 12px` 等增量）。
- **R0 雙核**：`check-law-spec.mjs vn-bhxh-lump --require-r0-verified` 通過（`R0-VERIFIED`，2 筆官方來源、5 筆獨立核對案例、2 筆日誌）。
- **架構換代（零功能閹割）**：
  - 依 `docs/LAW-SPEC.md` 建立 `tools/calculator-kit/descriptor.json`（含 `LAW_META`、`reviewDue: 2027-01-15`、Law 41/2024/QH15 確定性 BigInt DAG、`avgIndexedSalaryVnd` 上限 50 億 VND 覆蓋 5 億 × 5.81 CPI）與 `tools/oracles/index.json`（10 筆獨立 Oracle＋5 筆 R230 探針）。
  - 編譯產出 `calc-kit.js`、`calc-descriptor.js` 與單倉獨立 `tools/calculator-kit/runtime/*.mjs`、`tools/batch-profile.json`、`tools/batch-probes.mjs`、`calculator-kit.lock.json`。
  - `calc.js` 轉為單一引擎轉接層：多段投保區間 CPI 係數改採整數百分位（`CPI_TABLES_X100`）＋ `BigInt` 零浮點誤差加總，核心法定公式直呼 `CalculatorKit.createCalculatorEngine(CalculatorDescriptor)`；保留全部既有匯出 API、`vn-bhxh-lump.state.v1` 與 `#fragment` 相容性。
  - 原生修復 `VN-BHXH-LUMP-P2-001`（取代 v003 暫態 capture-phase hack）：無效薪資草稿保留於輸入框不跳回舊值、顯示越／英就地錯誤訊息、原子撤回所有衍生結果至 `—` 並停用 `#copySummary`；另於薪資欄旁新增即時格式化提示（如 `4.500.000 ₫`）、預設範例顯示低調 `Sample` / `Mẫu` 標籤、`#undoBtn` 補齊 44×44px 熱區。
- **Parity Matrix（13 項）**：全部 `preserved` 或 `improved`，零功能刪除。
- **驗收結果**：
  - 三方對拍（舊引擎 × 新引擎 × 獨立 Oracle）：**2,200 / 2,200 一致**（6,600 次性質不變量檢查、0 退步、0 未決差異）。
  - 變形測試（區間順序對調）：**50 / 50 通過**。
  - 突變測試：**18 / 18 攔截**（M01–M14＋BHXH 專屬 MB01–MB04）。
  - 遷移與回退演練：`vn-bhxh-lump.state.v1` 無損雙向（N→N+M→回退→N+M+1→再升級）＋損毀 JSON／未來 `schemaVersion` 不覆寫保護通過。
  - `node --test tools/verify.mjs`：**20 / 20 PASS**。
  - `verify-calc-app.mjs vn-bhxh-lump --require-law-spec --smoke`：**PASS**（10 Oracle、5 R230、0 error / 0 warn、8/8 smoke gates）。
  - 雙端截圖（`1280×800`、`390×844` 含越文、無效草稿 `-1` 撤回與回復、Help 彈窗）：零溢位、零 `< 44px` 控制項、零外部請求，評審團 2.1 自評 **94.4 / 100**（0 P0 / 0 P1）。
- **待協調事項**：本對話僅處理 `vn-bhxh-lump`，未修改 `webapp-kit/regional-inventory.json`，請總控端視需要同步登記換代完成狀態。
