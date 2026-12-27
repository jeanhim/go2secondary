/* ==========================================================================
   Tab 4 — Target Secondary Schools (Agent 04)
   ========================================================================== */

import { getState, getSeedData, saveState, SCHOOLS_SEED_VERSION } from '../core/store.js';
import { escapeHtml } from '../core/utils.js';
import { openModal, closeModal, showToast, switchTab } from '../core/ui.js';
import { tr, tText, tEnum, tSchoolType, isEnglish } from '../core/i18n.js';

let schoolViewMode = 'cards';
let schoolMoiFilter = 'all';
let schoolDistrictFilter = 'all';
let schoolPriorityFilter = 'all';
let schoolSearchQuery = '';
let selectedCompareIds = [];
let isComparePanelOpen = false;

const PRIORITY_RANK = { dp1: 1, dp2: 2, wishlist: 3, '': 4 };

function safeExternalUrl(raw) {
  const s = String(raw || '').trim();
  return /^https?:\/\//i.test(s) ? s : '';
}

function getPriorityLabel(priority) {
  if (priority === 'dp1') return tr('🥇 自行第 1 志願', '🥇 DP Choice #1');
  if (priority === 'dp2') return tr('🥈 自行第 2 志願', '🥈 DP Choice #2');
  if (priority === 'wishlist') return tr('⭐ 心儀備選', '⭐ Shortlisted');
  return '';
}

function matchesSchoolSearch(sch, query) {
  if (!query) return true;
  const hay = [
    sch.name,
    sch.englishName,
    sch.district,
    sch.schoolType,
    sch.moi,
    sch.moiNote,
    sch.features,
    sch.mottoVision,
    sch.extracurriculars,
    sch.facilities,
    sch.ethosReligion,
    sch.interviewNotes,
    sch.transport,
    sch.tuitionNote,
    sch.admissionWeights
  ].map(v => String(v || '').toLowerCase()).join(' ');
  return hay.includes(query);
}

function launchWhySchoolPractice(sch) {
  const enMode = isEnglish();
  const displayName = enMode ? (sch.englishName || sch.name) : sch.name;
  const myNote = String(sch.whyThisSchool || '').trim();
  const promptText = enMode
    ? `Why do you want to study at ${displayName}? (About 1 minute)`
    : `請分享：你為什麼想入讀「${sch.name}」？（約 1 分鐘）`;
  const framework = myNote
    ? [
        tr(`你的個人選校筆記：${myNote}`, `Your note: ${myNote}`),
        tr('連結學校特色／校訓與你的個人興趣或強項', 'Connect school highlights or motto to your strengths'),
        tr('表達希望加入的學會／團隊與未來貢獻', 'Mention a club or team you hope to join')
      ]
    : [
        tr(`先點出對「${sch.name}」最欣賞的 1–2 個特色（課程、校風或課外活動）`, `Pick 1–2 highlights you admire about ${displayName}`),
        tr('連結自己的興趣、強項或小學經歷', 'Connect to your strengths or primary school experiences'),
        tr('真誠表達入讀後的期待與目標', 'Close with what you hope to contribute and learn')
      ];

  switchTab('practice', {
    timerSeconds: 60,
    focusQuestion: {
      id: `why-${sch.id}`,
      lang: enMode ? 'en' : 'zh',
      category: tr('選校動機', 'Why This School'),
      question: promptText,
      framework,
      tip: sch.interviewNotes
        ? tr(`面試留意：${sch.interviewNotes}`, `Interview note: ${tText(sch.interviewNotes)}`)
        : tr('切忌背誦官網宣傳句，用自己真實的語氣和例子打動老師！', 'Avoid copying website slogans — share genuine reasons in your own voice!')
    },
    practiceToast: tr(
      `🎯 已載入「${sch.name}」選校動機練習與 1 分鐘計時！`,
      `🎯 Loaded "${displayName}" interview prompt with 1-min timer!`
    )
  });
}

