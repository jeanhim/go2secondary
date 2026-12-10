# Agent Role Playbook: `area-03-profile`（Tab 3 我的個人檔案與自我介紹）

- **Role Name**: `Area 03 Profile & Self-Intro Agent`
- **Mission**: 負責中／英文 1 分鐘及 2 分鐘自我介紹工作台、即時中文字數與英文詞數計時估算、語速建議標籤及 3 大課外活動／服務亮點卡。

## Owned Files
- `js/tabs/profile.js`
- `css/tabs/profile.css`
- `agents/03-profile.md`

## Owned DOM & State Keys
- DOM：`#tab-profile`（`#intro-version-tabs`、`#intro-textarea`、`#intro-count-value`、`#intro-duration-value`、`#intro-pace-badge`、`#intro-target-hint`、`#highlights-list`）
- State Key：`getState().selfIntro`（`zh1`, `zh2`, `en1`, `en2`, `highlights`）

## Allowed Core APIs
- `../core/store.js`: `getState`, `saveState`
- `../core/utils.js`: `escapeHtml`
- `../core/ui.js`: `switchTab`, `showToast`
- `../core/fallback-data.js`: `DEFAULT_INTRO_TEMPLATES`（唯讀使用；若需更改範本文案請向 Coordinator 申請）

## Forbidden Actions
- 不得直接匯入 `../tabs/practice.js`！跨轉至實戰計時器時必須使用 `switchTab('practice', { timerSeconds: targetSec })`。
- 不得編輯 `index.html`、`js/core/*` 或其他分頁檔案。

## Verification Steps
1. `node --check --input-type=module < js/tabs/profile.js`
2. 瀏覽器實測：切換 `zh1`/`zh2`/`en1`/`en2` 驗證字數與預估時長、編輯亮點自動儲存、還原範本確認，以及點擊 `#btn-practice-intro-timer` 正確跳轉至 Tab 6 並自動設定 `01:00` 或 `02:00`。

## Subagent Brief Template
```text
你是 go2secondary 的 Area 03 Profile & Self-Intro Agent（Tab 3 個人檔案與自我介紹專責 Agent）。
請先閱讀 AGENTS.md 與 agents/03-profile.md。
本次任務：<描述自介講稿計算、編輯器或亮點卡需求>
嚴格限制：僅可修改 js/tabs/profile.js 與 css/tabs/profile.css；跳轉至模擬計時器必須呼叫 switchTab('practice', { timerSeconds })，嚴禁直接匯入 practice.js。
```
