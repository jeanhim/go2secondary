/* ==========================================================================
   Tab 3 — Profile & Self-Introduction Hub (Agent 03)
   ========================================================================== */

import { getState, saveState } from '../core/store.js';
import { escapeHtml } from '../core/utils.js';
import { switchTab, showToast } from '../core/ui.js';
import { DEFAULT_INTRO_TEMPLATES } from '../core/fallback-data.js';
import { tr, tText } from '../core/i18n.js';

let activeIntroKey = 'zh1';

const INTRO_MODULES = [
  {
    key: 'basic',
    tag: '甲',
    tagEn: 'A',
    title: '基本資料',
    titleEn: 'Basic Info',
    desc: '稱呼問候（校長、各位老師）＋ 姓名與就讀小學。',
    descEn: 'Greeting (Principal & teachers) + your name and primary school.'
  },
  {
    key: 'learning',
    tag: '乙',
    tagEn: 'B',
    title: '學習與課外',
    titleEn: 'Learning & Activities',
    desc: '最喜愛的科目及原因 ＋ 多元才能（運動／視藝／音樂／STEAM）與背後得著。',
    descEn: 'Favourite subject & why + talents (sports/arts/music/STEAM) and takeaways.'
  },
  {
    key: 'traits',
    tag: '丙',
    tagEn: 'C',
    title: '個人特質',
    titleEn: 'Personal Traits',
    desc: '具體性格優點 ＋ 強弱項的自我反思與改善方法（展現抗逆力）。',
    descEn: 'Specific strengths + honest reflection on areas to improve and how you work on them.'
  },
  {
    key: 'goals',
    tag: '丁',
    tagEn: 'D',
    title: '抱負與期望',
    titleEn: 'Goals & Hopes',
    desc: '個人夢想目標 ＋ 對升讀該中學的期待與貢獻。',
    descEn: 'Personal dreams + what excites you about joining this secondary school.'
  }
];

function ensureCheckedModules(state) {
  if (!Array.isArray(state.selfIntro.checkedModules)) {
    state.selfIntro.checkedModules = [];
  }
  return state.selfIntro.checkedModules;
}

export function renderIntroModulesGuide() {
  const state = getState();
  const grid = document.getElementById('intro-modules-guide');
  const progressEl = document.getElementById('intro-modules-progress');
  if (!grid) return;

  const checkedList = ensureCheckedModules(state);
  const primarySchool = (state.settings?.primarySchool || '').trim();
  const checkedSet = new Set(checkedList);

  if (progressEl) {
    progressEl.textContent = tr(
      `已核對 ${checkedSet.size} / ${INTRO_MODULES.length} 大模塊`,
      `Checked ${checkedSet.size} / ${INTRO_MODULES.length} Modules`
    );
  }

  grid.innerHTML = '';
  INTRO_MODULES.forEach(mod => {
    const isChecked = checkedSet.has(mod.key);
    const descText = mod.key === 'basic' && primarySchool
      ? tr(
          `稱呼問候（校長、各位老師）＋ 姓名與就讀小學（${primarySchool}）。`,
          `Greeting (Principal & teachers) + your name and primary school (${primarySchool}).`
        )
      : tr(mod.desc, mod.descEn);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `intro-module-card${isChecked ? ' is-checked' : ''}`;
    btn.dataset.moduleKey = mod.key;
    btn.setAttribute('aria-pressed', isChecked ? 'true' : 'false');
    btn.innerHTML = `
      <div class="intro-module-top">
        <span class="intro-module-tag">${escapeHtml(tr(`${mod.tag}・${mod.title}`, `${mod.tagEn} · ${mod.titleEn}`))}</span>
        <span class="intro-module-check" aria-hidden="true">${isChecked ? '✓' : '○'}</span>
      </div>
      <p class="intro-module-desc">${escapeHtml(descText)}</p>
    `;

    btn.addEventListener('click', () => {
      const list = ensureCheckedModules(state);
      const idx = list.indexOf(mod.key);
      if (idx >= 0) {
        list.splice(idx, 1);
      } else {
        list.push(mod.key);
      }
      saveState();
      renderIntroModulesGuide();
    });

    grid.appendChild(btn);
  });
}

