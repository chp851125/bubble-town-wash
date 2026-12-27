# 泡泡洗城記（bubble-town-wash）

**每次開工先讀 CLAUDE.md，再讀 PROGRESS.md，從未完成的步驟接著做。**

## 工作守則
- 小修改不整檔重寫，只改需要改的地方。
- 對話只回報摘要，不貼整份程式碼。
- 需要決定的事先依判斷執行，原因寫進 PROGRESS.md。要改變畫面風格時例外：先給使用者看樣張。
- 介面文字一律繁體中文（台灣）。

## 零費用限制（必須遵守）
- 不得使用任何付費或需要綁信用卡的服務、API、素材；不使用付費 TURN 或自架伺服器。
- repo 必須是 public，只用 GitHub Pages 與標準 GitHub-hosted runner。
- 某功能只能靠付費解決時，停下來問使用者。
- 不代為註冊帳號，任何金鑰都不得 commit 進 repo。

## Git 流程（每一步都要完整執行）
1. 從最新 main 開分支 `feature/步驟名`。
2. 分小段 commit。
3. `npm test` 與 `npm run build` 通過。
4. push → `gh pr create` → `gh pr merge --merge --delete-branch`。
5. 切回 main、pull、刪除本地分支，再做下一步。

禁止把所有步驟併成一次推送。最後本地與遠端只留 main。每步完成後在該步的分支內更新 PROGRESS.md。

## 技術
- Phaser 3（鎖定 3.x，npm latest 已是 4.x，不要升級）、TypeScript、Vite、Vitest、Trystero（預設 Nostr 策略）。
- 2D 俯視；鏡頭平穩跟隨，不旋轉、不縮放、不震動。禁止 3D 與第一人稱。
- 圖形與音效全部由程式產生，不下載素材。
- 畫風（使用者選定）：G 日系動畫背景風，自然陽光與冷色陰影、同色系細描邊、細緻的磚瓦與植被。角色是簡單小人，四位玩家只用顏色區分，不做動物或 Q 版大頭。背景要豐富有細節，不可簡陋。新美術一律沿用。
- Vite base 為 `/bubble-town-wash/`，push 到 main 後由 GitHub Actions 部署到 Pages。
- 房主為權威端（進度、金幣、解鎖）。平時只傳角色位置與噴水筆觸；中途加入或重連時由房主傳一次壓縮後的狀態。
- 房號是 roomId，密碼用 Trystero 的 password，appId 固定 `bubble-town-wash`，人數上限 4。
- 遊戲邏輯與畫面分開：邏輯不得 import Phaser 或碰 DOM，並要有測試。
- 清洗速度、面積等數值集中在一個設定檔。

## 儲存規則
- 長期設定（`btw-name`、`btw-muted`、`btw-spray`）只放 cookie，7 天過期；真正進入城鎮遊玩時才把已存在的重新起算 7 天，只打開網頁不續期。
- cookie 一律經由 `src/ui/cookie.ts` 讀寫，其他檔案不直接碰 `document.cookie`。新增設定時把 key 加進該檔的 `KEYS`。
- 房間、進度、分頁識別碼與 TURN 設定（`btw-host`、`btw-save`、`btw-room`、`btw-client`、`btw-turn`）只放 sessionStorage。憑證與大筆資料不得放 cookie。
- 不使用 localStorage；只有 `cookie.ts` 為了搬移與清除舊資料可以碰。

## 指令
- `npm run dev`：本機開發
- `npm test`：單元測試
- `npm run build`：型別檢查與打包
- `npm run preview`：預覽打包結果
