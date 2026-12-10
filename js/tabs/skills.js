/* ==========================================================================
   Tab 2 — Skills & Question Bank (Agent 02)
   ========================================================================== */

import { getState, getSeedData, saveState } from '../core/store.js';
import { escapeHtml } from '../core/utils.js';

let qFilterLang = 'all';
let qFilterCat = 'all';
let qSearchText = '';
let qUnpracticedOnly = false;

export function renderQuestionBank() {
  const state = getState();
  const seedData = getSeedData();
  const listEl = document.getElementById('questions-list');
  const statsEl = document.getElementById('qbank-stats');
  if (!listEl) return;

  const allQuestions = seedData.questions.questions || [];
  const filtered = allQuestions.filter(q => {
    if (qFilterLang !== 'all' && q.lang !== qFilterLang) return false;
    if (qFilterCat !== 'all' && q.category !== qFilterCat) return false;
    const isPracticed = state.practicedQuestionIds.includes(q.id);
    if (qUnpracticedOnly && isPracticed) return false;
    if (qSearchText) {
      const hay = `${q.question} ${q.category} ${(q.framework || []).join(' ')} ${q.tip || ''}`.toLowerCase();
      if (!hay.includes(qSearchText)) return false;
    }
    return true;
  });

  statsEl.textContent = `顯示 ${filtered.length} / ${allQuestions.length} 題 · 已練習 ${state.practicedQuestionIds.length} 題`;
  listEl.innerHTML = '';

  if (filtered.length === 0) {
    listEl.innerHTML = '<div class="empty-state">找不到符合條件的題目，試試切換分類或清除搜尋關鍵字吧！</div>';
    return;
  }

  filtered.forEach(q => {
    const practiced = state.practicedQuestionIds.includes(q.id);
    const card = document.createElement('article');
    card.className = `question-card${practiced ? ' is-practiced' : ''}`;
    const langLabel = q.lang === 'en' ? 'English' : '中文／廣東話';
    const frameworkItems = (q.framework || []).map(item => `<li>${escapeHtml(item)}</li>`).join('');

    card.innerHTML = `
      <div class="question-card-top">
        <div class="question-badges">
          <span class="badge badge-forest">${langLabel}</span>
          <span class="badge badge-amber">${escapeHtml(q.category)}</span>
        </div>
        <button type="button" class="btn btn-sm ${practiced ? 'btn-soft' : 'btn-outline'} btn-toggle-practiced">
          ${practiced ? '✓ 已練習' : '○ 標記已練習'}
        </button>
      </div>
      <p class="question-text">${escapeHtml(q.question)}</p>
      <div class="question-actions">
        <button type="button" class="btn btn-soft btn-sm btn-toggle-hint" aria-expanded="false">
          💡 顯示答題思路 / 參考框架
        </button>
      </div>
      <div class="question-hint-box hidden">
        <ul class="framework-list">${frameworkItems}</ul>
        ${q.tip ? `<p class="tip-callout">🌟 小貼士：${escapeHtml(q.tip)}</p>` : ''}
      </div>
    `;

    const hintBtn = card.querySelector('.btn-toggle-hint');
    const hintBox = card.querySelector('.question-hint-box');
    hintBtn.addEventListener('click', () => {
      const isHidden = hintBox.classList.toggle('hidden');
      hintBtn.setAttribute('aria-expanded', isHidden ? 'false' : 'true');
      hintBtn.textContent = isHidden ? '💡 顯示答題思路 / 參考框架' : '🙈 收合答題思路';
    });

    card.querySelector('.btn-toggle-practiced').addEventListener('click', () => {
      const idx = state.practicedQuestionIds.indexOf(q.id);
      if (idx >= 0) {
        state.practicedQuestionIds.splice(idx, 1);
      } else {
        state.practicedQuestionIds.push(q.id);
      }
      saveState();
      renderQuestionBank();
    });

    listEl.appendChild(card);
  });
}

export function setupQuestionBank() {
  document.querySelectorAll('#filter-lang-group .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      qFilterLang = btn.dataset.lang;
      document.querySelectorAll('#filter-lang-group .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderQuestionBank();
    });
  });

  document.querySelectorAll('#filter-cat-group .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      qFilterCat = btn.dataset.cat;
      document.querySelectorAll('#filter-cat-group .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderQuestionBank();
    });
  });

  document.getElementById('input-q-search')?.addEventListener('input', e => {
    qSearchText = e.target.value.trim().toLowerCase();
    renderQuestionBank();
  });

  document.getElementById('chk-unpracticed-only')?.addEventListener('change', e => {
    qUnpracticedOnly = e.target.checked;
    renderQuestionBank();
  });
}

export const skillsTab = {
  id: 'skills',
  init: setupQuestionBank,
  render: renderQuestionBank
};