export function updateIntroMetrics() {
  const textarea = document.getElementById('intro-textarea');
  const countEl = document.getElementById('intro-count-value');
  const durationEl = document.getElementById('intro-duration-value');
  const paceEl = document.getElementById('intro-pace-badge');
  const hintEl = document.getElementById('intro-target-hint');
  if (!textarea) return;

  const text = textarea.value;
  const isEn = activeIntroKey.startsWith('en');
  const isTwoMin = activeIntroKey.endsWith('2');

  let count = 0;
  let seconds = 0;
  let minTarget = 0;
  let maxTarget = 0;

  if (isEn) {
    const words = text.trim().match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
    count = words ? words.length : 0;
    seconds = Math.round((count / 120) * 60);
    minTarget = isTwoMin ? 200 : 100;
    maxTarget = isTwoMin ? 260 : 130;
    countEl.textContent = `${count} words`;
    hintEl.textContent = isTwoMin
      ? tr(
          `目標範圍：${minTarget}–${maxTarget} words（約 120 詞/分鐘）`,
          `Target: ${minTarget}–${maxTarget} words (~120 words/min)`
        )
      : tr(
          `建議約 100–120 words（容許 ${minTarget}–${maxTarget} words）`,
          `Aim for 100–120 words (${minTarget}–${maxTarget} ok)`
        );
  } else {
    const cjkChars = text.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g);
    count = cjkChars ? cjkChars.length : 0;
    seconds = Math.round((count / 200) * 60);
    minTarget = isTwoMin ? 360 : 180;
    maxTarget = isTwoMin ? 440 : 220;
    countEl.textContent = tr(`${count} 中文字`, `${count} Chinese chars`);
    hintEl.textContent = isTwoMin
      ? tr(
          `目標範圍：${minTarget}–${maxTarget} 中文字（約 200 字/分鐘）`,
          `Target: ${minTarget}–${maxTarget} Chinese chars (~200 chars/min)`
        )
      : tr(
          `建議約 180–200 字（容許 ${minTarget}–${maxTarget} 中文字）`,
          `Aim for 180–200 chars (${minTarget}–${maxTarget} ok)`
        );
  }

  if (seconds >= 60) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    durationEl.textContent = s === 0
      ? tr(`約 ${m} 分鐘`, `~${m} min`)
      : tr(`約 ${m} 分 ${s} 秒`, `~${m}m ${s}s`);
  } else {
    durationEl.textContent = tr(`約 ${seconds} 秒`, `~${seconds}s`);
  }

  paceEl.className = 'pace-badge';
  if (count < minTarget) {
    paceEl.classList.add('pace-short');
    paceEl.textContent = tr('篇幅偏短，可加多一個生活例子', 'A bit short — add one more real-life example');
  } else if (count > maxTarget) {
    paceEl.classList.add('pace-long');
    paceEl.textContent = tr('篇幅略長，試試精簡句子免超時', 'Slightly long — trim sentences to stay on time');
  } else {
    paceEl.classList.add('pace-ideal');
    paceEl.textContent = tr('長度剛剛好 ✨', 'Just right ✨');
  }
}

export function renderIntroEditor() {
  const state = getState();
  const textarea = document.getElementById('intro-textarea');
  if (textarea) {
    textarea.value = state.selfIntro[activeIntroKey] || '';
    updateIntroMetrics();
  }
}

