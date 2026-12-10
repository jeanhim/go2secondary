/* ==========================================================================
   Tab 1 — Dashboard, Countdown, Milestones & Checklist (Agent 01)
   ========================================================================== */

import { getState, saveState } from '../core/store.js';
import { escapeHtml } from '../core/utils.js';
import { showToast } from '../core/ui.js';

export function renderCountdown() {
  const state = getState();
  const titleEl = document.getElementById('countdown-event-title');
  const dateEl = document.getElementById('countdown-date-display');
  const noteEl = document.getElementById('countdown-status-note');
  const daysEl = document.getElementById('countdown-days');
  const unitEl = document.getElementById('countdown-unit');
  const topPillEl = document.getElementById('topbar-countdown-text');

  const targetName = state.dashboard.targetEvent || '下一場升中面試';
  const targetDateStr = state.dashboard.targetDate;

  if (titleEl) titleEl.textContent = `距離「${targetName}」`;
  if (dateEl) dateEl.textContent = `目標日期：${targetDateStr}`;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = targetDateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);

  if (diffDays > 0) {
    daysEl.textContent = String(diffDays);
    unitEl.textContent = '天';
    noteEl.textContent = diffDays <= 7
      ? '最後衝刺週：保持作息規律、睡夠精神好，自信已經準備就緒！'
      : '每日穩步練習 15 分鐘，心裡就會越來越踏實！';
    topPillEl.textContent = `距離面試 ${diffDays} 天`;
  } else if (diffDays === 0) {
    daysEl.textContent = '0';
    unitEl.textContent = '就是今天';
    noteEl.textContent = '深呼吸、帶上微笑，把平常的自己表現出來就最棒！';
    topPillEl.textContent = '🌟 今天面試加油！';
  } else {
    daysEl.textContent = String(Math.abs(diffDays));
    unitEl.textContent = '天前完成';
    noteEl.textContent = '這場經歷已經完成啦！可以更新下一個目標日期，並到成就牆記錄收穫。';
    topPillEl.textContent = '可更新下一個面試日';
  }
}

export function renderMilestones() {
  const state = getState();
  const container = document.getElementById('milestones-list');
  if (!container) return;
  container.innerHTML = '';

  state.dashboard.milestones.forEach((ms, index) => {
    const item = document.createElement('div');
    item.className = `timeline-item${ms.done ? ' is-done' : ''}`;
    item.innerHTML = `
      <button type="button" class="timeline-check" aria-label="標記完成狀態" title="切換完成狀態">${ms.done ? '✓' : ''}</button>
      <div class="timeline-body">
        <div class="timeline-top">
          <span class="timeline-title">${escapeHtml(ms.title)}</span>
          <div class="form-actions">
            <input type="text" class="timeline-date-input" value="${escapeHtml(ms.date)}" aria-label="編輯日期">
            <button type="button" class="btn btn-danger-ghost btn-sm" aria-label="刪除此里程碑" title="刪除">✕</button>
          </div>
        </div>
        <p class="timeline-desc">${escapeHtml(ms.desc || '')}</p>
      </div>
    `;

    item.querySelector('.timeline-check').addEventListener('click', () => {
      state.dashboard.milestones[index].done = !state.dashboard.milestones[index].done;
      saveState();
      renderMilestones();
    });

    item.querySelector('.timeline-date-input').addEventListener('change', e => {
      state.dashboard.milestones[index].date = e.target.value.trim() || '待定';
      saveState();
      showToast('已更新里程碑日期');
    });

    item.querySelector('.btn-danger-ghost').addEventListener('click', () => {
      state.dashboard.milestones.splice(index, 1);
      saveState();
      renderMilestones();
    });

    container.appendChild(item);
  });
}

