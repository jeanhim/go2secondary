# Agent Role Playbook: `area-08-wishing-well`（Tab 8 許願池）

- **Role Name**: `Area 08 Wishing Pool Agent`
- **Mission**: 負責《升中許願池》本機儲存版本之雙類別願望管理（① 向天父祈禱期盼升上心儀中學、② 向爸爸媽媽許願加入有關此網站的升中資訊）、投願星光漣漪動畫、聖經勉勵金句輪播、願望篩選排序、阿們／同求計數、實現狀態切換，以及透過 **Google Form `formResponse` 背景直傳（附離線／未設定表單降級）＋「📋 複製給爸爸媽媽」＋「✉️ 電郵給爸爸媽媽」（`jacqhim@gmail.com`）** 轉交網站爸爸媽媽。

## Owned Files
- `js/tabs/wishing-well.js`
- `css/tabs/wishing-well.css`
- `data/wishing-well-config.json`
- `agents/09-wishing-well.md`

## Owned DOM & State Keys
- DOM：`#tab-wishing-well`（`#wish-ripple-stage`、`#wish-verse-text`、`#btn-wish-next-verse`、`#wish-cat-prayer`、`#wish-cat-admin`、`#wish-form`、`#wish-school-select`、`#wish-school-custom-wrap`、`#wish-topic-select`、`#wish-filter-group`、`#wish-search-input`、`#wish-sort-select`、`#wishes-grid`）
- **State Key**：`getState().wishingWell`（`{ wishes: [...] }`，每則含 `submode`、`interviewMeta`、`achievementLogged`、`submittedToAdminAt`）；點擊真題回報卡片「🌟 記進成就牆」時寫入 `getState().achievements` 並發送 `emit('achievements:changed')`
- Read-only Cross-Area State：`getState().schools`（用於動態同步心儀中學與真題回報下拉選單）、`getState().settings.childName`（用於預設署名提示）
- Config File：`data/wishing-well-config.json`（由 `wishingWellTab.load()` 載入：`adminEmail`、`formFallbackUrl`、`formResponseUrl`、`formPrefillUrl`、`fields.{infoTopic,content,author,createdAt}`）

## Allowed Core APIs
- `../core/store.js`: `getState`, `saveState`
- `../core/utils.js`: `escapeHtml`, `fetchJsonSafe`, `getDateOffsetISO`, `safeHttpUrl`
- `../core/ui.js`: `showToast`
- `../core/events.js`: `emit`

## Cross-Tab Contract
- 不得直接匯入 `schools.js` 或其他任何分頁模組；心儀中學清單一律透過 `getState().schools` 於 `render()` 與 `onActivate()` 動態讀取更新。
- 支援 `onActivate({ category: 'admin_info', adminSubmode: 'interview_report', schoolName })` 接收 Tab 4 跳轉參數並自動帶入中學。
- 真題回報卡片寫入成就牆後透過 `emit('achievements:changed')` 通知 Tab 7 即時更新。
- 離開 `wishing-well` 分頁時由 `wishingWellTab.onDeactivate()` 清理尚未結束的漣漪動畫計時器與 DOM 節點。

## Forbidden Actions
- 不得修改 `index.html`、`js/core/*` 或其他 `js/tabs/*`。
- 所有使用者輸入文字（署名、中學名稱、分類、內容）插入 HTML 前必須經過 `escapeHtml()`；外連 URL 必須經過 `safeHttpUrl()` 驗證。

## Verification Steps
1. `node --check --input-type=module < js/tabs/wishing-well.js`、`data/wishing-well-config.json` 合法性與 CSS 大括號成對檢查。
2. 瀏覽器實測：切換兩大願望類別、從目標中學選單及自訂中學提交祈禱、驗證 `mailto:jacqhim@gmail.com`、模擬已設定 `formResponseUrl` + `entry.*` ID 之背景直傳並鎖定「✅ 已提交給爸爸媽媽（日期）」且跨 reload 保留、模擬斷線失敗可重試、未設定 `entry.*` 時安全複製並開啟 `formFallbackUrl`、點按阿們／同求、標記已應允／已加入、篩選／搜尋／排序與 XSS 跳脫。

## Subagent Brief Template
```text
你是 go2secondary 的 Area 08 Wishing Pool Agent（Tab 8 許願池專責 Agent）。
請先閱讀 AGENTS.md 與 agents/09-wishing-well.md。
本次任務：<描述許願池雙類別願望、祈禱金句、Google Form 背景直傳或電郵轉交需求>
嚴格限制：僅可修改 js/tabs/wishing-well.js、css/tabs/wishing-well.css、data/wishing-well-config.json 與 agents/09-wishing-well.md；嚴禁跨分頁 import，所有動態文字必須經過 escapeHtml()。
```