export function renderHighlights() {
  const state = getState();
  const container = document.getElementById('highlights-list');
  if (!container) return;
  container.innerHTML = '';

  state.selfIntro.highlights.forEach((item, index) => {
    const card = document.createElement('div');
    card.className = 'highlight-card';
    card.innerHTML = `
      <span class="highlight-num">${escapeHtml(tr(`亮點 ${index + 1}`, `Highlight ${index + 1}`))}</span>
      <label class="field">
        <span class="field-label">${escapeHtml(tr('課外活動 / 獎項 / 服務崗位', 'Activity / Award / Service Role'))}</span>
        <input type="text" class="input hl-title" value="${escapeHtml(tText(item.title))}">
      </label>
      <label class="field">
        <span class="field-label">${escapeHtml(tr('我的經歷與收穫', 'My Experience & Growth'))}</span>
        <textarea class="textarea hl-detail" rows="3">${escapeHtml(tText(item.detail))}</textarea>
      </label>
      <label class="field">
        <span class="field-label">${escapeHtml(tr('考官可能會追問的問題', 'Likely Follow-Up Question'))}</span>
        <input type="text" class="input hl-followup" value="${escapeHtml(tText(item.followup))}">
      </label>
      <label class="field">
        <span class="field-label">${escapeHtml(tr('我的應對重點', 'My Answer Plan'))}</span>
        <textarea class="textarea hl-answer" rows="2">${escapeHtml(tText(item.answerPlan))}</textarea>
      </label>
    `;

    const syncHighlight = () => {
      state.selfIntro.highlights[index] = {
        title: card.querySelector('.hl-title').value,
        detail: card.querySelector('.hl-detail').value,
        followup: card.querySelector('.hl-followup').value,
        answerPlan: card.querySelector('.hl-answer').value
      };
      saveState();
    };

    card.querySelectorAll('input, textarea').forEach(el => {
      el.addEventListener('input', syncHighlight);
    });

    container.appendChild(card);
  });
}

/* ---------- Portfolio 4–8 Page Planner ---------- */

const PORTFOLIO_ITEMS = [
  {
    id: 'pf-cover',
    pageZh: '第 1 頁',
    pageEn: 'Page 1',
    titleZh: '封面與個人簡介（一頁紙精華）',
    titleEn: 'Cover & 1-Page Profile',
    hintZh: '整潔相片、個人資料、簡短自薦信與校訓共鳴（避免過度花巧排版）。',
    hintEn: 'Clean photo, basic info, brief intro note, and personal motto.',
    placeholderZh: '備忘：例如已選好冬季校服近照、校長推薦信放置位置...',
    placeholderEn: 'Note: e.g. Selected uniform photo, principal reference...'
  },
  {
    id: 'pf-academic',
    pageZh: '第 2–3 頁',
    pageEn: 'Pages 2–3',
    titleZh: '校內成績表與操行紀錄',
    titleEn: 'School Reports & Conduct',
    hintZh: '按目標中學要求順序排列小四至小六成績表副本（留意只需副本）。',
    hintEn: 'Arrange P4–P6 report card copies neatly as requested by each school.',
    placeholderZh: '備忘：例如已影印 3 份，待補小六上學期成績表...',
    placeholderEn: 'Note: e.g. Printed 3 copies, waiting for P6 Term 1 report...'
  },
  {
    id: 'pf-service',
    pageZh: '第 4 頁',
    pageEn: 'Page 4',
    titleZh: '校內服務與領袖崗位',
    titleEn: 'School Service & Leadership',
    hintZh: '如風紀、圖書館理員、班長、大使等，重點寫下「從服務中學到什麼」。',
    hintEn: 'Prefect, library helper, monitor — highlight what you learned.',
    placeholderZh: '備忘：例如風紀委任狀＋小五至小六服務反思兩句...',
    placeholderEn: 'Note: e.g. Prefect badge photo + 2-line reflection...'
  },
  {
    id: 'pf-awards',
    pageZh: '第 5–6 頁',
    pageEn: 'Pages 5–6',
    titleZh: '語文／STEAM／體藝代表獎項（精選 4–6 項）',
    titleEn: 'Top 4–6 Key Awards (Lang / STEAM / Sports / Music)',
    hintZh: '貴精不貴多！按「校際 → 區際 → 校內」排序，每張附 1 句參與心得。',
    hintEn: 'Quality over quantity! Order by significance with 1-line takeaways.',
    placeholderZh: '備忘：例如朗誦節獎狀、鋼琴考級、STEAM 校際比賽...',
    placeholderEn: 'Note: e.g. Speech Festival, piano grade, STEAM award...'
  },
  {
    id: 'pf-community',
    pageZh: '第 7–8 頁',
    pageEn: 'Pages 7–8',
    titleZh: '社區義工與個人作品亮點（選填）',
    titleEn: 'Community Service & Sample Work (Optional)',
    hintZh: '最多放 1–2 張生活化活動相片或簡短閱讀／視藝成果，展現真誠熱情。',
    hintEn: 'At most 1–2 activity photos or creative samples showing real passion.',
    placeholderZh: '備忘：例如賣旗義工感謝狀、環保專題海報縮圖...',
    placeholderEn: 'Note: e.g. Flag day certificate, eco-poster snapshot...'
  }
];