export function renderChecklist() {
  const state = getState();
  const listEl = document.getElementById('checklist-items');
  const textEl = document.getElementById('checklist-progress-text');
  const pctEl = document.getElementById('checklist-progress-pct');
  const barEl = document.getElementById('checklist-progress-bar');
  if (!listEl) return;

  const items = state.dashboard.checklist;
  const total = items.length;
  const done = items.filter(i => i.checked).length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  textEl.textContent = `已完成 ${done} / ${total} 項`;
  pctEl.textContent = `${pct}%`;
  barEl.style.width = `${pct}%`;

  listEl.innerHTML = '';
  items.forEach((chk, index) => {
    const li = document.createElement('li');
    li.className = `checklist-item${chk.checked ? ' checked' : ''}`;
    li.innerHTML = `
      <label>
        <input type="checkbox" ${chk.checked ? 'checked' : ''}>
        <span>${escapeHtml(chk.text)}</span>
      </label>
      <button type="button" class="btn btn-danger-ghost btn-sm" aria-label="刪除清單項目" title="刪除">✕</button>
    `;

    li.querySelector('input[type="checkbox"]').addEventListener('change', e => {
      state.dashboard.checklist[index].checked = e.target.checked;
      saveState();
      renderChecklist();
    });

    li.querySelector('.btn-danger-ghost').addEventListener('click', () => {
      state.dashboard.checklist.splice(index, 1);
      saveState();
      renderChecklist();
    });

    listEl.appendChild(li);
  });
}

export function setupDashboard() {
  const editForm = document.getElementById('countdown-edit-form');
  document.getElementById('btn-toggle-countdown-edit')?.addEventListener('click', () => {
    const state = getState();
    document.getElementById('input-target-event').value = state.dashboard.targetEvent;
    document.getElementById('input-target-date').value = state.dashboard.targetDate;
    editForm.classList.toggle('hidden');
  });

  document.getElementById('btn-cancel-countdown')?.addEventListener('click', () => {
    editForm.classList.add('hidden');
  });

  editForm?.addEventListener('submit', e => {
    e.preventDefault();
    const state = getState();
    state.dashboard.targetEvent = document.getElementById('input-target-event').value.trim() || '升中面試';
    state.dashboard.targetDate = document.getElementById('input-target-date').value;
    saveState();
    renderCountdown();
    editForm.classList.add('hidden');
    showToast('📅 已更新倒數目標日期！');
  });

  // Milestones add form
  const msForm = document.getElementById('milestone-add-form');
  document.getElementById('btn-add-milestone')?.addEventListener('click', () => {
    msForm.classList.toggle('hidden');
  });
  document.getElementById('btn-cancel-new-milestone')?.addEventListener('click', () => {
    msForm.classList.add('hidden');
  });
  msForm?.addEventListener('submit', e => {
    e.preventDefault();
    const state = getState();
    const title = document.getElementById('ms-title').value.trim();
    const date = document.getElementById('ms-date').value.trim();
    const desc = document.getElementById('ms-desc').value.trim();
    if (!title || !date) return;
    state.dashboard.milestones.push({
      id: `ms-${Date.now()}`,
      title,
      date,
      desc,
      done: false
    });
    msForm.reset();
    msForm.classList.add('hidden');
    saveState();
    renderMilestones();
    showToast('已加入新的里程碑！');
  });

  // Checklist add & reset
  document.getElementById('checklist-add-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const state = getState();
    const input = document.getElementById('input-new-checklist');
    const text = input.value.trim();
    if (!text) return;
    state.dashboard.checklist.push({ id: `chk-${Date.now()}`, text, checked: false });
    input.value = '';
    saveState();
    renderChecklist();
  });

  document.getElementById('btn-reset-checklist')?.addEventListener('click', () => {
    const state = getState();
    state.dashboard.checklist.forEach(item => { item.checked = false; });
    saveState();
    renderChecklist();
    showToast('已重設出發前清單勾選狀態');
  });
}

export const dashboardTab = {
  id: 'dashboard',
  init: setupDashboard,
  render() {
    renderCountdown();
    renderMilestones();
    renderChecklist();
  }
};
