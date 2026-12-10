/* ==========================================================================
   Tab 7 — Encouragement Gacha, 4-7-8 Breathing & Achievement Wall (Agent 07)
   ========================================================================== */

import { getState, getSeedData, saveState } from '../core/store.js';
import { escapeHtml, getDateOffsetISO } from '../core/utils.js';
import { showToast } from '../core/ui.js';
import { on } from '../core/events.js';

let lastQuoteId = null;

// Breathing variables
let breathRunning = false;
let breathTimeoutIds = [];
let breathCountdownId = null;
let breathCycles = 0;

function getAllQuotes() {
  const seedData = getSeedData();
  const state = getState();
  const base = seedData.encouragements.quotes || [];
  const custom = state.customQuotes || [];
  return [...base, ...custom];
}

function triggerConfetti() {
  const layer = document.getElementById('confetti-layer');
  if (!layer) return;
  layer.innerHTML = '';
  const colors = ['#9B7BFF', '#FF4D73', '#3CE3B5', '#FFD166', '#E5D4FF'];
  for (let i = 0; i < 24; i++) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.left = `${45 + (Math.random() * 14 - 7)}%`;
    piece.style.top = `${45 + (Math.random() * 14 - 7)}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.setProperty('--tx', `${Math.round((Math.random() - 0.5) * 280)}px`);
    piece.style.setProperty('--ty', `${Math.round((Math.random() - 0.65) * 180)}px`);
    layer.appendChild(piece);
  }
  setTimeout(() => { layer.innerHTML = ''; }, 1250);
}

export function drawEncouragementCard() {
  const quotes = getAllQuotes();
  if (!quotes.length) return;
  const pool = quotes.length > 1 ? quotes.filter(q => q.id !== lastQuoteId) : quotes;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  lastQuoteId = picked.id;

  document.getElementById('gacha-tag').textContent = picked.tag || '愛的打氣';
  document.getElementById('gacha-author').textContent = `來自：${picked.author || '爸爸媽媽'}`;
  document.getElementById('gacha-message').textContent = picked.message;

  const card = document.getElementById('gacha-card-display');
  card.classList.remove('pop-in');
  void card.offsetWidth;
  card.classList.add('pop-in');
  triggerConfetti();
}

export function renderCustomQuotes() {
  const state = getState();
  const countEl = document.getElementById('custom-quotes-count');
  const listEl = document.getElementById('custom-quotes-list');
  if (!listEl) return;

  countEl.textContent = String(state.customQuotes.length);
  listEl.innerHTML = '';

  if (state.customQuotes.length === 0) {
    listEl.innerHTML = '<p class="helper-text">暫未新增自訂卡片，爸媽可以隨時寫張新打氣卡給小朋友抽！</p>';
    return;
  }

  state.customQuotes.forEach((q, idx) => {
    const row = document.createElement('div');
    row.className = 'custom-quote-item';
    row.innerHTML = `
      <div>
        <strong>${escapeHtml(q.author)}</strong> · <span class="badge badge-amber">${escapeHtml(q.tag || '加油')}</span>
        <div style="margin-top:4px;">${escapeHtml(q.message)}</div>
      </div>
      <button type="button" class="btn btn-danger-ghost btn-sm" aria-label="刪除打氣卡">✕</button>
    `;
    row.querySelector('.btn-danger-ghost').addEventListener('click', () => {
      state.customQuotes.splice(idx, 1);
      saveState();
      renderCustomQuotes();
    });
    listEl.appendChild(row);
  });
}

// 4-7-8 Breathing State Machine
function clearBreathingTimers() {
  breathTimeoutIds.forEach(id => clearTimeout(id));
  breathTimeoutIds = [];
  if (breathCountdownId) {
    clearInterval(breathCountdownId);
    breathCountdownId = null;
  }
}

export function stopBreathing() {
  breathRunning = false;
  clearBreathingTimers();
  const circle = document.getElementById('breath-circle');
  const phaseEl = document.getElementById('breath-phase-label');
  const countEl = document.getElementById('breath-countdown');
  const btn = document.getElementById('btn-breath-toggle');
  if (circle) circle.className = 'breath-circle';
  if (phaseEl) phaseEl.textContent = '準備開始';
  if (countEl) countEl.textContent = '4-7-8';
  if (btn) btn.textContent = '🌬️ 開始深呼吸引導';
}

function runBreathPhase(label, seconds, className) {
  const circle = document.getElementById('breath-circle');
  const phaseEl = document.getElementById('breath-phase-label');
  const countEl = document.getElementById('breath-countdown');
  if (!circle || !phaseEl || !countEl) return;

  circle.className = `breath-circle ${className}`;
  phaseEl.textContent = label;
  let left = seconds;
  countEl.textContent = `${left}s`;

  if (breathCountdownId) clearInterval(breathCountdownId);
  breathCountdownId = setInterval(() => {
    left -= 1;
    if (left > 0) {
      countEl.textContent = `${left}s`;
    }
  }, 1000);
}

function runBreathCycle() {
  if (!breathRunning) return;
  clearBreathingTimers();

  runBreathPhase('慢慢用鼻吸氣', 4, 'phase-inhale');

  breathTimeoutIds.push(setTimeout(() => {
    if (!breathRunning) return;
    runBreathPhase('輕輕閉氣', 7, 'phase-hold');
  }, 4000));

  breathTimeoutIds.push(setTimeout(() => {
    if (!breathRunning) return;
    runBreathPhase('用口緩緩呼氣', 8, 'phase-exhale');
  }, 11000));

  breathTimeoutIds.push(setTimeout(() => {
    if (!breathRunning) return;
    breathCycles += 1;
    document.getElementById('breath-cycle-count').textContent = `已完成 ${breathCycles} 個循環`;
    runBreathCycle();
  }, 19000));
}

export function renderRelaxTips() {
  const seedData = getSeedData();
  const container = document.getElementById('relax-tips-list');
  if (!container) return;
  container.innerHTML = (seedData.encouragements.relaxTips || []).map(t => `
    <div class="relax-tip-card">
      <h4>🌿 ${escapeHtml(t.title)}</h4>
      <p>${escapeHtml(t.detail)}</p>
    </div>
  `).join('');
}

export function renderAchievements() {
  const state = getState();
  const wall = document.getElementById('achievements-wall');
  const badge = document.getElementById('achievements-count-badge');
  if (!wall) return;

  badge.textContent = `已累積 ${state.achievements.length} 個進步`;
  wall.innerHTML = '';

  if (state.achievements.length === 0) {
    wall.innerHTML = '<div class="empty-state">尚未記錄成就，每次練習完就在上面記下一個小進步吧！</div>';
    return;
  }

  state.achievements.forEach((ach, idx) => {
    const card = document.createElement('article');
    card.className = 'achievement-item';
    card.innerHTML = `
      <div class="achievement-top">
        <span class="badge badge-mint">${escapeHtml(ach.tag)}</span>
        <span class="achievement-date">${escapeHtml(ach.date)}</span>
      </div>
      <p class="achievement-note">${escapeHtml(ach.note)}</p>
      <div class="achievement-bottom">
        <span>${escapeHtml(ach.stars || '⭐⭐⭐')}</span>
        <button type="button" class="btn btn-danger-ghost btn-sm" aria-label="刪除紀錄">刪除</button>
      </div>
    `;
    card.querySelector('.btn-danger-ghost').addEventListener('click', () => {
      state.achievements.splice(idx, 1);
      saveState();
      renderAchievements();
    });
    wall.appendChild(card);
  });
}

export function setupRelaxZone() {
  on('achievements:changed', renderAchievements);

  document.getElementById('btn-draw-gacha')?.addEventListener('click', drawEncouragementCard);

  const quoteForm = document.getElementById('add-quote-form');
  document.getElementById('btn-toggle-add-quote')?.addEventListener('click', () => {
    quoteForm.classList.toggle('hidden');
  });
  document.getElementById('btn-cancel-quote')?.addEventListener('click', () => {
    quoteForm.classList.add('hidden');
  });

  quoteForm?.addEventListener('submit', e => {
    e.preventDefault();
    const state = getState();
    const author = document.getElementById('quote-author').value.trim();
    const tag = document.getElementById('quote-tag').value.trim() || '爸媽的話';
    const message = document.getElementById('quote-message').value.trim();
    if (!author || !message) return;

    const newQuote = { id: `enc-custom-${Date.now()}`, author, tag, message };
    state.customQuotes.unshift(newQuote);
    saveState();
    renderCustomQuotes();
    quoteForm.reset();
    quoteForm.classList.add('hidden');

    document.getElementById('gacha-tag').textContent = newQuote.tag;
    document.getElementById('gacha-author').textContent = `來自：${newQuote.author}`;
    document.getElementById('gacha-message').textContent = newQuote.message;
    triggerConfetti();
    showToast('💛 父母打氣卡已放入扭蛋機！');
  });

  document.getElementById('btn-breath-toggle')?.addEventListener('click', () => {
    if (breathRunning) {
      stopBreathing();
    } else {
      breathRunning = true;
      document.getElementById('btn-breath-toggle').textContent = '⏹️ 停止呼吸引導';
      runBreathCycle();
    }
  });

  const achDateInput = document.getElementById('ach-date');
  if (achDateInput) achDateInput.value = getDateOffsetISO(0);

  document.getElementById('achievement-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const state = getState();
    const date = document.getElementById('ach-date').value || getDateOffsetISO(0);
    const tag = document.getElementById('ach-tag').value;
    const stars = document.getElementById('ach-stars').value;
    const note = document.getElementById('ach-note').value.trim();
    if (!note) return;

    state.achievements.unshift({
      id: `ach-${Date.now()}`,
      date,
      tag,
      stars,
      note
    });
    document.getElementById('ach-note').value = '';
    saveState();
    renderAchievements();
    showToast('🏆 已貼上進步成就牆！');
  });
}

export const relaxTab = {
  id: 'relax',
  init: setupRelaxZone,
  render() {
    renderCustomQuotes();
    renderRelaxTips();
    renderAchievements();
  },
  onDeactivate() {
    if (breathRunning) {
      stopBreathing();
    }
  }
};