let cheatSheetIntroMode = '1min';
let cheatSheetPreviewOpen = false;

function ensurePortfolioState(state) {
  if (!Array.isArray(state.selfIntro.portfolio)) {
    state.selfIntro.portfolio = PORTFOLIO_ITEMS.map(item => ({ id: item.id, checked: false, note: '' }));
  }
  const byId = new Map(state.selfIntro.portfolio.map(entry => [entry?.id, entry]));
  state.selfIntro.portfolio = PORTFOLIO_ITEMS.map(item => {
    const existing = byId.get(item.id);
    return existing
      ? { id: item.id, checked: Boolean(existing.checked), note: String(existing.note || '') }
      : { id: item.id, checked: false, note: '' };
  });
  return state.selfIntro.portfolio;
}

export function renderPortfolioPlanner() {
  const state = getState();
  const listEl = document.getElementById('portfolio-items-list');
  const badgeEl = document.getElementById('portfolio-progress-badge');
  if (!listEl) return;

  const entries = ensurePortfolioState(state);
  const doneCount = entries.filter(e => e.checked).length;

  if (badgeEl) {
    badgeEl.textContent = tr(
      `已準備 ${doneCount} / ${PORTFOLIO_ITEMS.length} 項`,
      `Ready ${doneCount} / ${PORTFOLIO_ITEMS.length}`
    );
  }

  listEl.innerHTML = '';
  PORTFOLIO_ITEMS.forEach(item => {
    const entry = entries.find(e => e.id === item.id);
    const row = document.createElement('div');
    row.className = `portfolio-row${entry.checked ? ' is-checked' : ''}`;
    row.dataset.portfolioId = item.id;
    row.innerHTML = `
      <label class="portfolio-check-label">
        <input type="checkbox" class="portfolio-checkbox" ${entry.checked ? 'checked' : ''}>
        <span class="portfolio-page-pill">${escapeHtml(tr(item.pageZh, item.pageEn))}</span>
        <span class="portfolio-title-wrap">
          <strong>${escapeHtml(tr(item.titleZh, item.titleEn))}</strong>
          <span class="portfolio-hint">${escapeHtml(tr(item.hintZh, item.hintEn))}</span>
        </span>
      </label>
      <input
        type="text"
        class="input portfolio-note-input"
        maxlength="120"
        value="${escapeHtml(entry.note)}"
        placeholder="${escapeHtml(tr(item.placeholderZh, item.placeholderEn))}"
        aria-label="${escapeHtml(tr(`${item.titleZh}備忘`, `${item.titleEn} note`))}"
      >
    `;

    row.querySelector('.portfolio-checkbox')?.addEventListener('change', e => {
      entry.checked = Boolean(e.target.checked);
      saveState();
      row.classList.toggle('is-checked', entry.checked);
      const count = entries.filter(x => x.checked).length;
      if (badgeEl) {
        badgeEl.textContent = tr(
          `已準備 ${count} / ${PORTFOLIO_ITEMS.length} 項`,
          `Ready ${count} / ${PORTFOLIO_ITEMS.length}`
        );
      }
      if (cheatSheetPreviewOpen) renderCheatSheetPreview();
    });

    row.querySelector('.portfolio-note-input')?.addEventListener('input', e => {
      entry.note = e.target.value;
      saveState();
      if (cheatSheetPreviewOpen) renderCheatSheetPreview();
    });

    listEl.appendChild(row);
  });
}

