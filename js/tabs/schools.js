/* ==========================================================================
   Tab 4 — Target Secondary Schools (Agent 04)
   ========================================================================== */

import { getState, getSeedData, saveState } from '../core/store.js';
import { escapeHtml } from '../core/utils.js';
import { openModal, closeModal, showToast } from '../core/ui.js';

let schoolViewMode = 'cards';
let schoolMoiFilter = 'all';

export function renderSchools() {
  const state = getState();
  const cardsContainer = document.getElementById('schools-cards-container');
  const tableContainer = document.getElementById('schools-table-container');
  if (!cardsContainer || !tableContainer) return;

  const filtered = state.schools.filter(sch => {
    if (schoolMoiFilter === 'all') return true;
    return sch.moi === schoolMoiFilter;
  });

  cardsContainer.classList.toggle('hidden', schoolViewMode !== 'cards');
  tableContainer.classList.toggle('hidden', schoolViewMode !== 'table');

  if (schoolViewMode === 'cards') {
    cardsContainer.innerHTML = '';
    if (filtered.length === 0) {
      cardsContainer.innerHTML = '<div class="empty-state">此篩選條件下未有學校，點擊上方「+ 新增目標中學」加入心儀學校！</div>';
      return;
    }

    filtered.forEach(sch => {
      const formatsHtml = (sch.interviewFormat || []).map(f => `<span class="badge badge-mint">${escapeHtml(f)}</span>`).join('');
      const card = document.createElement('article');
      card.className = 'school-card';
      card.innerHTML = `
        <div class="school-card-head">
          <div>
            <h3 class="school-name">${escapeHtml(sch.name)}</h3>
            ${sch.englishName ? `<div class="school-en-name">${escapeHtml(sch.englishName)}</div>` : ''}
          </div>
          <span class="badge badge-forest">${escapeHtml(sch.moi)}</span>
        </div>
        <div class="school-meta-row">
          ${sch.district ? `<span class="badge badge-amber">📍 ${escapeHtml(sch.district)}</span>` : ''}
          ${sch.schoolType ? `<span class="badge badge-mint">${escapeHtml(sch.schoolType)}</span>` : ''}
          ${formatsHtml}
        </div>
        <div class="school-detail-block">
          <strong>辦學特色與課程亮點</strong>
          <span>${escapeHtml(sch.features || '暫未填寫')}</span>
        </div>
        ${sch.interviewNotes ? `
        <div class="school-detail-block">
          <strong>面試觀察重點</strong>
          <span>${escapeHtml(sch.interviewNotes)}</span>
        </div>` : ''}
        <div class="school-why-box">
          <label>💬 為什麼選讀本校（可直接編輯筆記）</label>
          <textarea class="textarea school-why-textarea">${escapeHtml(sch.whyThisSchool || '')}</textarea>
        </div>
        <div class="school-card-footer">
          <button type="button" class="btn btn-outline btn-sm btn-edit-school">✏️ 編輯資料</button>
          <button type="button" class="btn btn-danger-ghost btn-sm btn-delete-school">刪除</button>
        </div>
      `;

      card.querySelector('.school-why-textarea').addEventListener('input', e => {
        const target = state.schools.find(s => s.id === sch.id);
        if (target) {
          target.whyThisSchool = e.target.value;
          saveState();
        }
      });

      card.querySelector('.btn-edit-school').addEventListener('click', () => openSchoolModal(sch));
      card.querySelector('.btn-delete-school').addEventListener('click', () => {
        if (!confirm(`確定要從清單移除「${sch.name}」嗎？`)) return;
        state.schools = state.schools.filter(s => s.id !== sch.id);
        saveState();
        renderSchools();
        showToast('已移除該學校紀錄');
      });

      cardsContainer.appendChild(card);
    });
  } else {
    if (filtered.length === 0) {
      tableContainer.innerHTML = '<div class="empty-state">此篩選條件下未有學校。</div>';
      return;
    }
    const rowsHtml = filtered.map(sch => `
      <tr>
        <td>
          <strong>${escapeHtml(sch.name)}</strong>
          ${sch.englishName ? `<div class="helper-text">${escapeHtml(sch.englishName)}</div>` : ''}
        </td>
        <td>${escapeHtml(sch.district || '-')}<br><span class="helper-text">${escapeHtml(sch.schoolType || '')}</span></td>
        <td><span class="badge badge-forest">${escapeHtml(sch.moi)}</span></td>
        <td>${escapeHtml(sch.features || '-')}</td>
        <td>${(sch.interviewFormat || []).map(f => `<span class="badge badge-mint">${escapeHtml(f)}</span>`).join(' ')}</td>
        <td>${escapeHtml(sch.whyThisSchool || '-')}</td>
        <td>
          <button type="button" class="btn btn-outline btn-sm table-edit-btn" data-sch-id="${escapeHtml(sch.id)}">編輯</button>
        </td>
      </tr>
    `).join('');

    tableContainer.innerHTML = `
      <table class="schools-table">
        <thead>
          <tr>
            <th>學校名稱</th>
            <th>地區 / 類別</th>
            <th>教學語言</th>
            <th>辦學特色</th>
            <th>面試形式</th>
            <th>為什麼選讀本校筆記</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    tableContainer.querySelectorAll('.table-edit-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const sch = state.schools.find(s => s.id === btn.dataset.schId);
        if (sch) openSchoolModal(sch);
      });
    });
  }
}

export function openSchoolModal(school = null) {
  document.getElementById('school-edit-id').value = school ? school.id : '';
  document.getElementById('school-modal-title').textContent = school ? `✏️ 編輯：${school.name}` : '🏫 新增目標中學';
  document.getElementById('sch-name').value = school ? school.name : '';
  document.getElementById('sch-en-name').value = school ? (school.englishName || '') : '';
  document.getElementById('sch-district').value = school ? (school.district || '') : '';
  document.getElementById('sch-type').value = school ? (school.schoolType || '') : '';
  document.getElementById('sch-moi').value = school ? (school.moi || 'EMI') : 'EMI';
  document.getElementById('sch-features').value = school ? (school.features || '') : '';
  document.getElementById('sch-interview-notes').value = school ? (school.interviewNotes || '') : '';
  document.getElementById('sch-why').value = school ? (school.whyThisSchool || '') : '';

  const formats = school && Array.isArray(school.interviewFormat) ? school.interviewFormat : ['個人面試'];
  document.querySelectorAll('#sch-format-group input[type="checkbox"]').forEach(cb => {
    cb.checked = formats.includes(cb.value);
  });

  openModal('school-modal');
}

export function setupSchools() {
  document.querySelectorAll('#school-moi-filter .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      schoolMoiFilter = btn.dataset.moi;
      document.querySelectorAll('#school-moi-filter .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderSchools();
    });
  });

  document.querySelectorAll('#school-view-toggle .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      schoolViewMode = btn.dataset.view;
      document.querySelectorAll('#school-view-toggle .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderSchools();
    });
  });

  document.getElementById('btn-add-school')?.addEventListener('click', () => openSchoolModal(null));

  document.getElementById('btn-reset-schools')?.addEventListener('click', () => {
    if (!confirm('確定要還原預設的 5 間目標中學資料嗎？（自訂新增的學校將會被預設清單取代）')) return;
    const state = getState();
    const seedData = getSeedData();
    state.schools = structuredClone(seedData.schools.schools || []);
    saveState();
    renderSchools();
    showToast('已還原預設 5 間目標中學！');
  });

  document.getElementById('school-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const state = getState();
    const editId = document.getElementById('school-edit-id').value;
    const formats = Array.from(document.querySelectorAll('#sch-format-group input[type="checkbox"]:checked')).map(cb => cb.value);

    const schoolData = {
      id: editId || `sch-${Date.now()}`,
      name: document.getElementById('sch-name').value.trim(),
      englishName: document.getElementById('sch-en-name').value.trim(),
      district: document.getElementById('sch-district').value.trim(),
      schoolType: document.getElementById('sch-type').value.trim(),
      moi: document.getElementById('sch-moi').value,
      features: document.getElementById('sch-features').value.trim(),
      interviewFormat: formats.length ? formats : ['個人面試'],
      interviewNotes: document.getElementById('sch-interview-notes').value.trim(),
      whyThisSchool: document.getElementById('sch-why').value.trim()
    };

    if (!schoolData.name) return;

    if (editId) {
      const idx = state.schools.findIndex(s => s.id === editId);
      if (idx >= 0) state.schools[idx] = schoolData;
    } else {
      state.schools.push(schoolData);
    }

    saveState();
    renderSchools();
    closeModal('school-modal');
    showToast(editId ? '已更新學校資料！' : '已新增目標中學！');
  });
}

export const schoolsTab = {
  id: 'schools',
  init: setupSchools,
  render: renderSchools
};
