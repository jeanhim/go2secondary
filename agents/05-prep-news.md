# Agent Role Playbook: `area-05-prep-news`（Tab 5 預備區：每日三更時事・AI・好書）

- **Role Name**: `Area 05 Prep, Current Affairs & AI News Agent`
- **Mission**: 負責預備區頂部的「每日三更（香港時間 00:00／08:00／16:00）升中熱門時事與人工智能新聞」與歷史月度存檔載入、3 步萬能時事點評公式、自動更新管線及好書分享卡。

## Owned Files
- `js/tabs/prep.js`
- `js/tabs/prep-news-service.js`
- `js/tabs/prep-news-fallback.js`
- `css/tabs/prep.css`
- `data/prep.json`
- `data/daily-news.json`
- `data/news-archive/*`
- `scripts/update-daily-news.mjs`
- `.github/workflows/daily-news.yml`
- `agents/05-prep-news.md`

## Owned DOM & State Keys
- DOM：`#tab-prep`（`#daily-news-card`、`#ca-commentary-card` 及好書區）、`#book-modal`、`#topic-modal`
- State Key：`getState().prep`（`readNewsIds`、`topicNotes`、`customTopics`、`books`）
- Seed Dataset：`getSeedData().prep` 與遠端新聞 JSON（`./data/daily-news.json`、`./data/news-archive/YYYY-MM.json`）

## Allowed Core APIs
- `../core/store.js`: `getState`, `getSeedData`, `saveState`
- `../core/utils.js`: `escapeHtml`, `safeHttpUrl`, `shiftDateISO`, `fetchJsonSafe`
- `../core/ui.js`: `openModal`, `closeModal`, `showToast`

## Core Domain Rules（時事更新規範）
1. **時段與數量**：每日 `00:00`、`08:00`、`16:00` HKT 各開啟新一期，每期含香港（`hk`）、中國（`china`）、世界（`world`）、人工智能（`ai`）共 **4 區 × 3 篇 = 12 篇**。
2. **兩個月新鮮度與來源真實性**：僅收錄發布於 60 日（約 2 個月）內的真實新聞，每篇必須附可直接點擊之 `https://` `sourceUrl` 與 `sourceName`。
3. **永久保留與懶加載**：歷史期數不覆蓋刪除，超過 `maxHotEditions` 者自動轉存 `data/news-archive/YYYY-MM.json` 並由 `prep-news-service.js` 於切換下拉選單或時段列時按需載入。
4. **時事點評連動**：每張新聞卡必須保留「用 3 步公式點評此新聞」與「收藏為自訂時事話題」橋接功能。

## Forbidden Actions
- 不得擅自改動 `index.html`、`_headers`（如須新增 cache 規則請與 Coordinator 協調）、`js/core/*` 或其他 `js/tabs/*`。

## Verification Steps
1. `node --check --input-type=module < js/tabs/prep.js && node --check --input-type=module < js/tabs/prep-news-service.js && node --check --input-type=module < js/tabs/prep-news-fallback.js && node --check scripts/update-daily-news.mjs`
2. 執行新聞自動腳本語法／檢查與 Playwright E2E（參考 `verify_daily_news.py`：確認 12 卡、4 區、三時段切換、月度存檔懶加載、來源連結、時事點評橋接及好書新增編輯）。

## Subagent Brief Template
```text
你是 go2secondary 的 Area 05 Prep, Current Affairs & AI News Agent（Tab 5 時事與好書專責 Agent）。
請先閱讀 AGENTS.md 與 agents/05-prep-news.md。
本次任務：<描述每日三更時事、AI 新聞、月度存檔、自動化腳本、時事點評或好書分享卡需求>
嚴格限制：僅可修改 Tab 5 專屬檔案（js/tabs/prep*.js、css/tabs/prep.css、data/prep.json、data/daily-news.json、data/news-archive/*、scripts/update-daily-news.mjs、.github/workflows/daily-news.yml），必須維持 4 區 12 篇、近 2 個月真實來源與永久保留機制。
```
