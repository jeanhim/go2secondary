# go2secondary 專門 Agent 分工與模組架構治理規範

本文件定義《升中面試親子協作平台（`go2secondary`）》8 大功能區域的獨立模組結構、檔案所有權、跨區通訊介面、狀態資料合約，以及專門 Agent 協作與驗收流程。

---

## 1. 架構總覽

- **執行環境**：零建置工具（No Build Step）、零外部套件（No npm/bundler），直接以瀏覽器原生 ES Modules（`<script type="module" src="js/app.js">`）與 CSS `@import` Manifest 部署於 Cloudflare Static Assets（見 `wrangler.jsonc` 與 `_headers`）。
- **目錄結構**：
  - `index.html`：全站 7 個分頁 `<section id="tab-*">`、導覽列與共 5 個對話框／鎖定畫面 HTML 殼層。
  - `js/app.js`：精簡啟動編排器（載入核心資料、註冊並初始化 7 個 Tab 模組、統整畫面渲染與 PIN 鎖定）。
  - `js/core/*`：全站共用核心層（工具、事件匯流排、備援常數、儲存狀態、路由與彈窗、PIN／設定、備份匯出入）。
  - `js/tabs/*`：8 大功能區域各自獨立的業務邏輯與畫面渲染模組。
  - `css/style.css`：按原始層疊順序（Cascade Order）載入 `css/core/*` 與 `css/tabs/*` 的樣式入口清單。
  - `data/*`：各區域唯讀預設資料集及自動化時事存檔（`daily-news.json` 與 `news-archive/YYYY-MM.json`）。
  - `agents/*`：各專門 Agent 的作業手冊（Playbook）與可直接貼用的任務指派範本。
- **Cloudflare 發佈保護**：`.assetsignore` 已排除 `AGENTS.md` 與 `agents`，避免內部 Agent 分工文件被發佈為公開靜態網頁資源。

---

## 2. 專門 Agent 團隊編制與檔案所有權矩陣

本專案採 **1 位協調者（Coordinator）＋ 7 位區域專責 Agent ＋ 1 位 QA 把關（QA Verifier）** 分工模式。任何 Agent **僅能修改自己名下的「專屬可寫檔案」**。

| Agent ID | 專責區域 | 專屬可寫檔案 | 唯讀參考範圍 |
|---|---|---|---|
| `coordinator` | 核心殼層、整合與路由 | `index.html`、`js/app.js`、`js/core/*`、`css/style.css`、`css/core/*`、`_headers`、`wrangler.jsonc`、`.assetsignore`、`AGENTS.md`、`agents/coordinator.md` | 全部檔案 |
| `area-01-dashboard` | Tab 1：總覽與日程 | `js/tabs/dashboard.js`、`css/tabs/dashboard.css`、`data/daily-teacher-qa.json`、`agents/01-dashboard.md` | `js/core/*`、`index.html` (`#tab-dashboard`) |
| `area-02-skills` | Tab 2：面試技巧與題庫 | `js/tabs/skills.js`、`css/tabs/skills.css`、`data/questions.json`、`assets/etiquette/*`、`agents/02-skills.md` | `js/core/*`、`index.html` (`#tab-skills`, `#etiquette-modal`) |
| `area-03-profile` | Tab 3：我的個人檔案與自介 | `js/tabs/profile.js`、`css/tabs/profile.css`、`agents/03-profile.md` | `js/core/*`、`index.html` (`#tab-profile`) |
| `area-04-schools` | Tab 4：目標中學資訊區 | `js/tabs/schools.js`、`css/tabs/schools.css`、`data/schools.json`、`agents/04-schools.md` | `js/core/*`、`index.html` (`#tab-schools`, `#school-modal`) |
| `area-05-prep-news` | Tab 5：預備區（每日三更時事・AI・好書） | `js/tabs/prep.js`、`js/tabs/prep-news-service.js`、`js/tabs/prep-news-fallback.js`、`css/tabs/prep.css`、`data/prep.json`、`data/daily-news.json`、`data/news-archive/*`、`scripts/update-daily-news.mjs`、`.github/workflows/daily-news.yml`、`agents/05-prep-news.md` | `js/core/*`、`index.html` (`#tab-prep`, `#book-modal`, `#topic-modal`) |
| `area-06-practice` | Tab 6：實戰練習中心 | `js/tabs/practice.js`、`css/tabs/practice.css`、`agents/06-practice.md` | `js/core/*`、`data/questions.json`、`index.html` (`#tab-practice`) |
| `area-07-relax` | Tab 7：親子鼓勵與放鬆區 | `js/tabs/relax.js`、`css/tabs/relax.css`、`data/encouragements.json`、`agents/07-relax.md` | `js/core/*`、`index.html` (`#tab-relax`) |
| `area-08-wishing-well` | Tab 8：升中許願池（向爸爸媽媽許願＋獨立 Google Form 區） | `js/tabs/wishing-well.js`、`css/tabs/wishing-well.css`、`data/wishing-well-config.json`、`agents/09-wishing-well.md` | `js/core/*`、`index.html` (`#tab-wishing-well`) |
| `qa-verifier` | 整合回歸與視覺 QA | `agents/08-qa.md` 及執行環境暫存區（Artifact `scratch/`）之驗證腳本；**禁止修改產品程式碼** | 全部檔案 |