/* ---------- Print / PDF Interview Cheat Sheet ---------- */

function buildCheatSheetHtml() {
  const state = getState();
  const childName = String(state.settings?.childName || '').trim() || tr('小六同學', 'P6 Student');
  const primarySchool = String(state.settings?.primarySchool || '').trim();
  const targetEvent = String(state.dashboard?.targetEvent || '').trim();
  const targetDate = String(state.dashboard?.targetDate || '').trim();
  const todayStr = new Date().toISOString().slice(0, 10);

  const isTwo = cheatSheetIntroMode === '2min';
  const zhDraft = String(state.selfIntro?.[isTwo ? 'zh2' : 'zh1'] || '').trim();
  const enDraft = String(state.selfIntro?.[isTwo ? 'en2' : 'en1'] || '').trim();

  const highlights = (state.selfIntro?.highlights || []).slice(0, 3);
  const hlHtml = highlights.map((h, i) => `
    <div class="cs-mini-card">
      <strong>${i + 1}. ${escapeHtml(tText(h.title || tr('待填寫', 'TBD')))}</strong>
      <p>${escapeHtml(tText(h.detail || ''))}</p>
      ${h.followup ? `<p class="cs-sub"><em>${escapeHtml(tr('追問：', 'Follow-up: '))}${escapeHtml(tText(h.followup))}</em></p>` : ''}
      ${h.answerPlan ? `<p class="cs-sub"><strong>${escapeHtml(tr('應對：', 'Plan: '))}</strong>${escapeHtml(tText(h.answerPlan))}</p>` : ''}
    </div>
  `).join('');

  // Pick up to 3 schools (starred first, then noted)
  const pRank = { dp1: 1, dp2: 2, wishlist: 3, '': 4 };
  const candidateSchools = (state.schools || [])
    .slice()
    .sort((a, b) => (pRank[a.priority || ''] || 4) - (pRank[b.priority || ''] || 4))
    .filter(s => s.priority || String(s.whyThisSchool || '').trim())
    .slice(0, 3);

  const schoolsHtml = candidateSchools.length
    ? candidateSchools.map(s => `
        <div class="cs-mini-card">
          <strong>${escapeHtml(s.name)}${s.englishName ? ` (${escapeHtml(s.englishName)})` : ''}${s.priority === 'dp1' ? ' · 🥇' : (s.priority === 'dp2' ? ' · 🥈' : (s.priority === 'wishlist' ? ' · ⭐' : ''))}</strong>
          ${s.transport ? `<p class="cs-sub">🚇 ${escapeHtml(tText(s.transport))}</p>` : ''}
          <p>${escapeHtml(tText(s.whyThisSchool || tr('未填寫選校筆記', 'No note yet')))}</p>
        </div>
      `).join('')
    : `<p class="cs-empty">${escapeHtml(tr('尚未填寫目標中學選校筆記，可於「目標中學資訊區」補充。', 'Add target school notes in Target Schools to include them here.'))}</p>`;

  // Pick up to 2 books (prefer 1 zh + 1 en)
  const allBooks = Array.isArray(state.prep?.books) ? state.prep.books : [];
  const zhBook = allBooks.find(b => b.lang === '中文');
  const enBook = allBooks.find(b => b.lang === 'English');
  const pickedBooks = [zhBook, enBook].filter(Boolean);
  allBooks.forEach(b => {
    if (pickedBooks.length < 2 && !pickedBooks.includes(b)) pickedBooks.push(b);
  });

  const booksHtml = pickedBooks.length
    ? pickedBooks.map(b => `
        <div class="cs-mini-card">
          <strong>📖 ${escapeHtml(b.title)} — ${escapeHtml(b.author || '')}</strong>
          <p>${escapeHtml(tText(b.recommendReason || b.keyTakeaway || b.memorablePlot || ''))}</p>
        </div>
      `).join('')
    : `<p class="cs-empty">${escapeHtml(tr('尚未新增好書分享卡。', 'No book cards saved yet.'))}</p>`;

  // Portfolio summary
  const pfEntries = ensurePortfolioState(state);
  const pfSummaryHtml = PORTFOLIO_ITEMS.map(item => {
    const e = pfEntries.find(x => x.id === item.id);
    return `<li><span>${e?.checked ? '☑' : '☐'}</span> <strong>${escapeHtml(tr(item.pageZh, item.pageEn))} · ${escapeHtml(tr(item.titleZh, item.titleEn))}</strong>${e?.note ? ` — ${escapeHtml(e.note)}` : ''}</li>`;
  }).join('');

  const chkItems = (state.dashboard?.checklist || []).slice(0, 6);
  const chkHtml = chkItems.map(c => `<li>${c.checked ? '☑' : '☐'} ${escapeHtml(tText(c.text))}</li>`).join('');

  return `
    <div class="cs-sheet">
      <header class="cs-header">
        <div>
          <h1 class="cs-title">${escapeHtml(tr('升中面試備忘小抄', 'S1 Interview Cheat Sheet'))} · ${escapeHtml(childName)}</h1>
          <p class="cs-meta">${primarySchool ? `${escapeHtml(primarySchool)} · ` : ''}${targetEvent ? `${escapeHtml(tText(targetEvent))} (${escapeHtml(targetDate)}) · ` : ''}${escapeHtml(tr(`列印日期：${todayStr}`, `Generated: ${todayStr}`))}</p>
        </div>
        <span class="cs-brand">road2secondary</span>
      </header>

      <section class="cs-section">
        <h2 class="cs-sec-title">${escapeHtml(tr(`🗣️ 自我介紹（${isTwo ? '2 分鐘版' : '1 分鐘版'}）`, `🗣️ Self-Introduction (${isTwo ? '2-Min' : '1-Min'})`))}</h2>
        <div class="cs-grid-2">
          <div class="cs-draft-box">
            <strong>${escapeHtml(tr('中文／廣東話版', 'Chinese / Cantonese'))}</strong>
            <p>${escapeHtml(zhDraft || tr('未填寫', 'Empty'))}</p>
          </div>
          <div class="cs-draft-box">
            <strong>English Version</strong>
            <p>${escapeHtml(enDraft || 'Empty')}</p>
          </div>
        </div>
      </section>

      <section class="cs-section">
        <h2 class="cs-sec-title">${escapeHtml(tr('🌟 個人亮點與延伸提問（Top 3）', '🌟 Top 3 Highlights & Follow-Up Plan'))}</h2>
        <div class="cs-grid-3">${hlHtml}</div>
      </section>

      <div class="cs-grid-2 cs-page-break-safe">
        <section class="cs-section">
          <h2 class="cs-sec-title">${escapeHtml(tr('🏫 目標中學選校理由（精選）', '🏫 Target Schools Notes'))}</h2>
          <div class="cs-stack">${schoolsHtml}</div>
        </section>

        <section class="cs-section">
          <h2 class="cs-sec-title">${escapeHtml(tr('📖 好書分享摘要', '📖 Book Sharing Highlights'))}</h2>
          <div class="cs-stack">${booksHtml}</div>
        </section>
      </div>

      <div class="cs-grid-2 cs-page-break-safe">
        <section class="cs-section">
          <h2 class="cs-sec-title">${escapeHtml(tr('📁 Portfolio 精簡清單（4–8 頁）', '📁 Portfolio Checklist (4–8 Pages)'))}</h2>
          <ul class="cs-list">${pfSummaryHtml}</ul>
        </section>

        <section class="cs-section">
          <h2 class="cs-sec-title">${escapeHtml(tr('🎒 出發前核對重點', '🎒 Day-Of Departure Checklist'))}</h2>
          <ul class="cs-list">${chkHtml}</ul>
        </section>
      </div>
    </div>
  `;
}

