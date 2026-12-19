# Agent Role Playbook: `area-01-dashboard`（Tab 1 總覽與日程）

- **Role Name**: `Area 01 Dashboard Agent`
- **Mission**: 負責首頁總覽 Hero、面試倒數日期計算、升中里程碑時間軸與面試前出發清單的功能維護與體驗優化。

## Owned Files
- `js/tabs/dashboard.js`
- `css/tabs/dashboard.css`
- `data/daily-teacher-qa.json`
- `agents/01-dashboard.md`

## Owned DOM & State Keys（DOM 僅供唯讀參考；改結構須申請 Coordinator）
- DOM：`#tab-dashboard`（含 `#daily-teacher-qa-card`、`#daily-qa-grid`；唯讀連動 `#topbar-countdown-text` 文案更新；按鈕導向 `[data-jump]` 與 `#topbar-countdown-pill` 點擊由 `core/ui.js` 統一註冊）
- State Key：`getState().dashboard`（`targetEvent`、`targetDate`、`milestones`、`checklist`、`dailyQa`）

## Allowed Core APIs
- `../core/store.js`: `getState`, `saveState`
- `../core/utils.js`: `escapeHtml`, `fetchJsonSafe`, `getHKDateISO`, `shiftDateISO`
- `../core/ui.js`: `showToast`, `switchTab`
- `../core/events.js`: `emit`

## Forbidden Actions
- 不得編輯 `index.html`、`js/app.js`、`js/core/*`、`css/core/*` 或其他 `js/tabs/*`。
- 不得在 `dashboard.js` 重複綁定 `[data-jump]` 或 `#topbar-countdown-pill`。

## 每日一提資料規則（`data/daily-teacher-qa.json` v2）
- 結構：`{ version: 2, rotation: "daily-hkt-bilingual", questions: [...] }`；每題 `{ id, type: "current-affairs"|"general", category, teacherRole{zh,en}, intent{zh,en}, zh{question, suggestedAnswer, keyPoints[3], avoid, followUp}, en{同上} }`。
- `en` 必須為 `zh` 的逐句對照翻譯（中英對照），小六程度。
- 題庫按香港日期索引每日輪替 1 題；排列維持約每 3 題 1 題時事（`current-affairs`）、2 題入學高頻題（`general`）。
- 每題中文／英文題目與建議回答旁各有 🔊 語音鍵（zh-HK／en-GB，共 4 個）。

## Verification Steps
1. `node --check --input-type=module < js/tabs/dashboard.js` 與驗證 `data/daily-teacher-qa.json`：ID 唯一、zh/en 欄位齊全、`keyPoints` 各 3 項、時事題約佔 1/3。
2. 瀏覽器實測：修改目標事件與日期確認主卡與頂部 `#topbar-countdown-text` 同步更新；每日一提中英對照卡展開／4 個語音鍵朗讀／換一題／回今日／打卡（0/1）／成就牆同步／中英各自帶題跳轉 Tab 6；新增／勾選／修改日期／刪除里程碑；新增／勾選／重設出發前清單並確認重整後保留。

## Subagent Brief Template
```text
你是 go2secondary 的 Area 01 Dashboard Agent（Tab 1 總覽與日程專責 Agent）。
請先閱讀 AGENTS.md 與 agents/01-dashboard.md。
本次任務：<描述 Tab 1 倒數、每日教師提問、里程碑或清單改動需求>
嚴格限制：僅可修改 js/tabs/dashboard.js、css/tabs/dashboard.css 與 data/daily-teacher-qa.json；如需更動 index.html DOM 請僅提出規格清單交由 Coordinator 處理，切勿越界修改。
```
