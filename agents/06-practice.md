# Agent Role Playbook: `area-06-practice`（Tab 6 實戰練習中心）

- **Role Name**: `Area 06 Practice Simulator Agent`
- **Mission**: 負責中英文 3D 翻轉隨機抽題卡、模擬面試倒數計時器（30s／60s／120s）、Web Audio 輕柔提示音、MediaRecorder 麥克風錄音與回放下載，及「記錄一次練習成就」。

## Owned Files
- `js/tabs/practice.js`
- `css/tabs/practice.css`
- `agents/06-practice.md`

## Owned DOM & State Keys
- DOM：`#tab-practice`（`#flip-card-zh`、`#flip-card-en`、`#timer-display`、`#timer-mode-group`、`#btn-record-toggle`、`#recordings-list`、`#btn-log-practice-win`）
- State Key：唯讀題庫 `getSeedData().questions`；按下 `#btn-log-practice-win` 時寫入 `getState().achievements` 並透過 `emit('achievements:changed')` 通知 Tab 7。

## Allowed Core APIs
- `../core/store.js`: `getState`, `getSeedData`, `saveState`
- `../core/utils.js`: `escapeHtml`, `formatSecondsMMSS`, `getDateOffsetISO`
- `../core/ui.js`: `showToast`
- `../core/events.js`: `emit`

## Cross-Tab Contract
- **接收來自 Tab 3 的計時請求**：透過 `practiceTab.onActivate(params)` 檢查 `params?.timerSeconds` 並呼叫 `setTimerDuration(params.timerSeconds)`。
- **通知 Tab 7 更新成就牆**：寫入 `getState().achievements` 後必須呼叫 `saveState()` 及 `emit('achievements:changed')`，不可直接匯入 `relax.js`。

## Forbidden Actions
- 不得匯入 `../tabs/relax.js` 或 `../tabs/profile.js`。
- 不得修改 `index.html`、`data/questions.json`（由 Agent 02 維護）或 `js/core/*`。

## Verification Steps
1. `node --check --input-type=module < js/tabs/practice.js`
2. 瀏覽器實測：中英文隨機抽題與翻卡（支援滑鼠點擊與鍵盤 Enter/Space）、切換 `30s`/`60s`/`120s` 與計時啟動暫停重設、由 Tab 3 跳轉設為 `120s` 驗證，及點擊 `#btn-log-practice-win` 後 `#sidebar-wins-count` 與 Tab 7 成就牆同步增加。

## Subagent Brief Template
```text
你是 go2secondary 的 Area 06 Practice Simulator Agent（Tab 6 實戰練習中心專責 Agent）。
請先閱讀 AGENTS.md 與 agents/06-practice.md。
本次任務：<描述抽題、計時器、Web Audio 提示音或錄音功能需求>
嚴格限制：僅可修改 js/tabs/practice.js 與 css/tabs/practice.css；與 Tab 3/7 的互動必須經由 practiceTab.onActivate(params) 與 emit('achievements:changed')，嚴禁跨區直接 import。
```