export function renderCheatSheetPreview() {
  const previewEl = document.getElementById('cheat-sheet-preview');
  const toggleBtn = document.getElementById('btn-preview-cheat-sheet');
  if (!previewEl) return;

  previewEl.classList.toggle('hidden', !cheatSheetPreviewOpen);
  if (toggleBtn) {
    toggleBtn.textContent = cheatSheetPreviewOpen
      ? tr('🙈 收合小抄預覽', '🙈 Hide Preview')
      : tr('👁️ 預覽小抄內容', '👁️ Preview Sheet');
  }
  if (cheatSheetPreviewOpen) {
    previewEl.innerHTML = buildCheatSheetHtml();
  }
}

export function setupProfileHub() {
  document.querySelectorAll('#intro-version-tabs .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activeIntroKey = btn.dataset.intro;
      document.querySelectorAll('#intro-version-tabs .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderIntroEditor();
    });
  });

  const textarea = document.getElementById('intro-textarea');
  const autosaveEl = document.getElementById('intro-autosave-status');
  textarea?.addEventListener('input', () => {
    const state = getState();
    state.selfIntro[activeIntroKey] = textarea.value;
    updateIntroMetrics();
    saveState();
    if (autosaveEl) {
      autosaveEl.textContent = tr('✓ 已自動儲存', '✓ Auto-saved');
    }
  });

  document.getElementById('btn-reset-intro-template')?.addEventListener('click', () => {
    if (!confirm(tr('確定要將目前分頁的講稿還原為參考範本嗎？', 'Restore the current draft back to the sample template?'))) return;
    const state = getState();
    state.selfIntro[activeIntroKey] = DEFAULT_INTRO_TEMPLATES[activeIntroKey];
    saveState();
    renderIntroEditor();
    showToast(tr('已還原參考範本！', 'Sample template restored!'));
  });

  document.getElementById('btn-jump-cheat-sheet')?.addEventListener('click', () => {
    cheatSheetPreviewOpen = true;
    renderCheatSheetPreview();
    document.getElementById('cheat-sheet-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  document.getElementById('btn-practice-intro-timer')?.addEventListener('click', () => {
    const targetSec = activeIntroKey.endsWith('2') ? 120 : 60;
    switchTab('practice', { timerSeconds: targetSec });
    showToast(tr(
      `已為你設定好 ${targetSec === 120 ? '2 分鐘' : '1 分鐘'}倒數計時！`,
      `${targetSec === 120 ? '2-minute' : '1-minute'} countdown timer is ready!`
    ));
  });

  document.querySelectorAll('#cheat-sheet-intro-mode .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      cheatSheetIntroMode = btn.dataset.introMode === '2min' ? '2min' : '1min';
      document.querySelectorAll('#cheat-sheet-intro-mode .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
      if (cheatSheetPreviewOpen) renderCheatSheetPreview();
    });
  });

  document.getElementById('btn-preview-cheat-sheet')?.addEventListener('click', () => {
    cheatSheetPreviewOpen = !cheatSheetPreviewOpen;
    renderCheatSheetPreview();
  });

  document.getElementById('btn-print-cheat-sheet')?.addEventListener('click', () => {
    const printEl = document.getElementById('print-cheat-sheet');
    if (printEl) {
      printEl.innerHTML = buildCheatSheetHtml();
    }
    if (typeof window.print === 'function') {
      window.print();
    }
  });
}

export const profileTab = {
  id: 'profile',
  init: setupProfileHub,
  render() {
    renderIntroModulesGuide();
    renderIntroEditor();
    renderHighlights();
    renderPortfolioPlanner();
    renderCheatSheetPreview();
  }
};