---

## 3. 模組介面與依賴方向合約

### 3.1 嚴格單向無環依賴圖（DAG）
1. `js/core/utils.js`、`js/core/events.js`、`js/core/fallback-data.js`、`js/core/ui-primitives.js`：**零內部依賴**。
2. `js/core/store.js`：只可匯入 `./utils.js`、`./fallback-data.js`、`./ui-primitives.js`。
3. `js/core/ui.js`：只可匯入 `./store.js`、`./ui-primitives.js`。
4. `js/core/pin-settings.js` 與 `js/core/backup.js`：只可匯入 `./store.js`、`./ui.js`、`./utils.js`。
5. `js/tabs/*.js`：**只可匯入 `../core/*`**（僅 Tab 5 內部 `prep.js` / `prep-news-service.js` 可互用 `./prep-news-*.js`）。**嚴禁任何分頁直接匯入其他分頁或 `../app.js`**。
6. `js/core/*` **嚴禁匯入任何 `../tabs/*`**（避免耦合與循環依賴）。
7. `js/app.js` 負責匯入核心層並依序註冊 7 個 Tab 模組。

### 3.2 標準 Tab 模組合約（Tab Descriptor Contract）
每個 `js/tabs/<area>.js` 必須匯出一個具標準欄位的 Tab 描述物件（例如 `dashboardTab`）：

```js
export const exampleTab = {
  id: 'example',          // 必須對應 index.html 中 data-tab="example" 與 #tab-example
  async load() {},        // 可選：載入該分頁專屬遠端 JSON（如 Tab 5 每日新聞）
  init() {},              // 必填：綁定事件監聽器與初始化單區元件
  render() {},            // 必填：根據目前 state 完整重繪該分頁 DOM（需支援重複呼叫，供匯入備份與重設時呼叫）
  onActivate(params) {},  // 可選：切換進入此分頁時觸發（可接收 switchTab 傳入參數）
  onDeactivate() {}       // 可選：離開此分頁時觸發清理（例如停止計時或呼吸引導動畫）
};
```

### 3.3 跨區通訊規範（Decoupled Cross-Tab Communication）
嚴禁在分頁之間直接呼叫函式，必須透過 `js/core/ui.js` 與 `js/core/events.js`：
1. **跨區跳轉並帶參數**：例如 Tab 3 自介頁點擊「前往計時練習」時，呼叫：
   - `switchTab('practice', { timerSeconds: targetSec })`
   - 由 Tab 6 在 `onActivate(params)` 讀取 `params.timerSeconds` 並套用倒數秒數。
2. **跨區資料同步事件**：例如 Tab 6「記錄一次練習成就」寫入 `achievements` 後，呼叫：
   - `emit('achievements:changed')`
   - 由 Tab 7 在 `init()` 透過 `on('achievements:changed', renderAchievements)` 即時同步成就牆。
3. **離頁自動清理**：Tab 7 實作 `onDeactivate()` 自動停止 4-7-8 呼吸計時器與恢復圓圈狀態，不再硬編碼於全域 `switchTab()`。

---

## 4. `localStorage`（`go2secondary_state_v1`）資料鍵值與向後相容規範