function toggleCompareSchool(schoolId) {
  const idx = selectedCompareIds.indexOf(schoolId);
  if (idx >= 0) {
    selectedCompareIds.splice(idx, 1);
    if (selectedCompareIds.length < 2) {
      isComparePanelOpen = false;
    }
  } else {
    if (selectedCompareIds.length >= 3) {
      showToast(tr('最多可同時對比 3 間目標中學，請先取消其中一間。', 'You can compare up to 3 schools at once. Unselect one first.'));
      return;
    }
    selectedCompareIds.push(schoolId);
  }
  renderSchools();
}

function renderCompareTray(allSchools) {
  const tray = document.getElementById('school-compare-tray');
  if (!tray) return;

  // Keep only IDs that still exist
  const validSet = new Set(allSchools.map(s => s.id));
  selectedCompareIds = selectedCompareIds.filter(id => validSet.has(id));

  if (selectedCompareIds.length === 0) {
    tray.classList.add('hidden');
    tray.innerHTML = '';
    return;
  }

  const enMode = isEnglish();
  const chipsHtml = selectedCompareIds.map(id => {
    const s = allSchools.find(item => item.id === id);
    if (!s) return '';
    const title = enMode ? (s.englishName || s.name) : tText(s.name);
    return `
      <span class="compare-chip">
        <span>${escapeHtml(title)}</span>
        <button type="button" class="compare-chip-remove" data-remove-compare="${escapeHtml(id)}" aria-label="${escapeHtml(tr('移除對比', 'Remove'))}">✕</button>
      </span>
    `;
  }).join('');

  const canCompare = selectedCompareIds.length >= 2;
  tray.classList.remove('hidden');
  tray.innerHTML = `
    <div class="compare-tray-chips">
      <span class="compare-tray-label">${escapeHtml(tr(`已選 ${selectedCompareIds.length} / 3 間：`, `Selected ${selectedCompareIds.length} / 3:`))}</span>
      ${chipsHtml}
    </div>
    <div class="compare-tray-actions">
      <button type="button" class="btn btn-primary btn-sm" id="btn-open-compare" ${canCompare ? '' : 'disabled'}>
        ${escapeHtml(isComparePanelOpen
          ? tr('🙈 收合對比表', '🙈 Hide Comparison')
          : tr(`⚖️ 並排對比（${selectedCompareIds.length} / 3）`, `⚖️ Compare (${selectedCompareIds.length} / 3)`))}
      </button>
      <button type="button" class="btn btn-ghost btn-sm" id="btn-clear-compare">${escapeHtml(tr('清除勾選', 'Clear Selection'))}</button>
    </div>
  `;

  tray.querySelectorAll('[data-remove-compare]').forEach(btn => {
    btn.addEventListener('click', () => toggleCompareSchool(btn.dataset.removeCompare));
  });

  tray.querySelector('#btn-open-compare')?.addEventListener('click', () => {
    if (selectedCompareIds.length < 2) {
      showToast(tr('請至少勾選 2 間目標中學以進行並排對比。', 'Select at least 2 schools to compare side by side.'));
      return;
    }
    isComparePanelOpen = !isComparePanelOpen;
    renderComparePanel(allSchools);
    renderCompareTray(allSchools);
    if (isComparePanelOpen) {
      document.getElementById('school-compare-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });

  tray.querySelector('#btn-clear-compare')?.addEventListener('click', () => {
    selectedCompareIds = [];
    isComparePanelOpen = false;
    renderSchools();
  });
}

function renderComparePanel(allSchools) {
  const panel = document.getElementById('school-compare-panel');
  const content = document.getElementById('school-compare-content');
  if (!panel || !content) return;

  const picked = selectedCompareIds
    .map(id => allSchools.find(s => s.id === id))
    .filter(Boolean);

  if (!isComparePanelOpen || picked.length < 2) {
    panel.classList.add('hidden');
    content.innerHTML = '';
    return;
  }

  panel.classList.remove('hidden');
  const enMode = isEnglish();
  const rows = [
    {
      label: tr('地區與交通', 'District & Transport'),
      render: s => `${escapeHtml(tEnum('district', s.district) || '-')}<div class="helper-text">${escapeHtml(tText(s.transport) || tr('待補充', 'Not added'))}</div>`
    },
    {
      label: tr('教學語言', 'MOI'),
      render: s => `<span class="badge badge-forest">${escapeHtml(s.moi === '中英並重' ? tr('中英並重', 'Bilingual') : s.moi)}</span>`
    },
    {
      label: tr('類別與學費參考', 'Type & Tuition'),
      render: s => `${escapeHtml(tSchoolType(s.schoolType || '-'))}<div class="helper-text">${escapeHtml(tText(s.tuitionNote) || tr('以校網公佈為準', 'See school website'))}</div>`
    },
    {
      label: tr('自行收生比重參考', 'Admission Weights'),
      render: s => escapeHtml(tText(s.admissionWeights) || tr('以校網最新公佈為準', 'See latest school website'))
    },
    {
      label: tr('面試形式', 'Interview Formats'),
      render: s => (s.interviewFormat || []).map(f => `<span class="badge badge-mint">${escapeHtml(tEnum('interviewFormat', f))}</span>`).join(' ') || '-'
    },
    {
      label: tr('面試觀察重點', 'Interview Notes'),
      render: s => escapeHtml(tText(s.interviewNotes) || '-')
    },
    {
      label: tr('辦學特色與校訓', 'Highlights & Motto'),
      render: s => `${escapeHtml(tText(s.features) || '-')}${s.mottoVision ? `<div class="helper-text">📜 ${escapeHtml(tText(s.mottoVision))}</div>` : ''}`
    },
    {
      label: tr('我的選讀理由筆記', 'Why This School'),
      render: s => escapeHtml(tText(s.whyThisSchool) || tr('未填寫個人筆記', 'No personal note yet'))
    }
  ];

  const headerCols = picked.map(s => {
    const title = enMode ? (s.englishName || s.name) : tText(s.name);
    const pLabel = getPriorityLabel(s.priority);
    const safeUrl = safeExternalUrl(s.websiteUrl);
    return `
      <th>
        <div class="compare-col-head">
          ${pLabel ? `<span class="badge badge-amber">${escapeHtml(pLabel)}</span>` : ''}
          <strong>${escapeHtml(title)}</strong>
          <div class="compare-col-links">
            ${safeUrl ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="compare-ext-link">${escapeHtml(tr('官網 ↗', 'Site ↗'))}</a>` : ''}
            <button type="button" class="btn btn-soft btn-sm compare-practice-btn" data-compare-practice="${escapeHtml(s.id)}">${escapeHtml(tr('🎙️ 練選校', '🎙️ Practise'))}</button>
          </div>
        </div>
      </th>
    `;
  }).join('');

  const bodyRows = rows.map(row => `
    <tr>
      <th scope="row" class="compare-row-label">${escapeHtml(row.label)}</th>
      ${picked.map(s => `<td>${row.render(s)}</td>`).join('')}
    </tr>
  `).join('');

  content.innerHTML = `
    <table class="compare-table">
      <thead>
        <tr>
          <th class="compare-corner">${escapeHtml(tr('比較項目', 'Criteria'))}</th>
          ${headerCols}
        </tr>
      </thead>
      <tbody>${bodyRows}</tbody>
    </table>
  `;

  content.querySelectorAll('[data-compare-practice]').forEach(btn => {
    btn.addEventListener('click', () => {
      const sch = allSchools.find(s => s.id === btn.dataset.comparePractice);
      if (sch) launchWhySchoolPractice(sch);
    });
  });
}

export function renderSchools() {
  const state = getState();
  const cardsContainer = document.getElementById('schools-cards-container');
  const tableContainer = document.getElementById('schools-table-container');
  const countEl = document.getElementById('schools-result-count');
  if (!cardsContainer || !tableContainer) return;

  renderCompareTray(state.schools);
  renderComparePanel(state.schools);

  const q = schoolSearchQuery.trim().toLowerCase();
  const filtered = state.schools
    .filter(sch => {
      if (schoolMoiFilter !== 'all' && sch.moi !== schoolMoiFilter) return false;
      if (schoolDistrictFilter !== 'all' && !String(sch.district || '').includes(schoolDistrictFilter)) return false;
      if (schoolPriorityFilter === 'starred' && !sch.priority) return false;
      if (!matchesSchoolSearch(sch, q)) return false;
      return true;
    })
    .slice()
    .sort((a, b) => {
      const ra = PRIORITY_RANK[a.priority || ''] || 4;
      const rb = PRIORITY_RANK[b.priority || ''] || 4;
      return ra - rb;
    });

  if (countEl) {
    countEl.textContent = tr(
      `顯示 ${filtered.length} / ${state.schools.length} 間`,
      `Showing ${filtered.length} / ${state.schools.length}`
    );
  }

  cardsContainer.classList.toggle('hidden', schoolViewMode !== 'cards');
  tableContainer.classList.toggle('hidden', schoolViewMode !== 'table');

  const enMode = isEnglish();

  if (schoolViewMode === 'cards') {
    cardsContainer.innerHTML = '';
    if (filtered.length === 0) {
      cardsContainer.innerHTML = `<div class="empty-state">${escapeHtml(tr('此篩選條件下未有學校，試試清除篩選或點擊上方「+ 新增目標中學」！', 'No schools match these filters. Clear filters or tap "+ Add Target School" above!'))}</div>`;
      return;
    }

    filtered.forEach(sch => {
      const primaryTitle = enMode ? (sch.englishName || sch.name) : tText(sch.name);
      const secondaryTitle = enMode ? (sch.englishName ? sch.name : '') : (sch.englishName || '');
      const priority = sch.priority || '';
      const isCompared = selectedCompareIds.includes(sch.id);
      const safeUrl = safeExternalUrl(sch.websiteUrl);
      const formatsHtml = (sch.interviewFormat || [])
        .map(f => `<span class="badge badge-mint">${escapeHtml(tEnum('interviewFormat', f))}</span>`)
        .join('');
      const card = document.createElement('article');
      card.className = `school-card${priority ? ` is-priority-${priority}` : ''}${isCompared ? ' is-compared' : ''}`;
      card.dataset.schoolId = sch.id;

      const researchFields = [
        { label: tr('申請中學原因', 'Why Apply'), value: sch.whyThisSchool },
        { label: tr('蒐集途徑', 'Research Sources'), value: sch.researchSources },
        { label: tr('辦學理念與校訓', 'Motto & Vision'), value: sch.mottoVision },
        { label: tr('課程特色', 'Programme Highlights'), value: sch.features },
        { label: tr('課外活動與校隊', 'Clubs & Teams'), value: sch.extracurriculars },
        { label: tr('校園設施', 'Campus Facilities'), value: sch.facilities },
        { label: tr('師生關係', 'Teacher-Student Bond'), value: sch.teacherStudentRelation },
        { label: tr('校風與宗教背景', 'Ethos & Religion'), value: sch.ethosReligion }
      ];
      const filledCount = researchFields.filter(f => String(f.value || '').trim()).length;
      const researchItemsHtml = researchFields.map(f => `
        <div class="school-research-item">
          <span class="school-research-lbl">${escapeHtml(f.label)}</span>
          <span class="school-research-val">${escapeHtml(tText(String(f.value || '').trim()) || tr('待補填', 'Not filled'))}</span>
        </div>
      `).join('');

      card.innerHTML = `
        <div class="school-card-head">
          <div>
            <h3 class="school-name">${escapeHtml(primaryTitle)}</h3>
            ${secondaryTitle ? `<div class="school-en-name">${escapeHtml(secondaryTitle)}</div>` : ''}
          </div>
          <div class="school-head-badges">
            <span class="badge badge-forest">${escapeHtml(sch.moi === '中英並重' ? tr('中英並重', 'Bilingual') : sch.moi)}</span>
          </div>
        </div>

        <div class="school-priority-row">
          <label class="school-priority-label">
            <span>${escapeHtml(tr('志願：', 'Priority:'))}</span>
            <select class="input school-priority-select" aria-label="${escapeHtml(tr('設定志願優先次序', 'Set priority ranking'))}">
              <option value="" ${priority === '' ? 'selected' : ''}>${escapeHtml(tr('未標記', 'Unstarred'))}</option>
              <option value="dp1" ${priority === 'dp1' ? 'selected' : ''}>${escapeHtml(tr('🥇 自行第 1 志願', '🥇 DP Choice #1'))}</option>
              <option value="dp2" ${priority === 'dp2' ? 'selected' : ''}>${escapeHtml(tr('🥈 自行第 2 志願', '🥈 DP Choice #2'))}</option>
              <option value="wishlist" ${priority === 'wishlist' ? 'selected' : ''}>${escapeHtml(tr('⭐ 心儀備選', '⭐ Shortlisted'))}</option>
            </select>
          </label>
          <button type="button" class="btn btn-sm ${isCompared ? 'btn-accent' : 'btn-outline'} btn-toggle-compare" aria-pressed="${isCompared ? 'true' : 'false'}">
            ${escapeHtml(isCompared ? tr('✓ 已選對比', '✓ Comparing') : tr('⚖️ 加入對比', '⚖️ Compare'))}
          </button>
        </div>

        <div class="school-meta-row">
          ${sch.district ? `<span class="badge badge-amber">📍 ${escapeHtml(tEnum('district', sch.district))}</span>` : ''}
          ${sch.schoolType ? `<span class="badge badge-mint">${escapeHtml(tSchoolType(sch.schoolType))}</span>` : ''}
          ${formatsHtml}
        </div>

        ${(sch.transport || sch.tuitionNote || sch.admissionWeights || safeUrl) ? `<div class="school-hard-info">
          ${sch.transport ? `<div class="school-hard-item"><strong>${escapeHtml(tr('🚇 交通：', '🚇 Transport:'))}</strong><span>${escapeHtml(tText(sch.transport))}</span></div>` : ''}
          ${sch.tuitionNote ? `<div class="school-hard-item"><strong>${escapeHtml(tr('💰 學費：', '💰 Tuition:'))}</strong><span>${escapeHtml(tText(sch.tuitionNote))}</span></div>` : ''}
          ${sch.admissionWeights ? `<div class="school-hard-item"><strong>${escapeHtml(tr('📊 收生比重：', '📊 Weights:'))}</strong><span>${escapeHtml(tText(sch.admissionWeights))}</span></div>` : ''}
          ${safeUrl ? `<div class="school-hard-item school-website-row"><a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="school-official-link">${escapeHtml(tr('🔗 前往官方網站核對最新招生資訊 ↗', '🔗 Official School Website ↗'))}</a></div>` : ''}
        </div>` : ''}

        <div class="school-detail-block">
          <strong>${escapeHtml(tr('辦學特色與課程亮點', 'Programme Highlights'))}</strong>
          <span>${escapeHtml(tText(sch.features) || tr('暫未填寫', 'Not provided'))}</span>
        </div>
        ${sch.interviewNotes ? `
        <div class="school-detail-block">
          <strong>${escapeHtml(tr('面試觀察重點', 'Interview Notes'))}</strong>
          <span>${escapeHtml(tText(sch.interviewNotes))}</span>
        </div>` : ''}
        <details class="school-research-drawer">
          <summary>${escapeHtml(tr(`🔎 目標中學 8 項深度資料蒐集表（已填 ${filledCount} / 8 項）`, `🔎 8-Point Research Checklist (${filledCount} / 8 filled)`))}</summary>
          <div class="school-research-grid">${researchItemsHtml}</div>
          <div class="school-research-actions">
            <button type="button" class="btn btn-soft btn-sm btn-fill-research">${escapeHtml(tr('✏️ 補填／編輯 8 項資料', '✏️ Edit 8-Point Notes'))}</button>
          </div>
        </details>
        <div class="school-why-box">
          <label>${escapeHtml(tr('💬 為什麼選讀本校（可直接編輯筆記）', '💬 Why This School? (editable note)'))}</label>
          <textarea class="textarea school-why-textarea">${escapeHtml(tText(sch.whyThisSchool || ''))}</textarea>
        </div>
        <div class="school-card-footer">
          <div class="school-card-footer-left">
            <button type="button" class="btn btn-primary btn-sm btn-practice-why">${escapeHtml(tr('🎙️ 練「選讀本校」', '🎙️ Practise "Why Us"'))}</button>
            <button type="button" class="btn btn-soft btn-sm btn-report-interview">${escapeHtml(tr('📝 面試完回報真題', '📝 Report Questions'))}</button>
          </div>
          <div class="school-card-footer-right">
            <button type="button" class="btn btn-outline btn-sm btn-edit-school">${escapeHtml(tr('✏️ 編輯資料', '✏️ Edit'))}</button>
            <button type="button" class="btn btn-danger-ghost btn-sm btn-delete-school">${escapeHtml(tr('刪除', 'Delete'))}</button>
          </div>
        </div>
      `;

      card.querySelector('.school-priority-select')?.addEventListener('change', e => {
        const target = state.schools.find(s => s.id === sch.id);
        if (target) {
          target.priority = e.target.value;
          saveState();
          renderSchools();
          if (target.priority) {
            showToast(tr(`已將「${target.name}」標記並置頂！`, `Pinned "${target.englishName || target.name}" to top!`));
          }
        }
      });

      card.querySelector('.btn-toggle-compare')?.addEventListener('click', () => toggleCompareSchool(sch.id));
      card.querySelector('.btn-practice-why')?.addEventListener('click', () => launchWhySchoolPractice(sch));
      card.querySelector('.btn-report-interview')?.addEventListener('click', () => {
        switchTab('wishing-well', {
          category: 'admin_info',
          adminSubmode: 'interview_report',
          schoolName: sch.name
        });
      });

      card.querySelector('.school-why-textarea').addEventListener('input', e => {
        const target = state.schools.find(s => s.id === sch.id);
        if (target) {
          target.whyThisSchool = e.target.value;
          saveState();
        }
      });

      card.querySelector('.btn-fill-research')?.addEventListener('click', () => openSchoolModal(sch));
      card.querySelector('.btn-edit-school').addEventListener('click', () => openSchoolModal(sch));
      card.querySelector('.btn-delete-school').addEventListener('click', () => {
        if (!confirm(tr(`確定要從清單移除「${sch.name}」嗎？`, `Remove "${sch.englishName || sch.name}" from your list?`))) return;
        state.schools = state.schools.filter(s => s.id !== sch.id);
        selectedCompareIds = selectedCompareIds.filter(id => id !== sch.id);
        saveState();
        renderSchools();
        showToast(tr('已移除該學校紀錄', 'School removed.'));
      });

      cardsContainer.appendChild(card);
    });
  } else {
    if (filtered.length === 0) {
      tableContainer.innerHTML = `<div class="empty-state">${escapeHtml(tr('此篩選條件下未有學校。', 'No schools match these filters.'))}</div>`;
      return;
    }
    const rowsHtml = filtered.map(sch => {
      const primaryTitle = enMode ? (sch.englishName || sch.name) : tText(sch.name);
      const secondaryTitle = enMode ? (sch.englishName ? sch.name : '') : (sch.englishName || '');
      const moiLabel = sch.moi === '中英並重' ? tr('中英並重', 'Bilingual') : sch.moi;
      const pLabel = getPriorityLabel(sch.priority);
      const safeUrl = safeExternalUrl(sch.websiteUrl);
      const isCompared = selectedCompareIds.includes(sch.id);
      return `
      <tr>
        <td>
          ${pLabel ? `<div><span class="badge badge-amber">${escapeHtml(pLabel)}</span></div>` : ''}
          <strong>${escapeHtml(primaryTitle)}</strong>
          ${secondaryTitle ? `<div class="helper-text">${escapeHtml(secondaryTitle)}</div>` : ''}
          ${safeUrl ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="compare-ext-link">${escapeHtml(tr('官網 ↗', 'Site ↗'))}</a>` : ''}
        </td>
        <td>${escapeHtml(tEnum('district', sch.district) || '-')}<br><span class="helper-text">${escapeHtml(tSchoolType(sch.schoolType || ''))}</span><br><span class="helper-text">${escapeHtml(tText(sch.transport || ''))}</span></td>
        <td><span class="badge badge-forest">${escapeHtml(moiLabel)}</span><div class="helper-text">${escapeHtml(tText(sch.tuitionNote || ''))}</div></td>
        <td>${escapeHtml(tText(sch.features) || '-')}</td>
        <td>${(sch.interviewFormat || []).map(f => `<span class="badge badge-mint">${escapeHtml(tEnum('interviewFormat', f))}</span>`).join(' ')}</td>
        <td>${escapeHtml(tText(sch.whyThisSchool) || '-')}</td>
        <td>
          <div class="table-actions-col">
            <button type="button" class="btn btn-sm ${isCompared ? 'btn-accent' : 'btn-outline'} table-compare-btn" data-sch-id="${escapeHtml(sch.id)}">${escapeHtml(isCompared ? tr('✓ 對比', '✓ Picked') : tr('⚖️ 對比', '⚖️ Compare'))}</button>
            <button type="button" class="btn btn-soft btn-sm table-practice-btn" data-sch-id="${escapeHtml(sch.id)}">${escapeHtml(tr('🎙️ 練題', '🎙️ Practise'))}</button>
            <button type="button" class="btn btn-soft btn-sm table-report-btn" data-sch-id="${escapeHtml(sch.id)}">${escapeHtml(tr('📝 回報真題', '📝 Report Qs'))}</button>
            <button type="button" class="btn btn-outline btn-sm table-edit-btn" data-sch-id="${escapeHtml(sch.id)}">${escapeHtml(tr('編輯', 'Edit'))}</button>
          </div>
        </td>
      </tr>
    `;
    }).join('');

    tableContainer.innerHTML = `
      <table class="schools-table">
        <thead>
          <tr>
            <th>${escapeHtml(tr('學校名稱', 'School'))}</th>
            <th>${escapeHtml(tr('地區 / 類別 / 交通', 'District / Type / Transport'))}</th>
            <th>${escapeHtml(tr('教學語言 / 學費', 'MOI / Tuition'))}</th>
            <th>${escapeHtml(tr('辦學特色', 'Highlights'))}</th>
            <th>${escapeHtml(tr('面試形式', 'Formats'))}</th>
            <th>${escapeHtml(tr('為什麼選讀本校筆記', 'Why This School'))}</th>
            <th>${escapeHtml(tr('操作', 'Action'))}</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    tableContainer.querySelectorAll('.table-compare-btn').forEach(btn => {
      btn.addEventListener('click', () => toggleCompareSchool(btn.dataset.schId));
    });
    tableContainer.querySelectorAll('.table-practice-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const sch = state.schools.find(s => s.id === btn.dataset.schId);
        if (sch) launchWhySchoolPractice(sch);
      });
    });
    tableContainer.querySelectorAll('.table-report-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const sch = state.schools.find(s => s.id === btn.dataset.schId);
        if (sch) {
          switchTab('wishing-well', {
            category: 'admin_info',
            adminSubmode: 'interview_report',
            schoolName: sch.name
          });
        }
      });
    });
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
  document.getElementById('school-modal-title').textContent = school
    ? tr(`✏️ 編輯：${school.name}`, `✏️ Edit: ${school.englishName || school.name}`)
    : tr('🏫 新增目標中學', '🏫 Add Target School');
  document.getElementById('sch-name').value = school ? school.name : '';
  document.getElementById('sch-en-name').value = school ? (school.englishName || '') : '';
  document.getElementById('sch-district').value = school ? (school.district || '') : '';
  document.getElementById('sch-type').value = school ? (school.schoolType || '') : '';
  document.getElementById('sch-moi').value = school ? (school.moi || 'EMI') : 'EMI';
  document.getElementById('sch-features').value = school ? (school.features || '') : '';
  document.getElementById('sch-interview-notes').value = school ? (school.interviewNotes || '') : '';
  document.getElementById('sch-priority').value = school ? (school.priority || '') : '';
  document.getElementById('sch-website').value = school ? (school.websiteUrl || '') : '';
  document.getElementById('sch-transport').value = school ? (school.transport || '') : '';
  document.getElementById('sch-tuition').value = school ? (school.tuitionNote || '') : '';
  document.getElementById('sch-admission-weights').value = school ? (school.admissionWeights || '') : '';
  document.getElementById('sch-research-sources').value = school ? (school.researchSources || '') : '';
  document.getElementById('sch-motto-vision').value = school ? (school.mottoVision || '') : '';
  document.getElementById('sch-extracurriculars').value = school ? (school.extracurriculars || '') : '';
  document.getElementById('sch-facilities').value = school ? (school.facilities || '') : '';
  document.getElementById('sch-teacher-student').value = school ? (school.teacherStudentRelation || '') : '';
  document.getElementById('sch-ethos-religion').value = school ? (school.ethosReligion || '') : '';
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

  document.querySelectorAll('#school-district-filter .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      schoolDistrictFilter = btn.dataset.district;
      document.querySelectorAll('#school-district-filter .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderSchools();
    });
  });

  document.querySelectorAll('#school-priority-filter .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      schoolPriorityFilter = btn.dataset.priority || 'all';
      document.querySelectorAll('#school-priority-filter .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderSchools();
    });
  });

  document.getElementById('btn-close-compare')?.addEventListener('click', () => {
    isComparePanelOpen = false;
    renderSchools();
  });

  document.getElementById('school-search-input')?.addEventListener('input', e => {
    schoolSearchQuery = e.target.value;
    renderSchools();
  });

  document.getElementById('btn-add-school')?.addEventListener('click', () => openSchoolModal(null));

  document.getElementById('btn-reset-schools')?.addEventListener('click', () => {
    const seedData = getSeedData();
    const defaultSchools = seedData.schools.schools || [];
    const count = defaultSchools.length;
    if (!confirm(tr(`確定要還原預設的 ${count} 間目標中學資料嗎？（自訂新增的學校將會被預設清單取代）`, `Restore the ${count} default target schools? Custom added schools will be replaced.`))) return;
    const state = getState();
    state.schools = structuredClone(defaultSchools);
    state.schoolsSeedVersion = SCHOOLS_SEED_VERSION;
    schoolMoiFilter = 'all';
    schoolDistrictFilter = 'all';
    schoolPriorityFilter = 'all';
    schoolSearchQuery = '';
    selectedCompareIds = [];
    isComparePanelOpen = false;
    document.querySelectorAll('#school-moi-filter .pill-btn').forEach(b => b.classList.toggle('active', b.dataset.moi === 'all'));
    document.querySelectorAll('#school-district-filter .pill-btn').forEach(b => b.classList.toggle('active', b.dataset.district === 'all'));
    document.querySelectorAll('#school-priority-filter .pill-btn').forEach(b => b.classList.toggle('active', b.dataset.priority === 'all'));
    const searchInput = document.getElementById('school-search-input');
    if (searchInput) searchInput.value = '';
    saveState();
    renderSchools();
    showToast(tr(`已還原預設 ${count} 間目標中學！`, `Restored ${count} default schools!`));
  });

  document.getElementById('school-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const state = getState();
    const editId = document.getElementById('school-edit-id').value;
    const formats = Array.from(document.querySelectorAll('#sch-format-group input[type="checkbox"]:checked')).map(cb => cb.value);

    const existing = editId ? state.schools.find(s => s.id === editId) : null;
    const rawUrl = document.getElementById('sch-website').value.trim();
    const schoolData = {
      ...(existing || {}),
      id: editId || `sch-${Date.now()}`,
      name: document.getElementById('sch-name').value.trim(),
      englishName: document.getElementById('sch-en-name').value.trim(),
      district: document.getElementById('sch-district').value.trim(),
      schoolType: document.getElementById('sch-type').value.trim(),
      moi: document.getElementById('sch-moi').value,
      features: document.getElementById('sch-features').value.trim(),
      interviewFormat: formats.length ? formats : ['個人面試'],
      interviewNotes: document.getElementById('sch-interview-notes').value.trim(),
      priority: document.getElementById('sch-priority').value,
      websiteUrl: rawUrl && safeExternalUrl(rawUrl) ? rawUrl : '',
      transport: document.getElementById('sch-transport').value.trim(),
      tuitionNote: document.getElementById('sch-tuition').value.trim(),
      admissionWeights: document.getElementById('sch-admission-weights').value.trim(),
      researchSources: document.getElementById('sch-research-sources').value.trim(),
      mottoVision: document.getElementById('sch-motto-vision').value.trim(),
      extracurriculars: document.getElementById('sch-extracurriculars').value.trim(),
      facilities: document.getElementById('sch-facilities').value.trim(),
      teacherStudentRelation: document.getElementById('sch-teacher-student').value.trim(),
      ethosReligion: document.getElementById('sch-ethos-religion').value.trim(),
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
    showToast(editId ? tr('已更新學校資料！', 'School updated!') : tr('已新增目標中學！', 'Target school added!'));
  });
}

export const schoolsTab = {
  id: 'schools',
  init: setupSchools,
  render: renderSchools
};
