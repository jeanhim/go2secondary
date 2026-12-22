/* ==========================================================================
   Tab 3 — Profile & Self-Introduction Hub (Agent 03)
   ========================================================================== */

import { getState, saveState } from '../core/store.js';
import { escapeHtml } from '../core/utils.js';
import { switchTab, showToast } from '../core/ui.js';
import { DEFAULT_INTRO_TEMPLATES } from '../core/fallback-data.js';

let activeIntroKey = 'zh1';

const INTRO_MODULES = [
  {
    key: 'basic',
    tag: '甲',
    title: '基本資料',
    desc: '稱呼問候（校長、各位老師）＋ 姓名與就讀小學。'
  },
  {
    key: 'learning',
    tag: '乙',
    title: '學習與課外',
    desc: '最喜愛的科目及原因 ＋ 多元才能（運動／視藝／音樂／STEAM）與背後得著。'
  },
  {
    key: 'traits',
    tag: '丙',
    title: '個人特質',
    desc: '具體性格優點 ＋ 強弱項的自我反思與改善方法（展現抗逆力）。'
  },
  {
    key: 'goals',
    tag: '丁',
    title: '抱負與期望',
    desc: '個人夢想目標 ＋ 對升讀該中學的期待與貢獻。'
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
    progressEl.textContent = `已核對 ${checkedSet.size} / ${INTRO_MODULES.length} 大模塊`;
  }

  grid.innerHTML = '';
  INTRO_MODULES.forEach(mod => {
    const isChecked = checkedSet.has(mod.key);
    const descText = mod.key === 'basic' && primarySchool
      ? `稱呼問候（校長、各位老師）＋ 姓名與就讀小學（${primarySchool}）。`
      : mod.desc;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `intro-module-card${isChecked ? ' is-checked' : ''}`;
    btn.dataset.moduleKey = mod.key;
    btn.setAttribute('aria-pressed', isChecked ? 'true' : 'false');
    btn.innerHTML = `
      <div class="intro-module-top">
        <span class="intro-module-tag">${escapeHtml(mod.tag)}・${escapeHtml(mod.title)}</span>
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
      ? `目標範圍：${minTarget}–${maxTarget} words（約 120 詞/分鐘）`
      : `建議約 100–120 words（容許 ${minTarget}–${maxTarget} words）`;
  } else {
    const cjkChars = text.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g);
    count = cjkChars ? cjkChars.length : 0;
    seconds = Math.round((count / 200) * 60);
    minTarget = isTwoMin ? 360 : 180;
    maxTarget = isTwoMin ? 440 : 220;
    countEl.textContent = `${count} 中文字`;
    hintEl.textContent = isTwoMin
      ? `目標範圍：${minTarget}–${maxTarget} 中文字（約 200 字/分鐘）`
      : `建議約 180–200 字（容許 ${minTarget}–${maxTarget} 中文字）`;
  }

  if (seconds >= 60) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    durationEl.textContent = s === 0 ? `約 ${m} 分鐘` : `約 ${m} 分 ${s} 秒`;
  } else {
    durationEl.textContent = `約 ${seconds} 秒`;
  }

  paceEl.className = 'pace-badge';
  if (count < minTarget) {
    paceEl.classList.add('pace-short');
    paceEl.textContent = '篇幅偏短，可加多一個生活例子';
  } else if (count > maxTarget) {
    paceEl.classList.add('pace-long');
    paceEl.textContent = '篇幅略長，試試精簡句子免超時';
  } else {
    paceEl.classList.add('pace-ideal');
    paceEl.textContent = '長度剛剛好 ✨';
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
      <span class="highlight-num">亮點 ${index + 1}</span>
      <label class="field">
        <span class="field-label">課外活動 / 獎項 / 服務崗位</span>
        <input type="text" class="input hl-title" value="${escapeHtml(item.title)}">
      </label>
      <label class="field">
        <span class="field-label">我的經歷與收穫</span>
        <textarea class="textarea hl-detail" rows="3">${escapeHtml(item.detail)}</textarea>
      </label>
      <label class="field">
        <span class="field-label">考官可能會追問的問題</span>
        <input type="text" class="input hl-followup" value="${escapeHtml(item.followup)}">
      </label>
      <label class="field">
        <span class="field-label">我的應對重點</span>
        <textarea class="textarea hl-answer" rows="2">${escapeHtml(item.answerPlan)}</textarea>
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
      autosaveEl.textContent = '✓ 已自動儲存';
    }
  });

  document.getElementById('btn-reset-intro-template')?.addEventListener('click', () => {
    if (!confirm('確定要將目前分頁的講稿還原為參考範本嗎？')) return;
    const state = getState();
    state.selfIntro[activeIntroKey] = DEFAULT_INTRO_TEMPLATES[activeIntroKey];
    saveState();
    renderIntroEditor();
    showToast('已還原參考範本！');
  });

  document.getElementById('btn-practice-intro-timer')?.addEventListener('click', () => {
    const targetSec = activeIntroKey.endsWith('2') ? 120 : 60;
    switchTab('practice', { timerSeconds: targetSec });
    showToast(`已為你設定好 ${targetSec === 120 ? '2 分鐘' : '1 分鐘'}倒數計時！`);
  });
}

export const profileTab = {
  id: 'profile',
  init: setupProfileHub,
  render() {
    renderIntroModulesGuide();
    renderIntroEditor();
    renderHighlights();
  }
};
