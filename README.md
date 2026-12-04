# 夢靈圖鑑（Daydream Cat Codex）

用 React + Vite 做的《白日夢貓》夢靈圖鑑瀏覽器：卡片網格、稀有度／屬性／種族／職業篩選、搜尋、一般／閃光切換，點開可看數值、等級試算與技能。

## 本專案不包含任何遊戲素材

怪物圖片、名稱、數值與技能文字都屬於遊戲開發者，**不放在這個 repo 裡**。
圖鑑資料由 `tools/extract_codex.py` 從**你自己安裝的遊戲檔**在本機產生到 `public/codex/`（已列入 `.gitignore`，不會進到這個 repo）。

`npm run deploy` 會把建置結果（**包含**上述素材）發布到 GitHub Pages 的 `gh-pages` 分支；請確認你有權公開這些素材再執行。

## 使用方式

需要 Node.js 18+、Python 3（含 Pillow）。

```bash
npm install
npm run extract            # 預設讀 D:\steam\steamapps\common\Daydream Cat DreamSpirits Idle Adventure\DaydreamCat.pck
# 或：python tools/extract_codex.py "你的路徑\DaydreamCat.pck"
npm run dev                # 開發模式，瀏覽器開 http://localhost:5173
npm run deploy             # 建置並發布到 GitHub Pages
```
