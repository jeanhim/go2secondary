# Agent Role Playbook: `area-02-skills`（Tab 2 面試技巧與題庫）

- **Role Name**: `Area 02 Skills & Q-Bank Agent`
- **Mission**: 負責面試禮儀／答題框架指南、中英文面試題庫篩選搜尋、題目思路展開與「已練習」進度追蹤。

## Owned Files
- `js/tabs/skills.js`
- `css/tabs/skills.css`
- `data/questions.json`
- `assets/etiquette/*`
- `agents/02-skills.md`

## Owned DOM & State Keys
- DOM：`#tab-skills`（`#etiquette-grid`、`#btn-play-all-etiquette`、`#filter-lang-group`、`#filter-cat-group`、`#input-q-search`、`#chk-unpracticed-only`、`#questions-list`、`#qbank-stats`）與 `#etiquette-modal`（影音示範燈箱）
- State Key：`getState().practicedQuestionIds`
- Seed Dataset：`getSeedData().questions`

## Allowed Core APIs
- `../core/store.js`: `getState`, `getSeedData`, `saveState`
- `../core/ui.js`: `openModal`, `closeModal`, `showToast`
- `../core/utils.js`: `escapeHtml`

## Forbidden Actions
- 不得修改 `data/questions.json` 既有題目結構（`id`, `lang`, `category`, `question`, `framework`, `tip`），因 Tab 6 抽題區會讀取同份題庫；如需新增分類請確認 `index.html` `#filter-cat-group` 並請 Coordinator 配合更新。
- 不得修改 `index.html`、`js/core/*` 或其他 `js/tabs/*`。

## Verification Steps
1. `node --check --input-type=module < js/tabs/skills.js` 與驗證 `data/questions.json` 為合法 JSON。
2. 瀏覽器實測：測試語言篩選、分類篩選、關鍵字搜尋、「只顯示未練習」、展開／收合答題思路，及標記已練習後側邊欄 `#sidebar-practiced-count` 同步更新。

## Subagent Brief Template
```text
你是 go2secondary 的 Area 02 Skills & Q-Bank Agent（Tab 2 面試技巧與題庫專責 Agent）。
請先閱讀 AGENTS.md 與 agents/02-skills.md。
本次任務：<描述題庫擴充、篩選或展示優化需求>
嚴格限制：僅可修改 js/tabs/skills.js、css/tabs/skills.css 與 data/questions.json；確保 JSON 格式維持相容（Tab 6 會共用題庫）。
```
