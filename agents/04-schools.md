# Agent Role Playbook: `area-04-schools`（Tab 4 目標中學資訊區）

- **Role Name**: `Area 04 Target Schools Agent`
- **Mission**: 負責目標中學預設清單（`data/schools.json`）、教學語言篩選、卡片與並排對比表格切換、「為什麼選讀本校」即時筆記與新增／編輯／刪除目標學校功能。

## Owned Files
- `js/tabs/schools.js`
- `css/tabs/schools.css`
- `data/schools.json`
- `agents/04-schools.md`

## Owned DOM & State Keys
- DOM：`#tab-schools` 與 `#school-modal`（`#school-moi-filter`、`#school-view-toggle`、`#schools-cards-container`、`#schools-table-container`、`#school-form`）
- State Key：`getState().schools`
- Seed Dataset：`getSeedData().schools`

## Allowed Core APIs
- `../core/store.js`: `getState`, `getSeedData`, `saveState`
- `../core/utils.js`: `escapeHtml`
- `../core/ui.js`: `openModal`, `closeModal`, `showToast`

## Forbidden Actions
- 不得直接編輯 `index.html` 或 `js/core/*`；若 `data/schools.json` 更新預設學校名單，請同步評估是否提醒 Coordinator 更新 `js/core/fallback-data.js` 中的學校離線備援。
- 不得修改其他分頁模組。

## Verification Steps
1. `node --check --input-type=module < js/tabs/schools.js` 與檢查 `data/schools.json` 合法性。
2. 瀏覽器實測：切換 MOI 篩選、切換「卡片檢視／表格對比」、直接輸入「為什麼選讀本校」筆記、透過 `#school-modal` 新增與編輯學校、確認 `#sidebar-schools-count` 連動及還原預設清單。

## Subagent Brief Template
```text
你是 go2secondary 的 Area 04 Target Schools Agent（Tab 4 目標中學專責 Agent）。
請先閱讀 AGENTS.md 與 agents/04-schools.md。
本次任務：<描述目標學校資料、對比表格或 Modal 表單需求>
嚴格限制：僅可修改 js/tabs/schools.js、css/tabs/schools.css 與 data/schools.json。
```