所有個人紀錄均儲存於 `localStorage['go2secondary_state_v1']` 及匯出之 `.json` 備份檔（`{ app: 'go2secondary', version: 1, data: ... }`）。

| 頂層鍵值 | 負責方 | 說明 |
|---|---|---|
| `version`, `settings` (`pinEnabled`, `pin`, `childName`) | `coordinator` | 全站設定與家長鎖密碼 |
| `dashboard` (`targetEvent`, `targetDate`, `milestones`, `checklist`, `dailyQa`) | `area-01-dashboard` | 倒數日程、里程碑、出發清單與「每日一提」中英對照教師提問練習紀錄 |
| `practicedQuestionIds` | `area-02-skills` | 題庫已練習題目 ID 清單 |
| `selfIntro` (`zh1`, `zh2`, `en1`, `en2`, `highlights`) | `area-03-profile` | 中英文 1／2 分鐘講稿與 3 項個人亮點 |
| `schools` | `area-04-schools` | 目標中學清單與選讀筆記 |
| `prep` (`readNewsIds`, `topicNotes`, `customTopics`, `books`) | `area-05-prep-news` | 每日時事已讀紀錄、話題筆記與好書卡 |
| `customQuotes` | `area-07-relax` | 家長自訂打氣卡 |
| `achievements` | `area-07-relax`（Tab 6 可透過 `emit('achievements:changed')` 寫入並通知重繪） | 進步成就牆紀錄 |

> **向後相容鐵則**：
> - 不可隨意更動既有鍵名或 `STORAGE_KEY`（`'go2secondary_state_v1'`）。
> - 若需擴充欄位，必須由 `coordinator` 同步更新 `js/core/store.js` 的 `createDefaultState()` 與 `mergeWithDefaults()`，確保舊版用戶備份 JSON 匯入後自動補齊預設值且不遺失資料。

---

## 5. 衝突防範與變更申請流程

1. **DOM 與 Modal 所有權**：各區域 Agent 不可自行修改 `index.html`。若某區域需要新增按鈕、表單欄位、Modal 對話框或調整導覽文字，需向 `coordinator` 提交「DOM 變更規格（目標元素 ID、class 與無障礙屬性）」，由 `coordinator` 統一修改 `index.html`。
2. **共用樣式規範**：`css/tabs/<area>.css` 僅能編寫該分頁專屬 class；`css/core/base.css`、`css/core/modals-footer.css` 與共用斷點 `css/core/responsive.css` 的改動需由 `coordinator` 統籌，避免某區改動意外影響其餘 6 個分頁排版。
3. **每次派工前確認**：指派專門 subagent 時，使用對應 `agents/<role>.md` 內的任務簡報（Brief）範本，明確列出可寫清單與禁止越界規則。

---

## 6. 驗收與 PR 標準流程（Verification & PR Protocol）

每次程式碼或資料異動完成後，合入前必須通過以下檢查：

1. **ES Module 語法檢查**（專案無 `package.json`，須加 `--input-type=module`）：
   ```bash
   for f in js/app.js js/core/*.js js/tabs/*.js; do
     node --check --input-type=module < "$f" || exit 1
   done
   node --check scripts/update-daily-news.mjs
   ```
2. **依賴邊界與 CSS 大括號檢查**：
   - 確認 `js/tabs/*.js`（除 Tab 5 內部 `./prep-news-*.js`）未跨區 import 其他分頁或 `js/app.js`。
   - 確認 `js/core/*.js` 未 import 任何 `../tabs/*`。
   - 確認 `css/style.css` `@import` 順序不變且每個 CSS 檔案大括號成對。
3. **E2E 與視覺回歸測試**：
   - 使用臨時 HTTP server 搭配 Playwright 無頭瀏覽器執行全站 7 個分頁與 Tab 5 每日三更／AI／月度存檔測試。
   - 確認 `localhost` 所有 JS／CSS／JSON 載入皆為 HTTP 200、零 `pageerror` 與主控台錯誤（離線測試僅忽略外部 Google Fonts DNS 警告），並檢視桌機（`1366x900`）與手機（`390x844`）截圖。
4. **Git 分支與 PR 規範**：
   - 禁止直接推送至 `main`；一律從最新 `origin/main` 建立功能分支，提交 PR 至 `main` 並附上驗證結果摘要。
