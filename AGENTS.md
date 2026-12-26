# vn-bhxh-lump 專案規則

此為獨立的 GitHub Pages Web App。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文溝通。

- 每次施工先依共用開工流程檢查規範更新，再按順序查本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`、`docs/RIGHTS.md` 和 Git 工作區。
- 每次交付內容修改後先核對 `origin/main`，第一次預覽前執行 `node tools/prepare-preview.mjs` 準備版號並建置單檔，再跑 `node --test tools/verify.mjs` 確認離線檔與來源同步。用 `node tools/preview.mjs` 預覽。

## 本專案特有規範與地區豁免（VN / (A) 類硬地區限定）

- **地區分類**：本專案屬於 `webapp-kit/languages.md` 定義之 **(A) 類硬法規／硬格式地區限定 App**，地區代碼（ISO 3166-1 alpha-2）為 **`VN`**（Vietnam），公開清單 `webApps` 標記為 `data-region="VN"`。
- **介面語系政策（Beta 期）**：依 `languages.md` 與本次開發規格，產品內文 UI 支援目標國母語（`vi`）與英文（`en`），其餘首選語系自動回退至 `en`；`tools/directory-names.json` 已填齊全 18 語系簡短名稱並註明適用越南（VN / Vietnam）。轉正式版前再依規範評估是否補齊全 18 語系 UI。
- **目前版號狀態**：首版標記為 `v001 · Beta`（`version.js` 為 `v001`，頁首純文字低調顯示 `v001 · Beta by TaiOne`）。
- **免責與雙導流底線**：主畫面結果區與「？」說明頁須清楚標示「僅供本機試算參考，非正式法律／稅務／財務意見」及 2025–2026 官方常數來源（越南《社會保險法》41/2024/QH15、2026 年 Công văn 340/BHXH-CSXH 與 2025 年 Thông tư 01/2025/TT-BLĐTBXH）。「？」頂端置放分享鍵（`#share`），「？」底部保留 `#moreApps` 與 `#feedback`。
