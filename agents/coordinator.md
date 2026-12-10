# Agent Role Playbook: `coordinator`（架構協調者與核心殼層負責人）

- **Role Name**: `Architecture Coordinator`
- **Mission**: 維護全站 HTML 殼層、核心狀態與事件基礎設施、樣式總入口、跨分頁整合與 PR 發佈把關，協調 7 位區域 Agent 零衝突協作。

## Owned Files（僅限以下檔案）
- `index.html`
- `js/app.js`
- `js/core/utils.js`
- `js/core/events.js`
- `js/core/ui-primitives.js`
- `js/core/fallback-data.js`
- `js/core/store.js`
- `js/core/ui.js`
- `js/core/pin-settings.js`
- `js/core/backup.js`
- `css/style.css`
- `css/core/base.css`
- `css/core/modals-footer.css`
- `css/core/responsive.css`
- `_headers`、`wrangler.jsonc`、`.assetsignore`、`AGENTS.md`、`agents/coordinator.md`

## Owned DOM / State Keys
- DOM：`.sidebar`、`.mobile-tabs`、`.topbar`、`#offline-fallback-banner`、`footer.app-footer`、`#pin-overlay`、`#settings-modal`、`#toast-container`
- `localStorage`：`version`、`settings`（`pinEnabled`、`pin`、`childName`），以及 `mergeWithDefaults()`／`createDefaultState()` 的整體相容性結構。

## Core Responsibilities
1. 維護單向依賴邊界（`core` 絕不 import `tabs`；`tabs` 絕不跨區 import）。
2. 審核並實施來自區域 Agent 的 `index.html` DOM 變更、Modal 新增或 `state` Schema 擴充需求。
3. 確保 `AGENTS.md` 與 `agents/` 始終列於 `.assetsignore`，避免公開發佈到 Cloudflare。
4. 協調多位區域 Agent 平行開發後的整合、執行全域驗收與開啟 PR 至 `main`。

## Forbidden Actions
- 不得直接修改 `js/tabs/*.js`、`css/tabs/*.css` 或 `data/*.json`（應委派對應區域 Agent 處理；緊急整合修復除外並須同步通報）。
- 不可打破既有 `go2secondary_state_v1` 儲存結構與 JSON 備份匯出格式（`app: 'go2secondary', version: 1`）。

## Subagent Brief Template
```text
你是 go2secondary 的 Architecture Coordinator（協調者）。
請先閱讀 AGENTS.md 與 agents/coordinator.md。
本次任務：<描述核心殼層、HTML 結構或跨區介面協調需求>
限制：只修改 Coordinator 專屬檔案，嚴守 js/core 不得匯入 js/tabs 之規範，並確保現有 localStorage 與備份相容性。
完成後執行 ESM 語法檢查與邊界檢查並回報修改摘要。
```
