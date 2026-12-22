/* ==========================================================================
   Tab 5 — Prep: Current Affairs (Thrice-Daily + AI), Commentary & Books (Agent 05)
   ========================================================================== */

import { getState, getSeedData, saveState } from '../core/store.js';
import { escapeHtml, safeHttpUrl } from '../core/utils.js';
import { openModal, closeModal, showToast } from '../core/ui.js';
import {
  DAILY_UPDATE_SLOTS,
  makeClientEditionId,
  makeClientReleaseAtHKT,
  getHKTimeInfo,
  getReleasedHotEditions,
  getReleasedArchiveIndex,
  ensureEditionLoaded,
  loadDailyNewsData,
  getLoadedArchivedEdition,
  getLoadedArchivedEditions,
  hasLoadedArchivedEdition,
  getLastKnownHKActiveEditionId
} from './prep-news-service.js';

const DAILY_NEWS_REGIONS = [
  { key: 'hk', icon: '🇭🇰', title: '香港焦點', subtitle: '本地教育、社區與生活熱題', badgeClass: 'badge-mint' },
  { key: 'china', icon: '🇨🇳', title: '中國脈搏', subtitle: '國家創科、大灣區與文化傳承', badgeClass: 'badge-amber' },
  { key: 'world', icon: '🌍', title: '世界視野', subtitle: '全球科學、健康、氣候與青少年議題', badgeClass: 'badge-sky' },
  { key: 'ai', icon: '🤖', title: '人工智能', subtitle: 'AI 學習應用、機械人、倫理與未來技能', badgeClass: 'badge-violet' }
];

const SLOT_ICONS = {
  '00:00': '🌙',
  '08:00': '🌅',
  '16:00': '🌇'
};

let activeTopicId = '';
let activeDailyEditionId = '';
let dailyNewsRegionFilter = 'all';
let dailyNewsAllExpanded = false;
let selectedDailyTopicForCommentary = null;
let dailyNewsClockIntervalId = null;

function getEditionItems(edition) {
  if (!edition || !edition.regions) return [];
  return [
    ...(Array.isArray(edition.regions.hk) ? edition.regions.hk : []),
    ...(Array.isArray(edition.regions.china) ? edition.regions.china : []),
    ...(Array.isArray(edition.regions.world) ? edition.regions.world : []),
    ...(Array.isArray(edition.regions.ai) ? edition.regions.ai : [])
  ];
}

function updateDailyNewsCountdownUI(hkInfo = getHKTimeInfo()) {
  const countdownEl = document.getElementById('daily-news-countdown');
  if (!countdownEl) return;
  countdownEl.textContent = `⏰ 下次更新（${hkInfo.isNextSlotTomorrow ? '明日' : '今日'} ${hkInfo.nextSlot}）倒數：${hkInfo.countdownText}`;
}

function toggleNewsReadStatus(newsId) {
  const state = getState();
  if (!Array.isArray(state.prep.readNewsIds)) {
    state.prep.readNewsIds = [];
  }
  const idx = state.prep.readNewsIds.indexOf(newsId);
  if (idx >= 0) {
    state.prep.readNewsIds.splice(idx, 1);
  } else {
    state.prep.readNewsIds.push(newsId);
  }
  saveState();
  renderDailyNewsSection();
}

function getArticleQuestionGuides(item) {
  if (!item || typeof item !== 'object') return [];
  const rawGuides = Array.isArray(item.questionGuides)
    ? item.questionGuides
    : (Array.isArray(item._questionGuides) ? item._questionGuides : []);
  const validGuides = rawGuides
    .filter(g => g && g.question && g.strategy && g.sampleAnswer)
    .map(g => ({
      lang: g.lang === 'en' ? 'en' : 'zh',
      question: String(g.question).trim(),
      strategy: String(g.strategy).trim(),
      sampleAnswer: String(g.sampleAnswer).trim()
    }));
  if (validGuides.length > 0) {
    return validGuides;
  }

  // Graceful fallback for older saved customTopics without precomputed _questionGuides
  const rawQuestions = Array.isArray(item.sampleQuestions)
    ? item.sampleQuestions
    : (Array.isArray(item._sampleQuestions) ? item._sampleQuestions : []);
  return rawQuestions
    .map((qText, idx) => {
      const q = String(qText || '').trim();
      if (!q) return null;
      const isEn = idx === 1 || !/[\u4e00-\u9fff]/.test(q);
      if (isEn) {
        return {
          lang: 'en',
          question: q,
          strategy: 'Approach: 1. State a clear viewpoint linked directly to this news story; 2. Give one benefit and one challenge; 3. Connect to one practical student habit.',
          sampleAnswer: `From this news about ${item.title || 'recent events'}, I think young students should stay curious, think from both sides, and practise small positive actions at school and at home.`
        };
      }
      const pros = item.pros || '從正面角度說明事件對社會與學習的積極價值。';
      const cons = item.cons || '同時客觀留意推展過程中須平衡的挑戰與保障。';
      const myView = item.myView || '保持理性平衡看法，兼顧長遠發展。';
      const action = item.actionReflection || '作為小六學生，我可以從日常生活小事做起。';
      return {
        lang: 'zh',
        question: q,
        strategy: '作答步驟：1. 直接回應題目焦點與事件影響；2. 用一正一反觀點分析利弊；3. 結合小六生日常校園或家庭生活行動總結。',
        sampleAnswer: `針對這條題目，我認為：${pros}${cons}${myView}${action}`
      };
    })
    .filter(Boolean);
}

function renderQuestionGuidesHtml(guides, { openByDefault = false } = {}) {
  if (!Array.isArray(guides) || guides.length === 0) return '';
  return `
    <ol class="news-questions-list">
      ${guides.map(g => {
        const isEn = g.lang === 'en';
        const badgeLabel = isEn ? 'EN' : '中文';
        const summaryLabel = isEn ? '💡 英文建議作答方法與範例（EN）' : '💡 中文建議作答方法與範例';
        const strategyLabel = isEn ? '🧭 Strategy' : '🧭 作答方法';
        const sampleLabel = isEn ? '🗣️ Sample Answer' : '🗣️ 參考作答範例';
        return `
          <li class="news-q-item">
            <div class="news-q-header">
              <span class="news-q-lang-badge ${isEn ? 'is-en' : 'is-zh'}">${badgeLabel}</span>
              <span class="news-q-text">${escapeHtml(g.question)}</span>
            </div>
            <details class="news-answer-guide"${openByDefault ? ' open' : ''}>
              <summary>${summaryLabel}</summary>
              <div class="news-guide-body">
                <div class="news-guide-block">
                  <span class="news-guide-label">${strategyLabel}</span>
                  <p class="news-guide-strategy">${escapeHtml(g.strategy)}</p>
                </div>
                <div class="news-guide-block">
                  <span class="news-guide-label">${sampleLabel}</span>
                  <p class="news-guide-sample">${escapeHtml(g.sampleAnswer)}</p>
                </div>
              </div>
            </details>
          </li>
        `;
      }).join('')}
    </ol>
  `;
}

function buildCommentaryTopicFromNews(item, edition = null) {
  const editionLabel = edition && edition.date
    ? `${edition.date} ${edition.slot || edition.releaseTimeHKT || ''} 期`.trim()
    : (item.publishedDate || '');
  const guides = getArticleQuestionGuides(item);
  return {
    id: item.id,
    title: item.title,
    tag: `${item.regionLabel || '時事'}・${item.categoryTag || '升中熱門'}`,
    summary: item.summary || '',
    pros: item.pros || '有助促進討論及多角度思考。',
    cons: item.cons || '推行或適應過程中需平衡各方需要。',
    myView: item.myView || '保持理性平衡看法，兼顧長遠發展。',
    actionReflection: item.actionReflection || '作為小六學生，我可以從日常生活小事做起。',
    sampleNote: '',
    _isDailyNews: true,
    _newsItemId: item.id,
    _editionId: edition?.id || '',
    _regionLabel: item.regionLabel || '',
    _editionLabel: editionLabel,
    _publishedDate: item.publishedDate || '',
    _sourceName: item.sourceName || '',
    _sourceUrl: safeHttpUrl(item.sourceUrl),
    _interviewAngle: item.interviewAngle || '',
    _sampleQuestions: Array.isArray(item.sampleQuestions) ? item.sampleQuestions.slice() : [],
    _questionGuides: guides,
    _keywords: Array.isArray(item.keywords) ? item.keywords.slice() : []
  };
}

function buildLiveRuntimeTopic(item, edition = null) {
  const topic = buildCommentaryTopicFromNews(item, edition);
  const collidingTopic = getAllTopics().find(t => t.id === item.id && t.title !== item.title);
  if (collidingTopic) {
    topic.id = `${item.id}::live`;
  }
  return topic;
}

function flashCommentaryDetailCard() {
  const detailEl = document.getElementById('ca-topic-detail');
  if (!detailEl) return;
  detailEl.classList.remove('is-updated-flash');
  void detailEl.offsetWidth;
  detailEl.classList.add('is-updated-flash');
}

function openDailyNewsInCommentary(item, edition = null) {
  const topic = buildLiveRuntimeTopic(item, edition);
  selectedDailyTopicForCommentary = topic;
  activeTopicId = topic.id;
  renderFormulaAndTopics();
  renderDailyNewsSection();
  const scrollTarget =
    document.querySelector('#ca-commentary-card .topic-selector-header') ||
    document.getElementById('ca-topic-detail');
  scrollTarget?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  flashCommentaryDetailCard();
  showToast(`📰 已將「${item.title}」載入時事點評區！`);
}

function reconcileDailyCommentaryWithLatestData() {
  if (!selectedDailyTopicForCommentary) return false;
  const targetNewsId = selectedDailyTopicForCommentary._newsItemId || String(selectedDailyTopicForCommentary.id || '').replace(/::live$/, '');
  if (!targetNewsId) return false;

  const releasedHot = getReleasedHotEditions();
  const loadedArch = Array.from(getLoadedArchivedEditions().values());
  const allEditions = [...releasedHot, ...loadedArch];

  let matchedEdition = null;
  let matchedItem = null;
  for (const ed of allEditions) {
    const found = getEditionItems(ed).find(it => it.id === targetNewsId);
    if (found) {
      matchedEdition = ed;
      matchedItem = found;
      break;
    }
  }
  if (!matchedItem) return false;

  const refreshed = buildLiveRuntimeTopic(matchedItem, matchedEdition);
  const wasActive =
    activeTopicId === selectedDailyTopicForCommentary.id ||
    activeTopicId === targetNewsId ||
    activeTopicId === `${targetNewsId}::live`;
  selectedDailyTopicForCommentary = refreshed;
  if (wasActive) {
    activeTopicId = refreshed.id;
  }
  return true;
}

export function renderDailyNewsSection() {
  const state = getState();
  const sectionsEl = document.getElementById('daily-news-sections');
  const statusBadgeEl = document.getElementById('daily-news-status-badge');
  const editionSelectEl = document.getElementById('daily-news-edition-select');
  const progressEl = document.getElementById('daily-news-read-progress');
  const retainedEl = document.getElementById('daily-news-retained-count');
  const slotBarEl = document.getElementById('daily-news-slot-bar');
  const toggleAllBtn = document.getElementById('btn-toggle-all-interview');
  if (!sectionsEl) return;

  const hkInfo = getHKTimeInfo();
  updateDailyNewsCountdownUI(hkInfo);

  const releasedHot = getReleasedHotEditions(hkInfo);
  const archiveEntries = getReleasedArchiveIndex(hkInfo);
  const loadedArch = getLoadedArchivedEditions();
  if (releasedHot.length === 0 && loadedArch.size === 0) {
    sectionsEl.innerHTML = '<div class="empty-state">暫時未有時事資料，請稍後按「檢查更新」。</div>';
    return;
  }

  let edition = releasedHot.find(ed => ed.id === activeDailyEditionId) || getLoadedArchivedEdition(activeDailyEditionId);
  if (!edition) {
    edition = releasedHot[0] || Array.from(loadedArch.values())[0];
    activeDailyEditionId = edition ? edition.id : '';
  }
  if (!edition) {
    sectionsEl.innerHTML = '<div class="empty-state">暫時未有時事資料，請稍後按「檢查更新」。</div>';
    return;
  }

  const readSet = new Set(Array.isArray(state?.prep?.readNewsIds) ? state.prep.readNewsIds : []);

  if (editionSelectEl) {
    editionSelectEl.innerHTML = '';
    if (releasedHot.length > 0) {
      const hotGroup = document.createElement('optgroup');
      hotGroup.label = '近期更新（直接檢視）';
      releasedHot.forEach((ed, idx) => {
        const items = getEditionItems(ed);
        const readCnt = items.filter(it => readSet.has(it.id)).length;
        const opt = document.createElement('option');
        opt.value = ed.id;
        opt.textContent = `${ed.date} ${ed.slot} 期（已讀 ${readCnt}/${items.length}）${idx === 0 ? '・最新' : ''}`;
        opt.selected = ed.id === edition.id;
        hotGroup.appendChild(opt);
      });
      editionSelectEl.appendChild(hotGroup);
    }

    if (archiveEntries.length > 0) {
      const archGroup = document.createElement('optgroup');
      archGroup.label = '歷史存檔（永久保留）';
      archiveEntries.forEach(entry => {
        const opt = document.createElement('option');
        opt.value = entry.id;
        opt.textContent = `${entry.date} ${entry.slot} 期（存檔 ${entry.articleCount || 12} 篇）`;
        opt.selected = entry.id === edition.id;
        archGroup.appendChild(opt);
      });
      editionSelectEl.appendChild(archGroup);
    }
  }

  if (statusBadgeEl) {
    if (edition.id === hkInfo.activeEditionId) {
      statusBadgeEl.textContent = `🟢 最新時段已開啟（${edition.date} ${edition.slot} 期）`;
    } else if (edition.date === hkInfo.todayHK) {
      statusBadgeEl.textContent = `🗂️ 今日保留期數（${edition.date} ${edition.slot} 期）`;
    } else {
      statusBadgeEl.textContent = `📚 歷史保留存檔（${edition.date} ${edition.slot} 期）`;
    }
  }

  const editionItems = getEditionItems(edition);
  const readCount = editionItems.filter(it => readSet.has(it.id)).length;
  if (progressEl) {
    progressEl.textContent = `📖 本期已讀 ${readCount} / ${editionItems.length} 篇`;
  }
  if (retainedEl) {
    retainedEl.textContent = `🗃️ 已永久保留 ${releasedHot.length + archiveEntries.length} 期`;
  }
  if (toggleAllBtn) {
    toggleAllBtn.textContent = dailyNewsAllExpanded ? '🎯 收合全部考點' : '🎯 展開全部考點';
  }

  if (slotBarEl) {
    slotBarEl.innerHTML = `<span class="slot-bar-label">📅 ${escapeHtml(edition.date)} 時段：</span>`;
    DAILY_UPDATE_SLOTS.forEach(slot => {
      const targetId = makeClientEditionId(edition.date, slot);
      const targetReleaseAt = makeClientReleaseAtHKT(edition.date, slot);
      const isAvailable =
        releasedHot.some(ed => ed.id === targetId) ||
        archiveEntries.some(entry => entry.id === targetId) ||
        hasLoadedArchivedEdition(targetId);
      const isCurrentSlot = edition.id === targetId;
      const isFutureToday = edition.date === hkInfo.todayHK && targetReleaseAt > hkInfo.activeReleaseAtHKT;
      const icon = SLOT_ICONS[slot] || '🕒';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.slotId = targetId;
      btn.dataset.slot = slot;

      if (isCurrentSlot) {
        btn.className = 'slot-pill is-active';
        btn.setAttribute('aria-pressed', 'true');
        btn.textContent = `${icon} ${slot} 期`;
      } else if (isAvailable) {
        btn.className = 'slot-pill is-available';
        btn.setAttribute('aria-pressed', 'false');
        btn.textContent = `${icon} ${slot} 期`;
        btn.addEventListener('click', async () => {
          const loaded = await ensureEditionLoaded(targetId);
          if (!loaded) {
            showToast('載入該時段存檔時發生問題，請稍後重試。');
            return;
          }
          activeDailyEditionId = targetId;
          renderDailyNewsSection();
        });
      } else {
        btn.className = 'slot-pill is-pending';
        btn.disabled = true;
        btn.setAttribute('aria-pressed', 'false');
        btn.textContent = `${icon} ${slot} 期（${isFutureToday ? '待開啟' : '未收錄'}）`;
      }

      slotBarEl.appendChild(btn);
    });
  }

  sectionsEl.innerHTML = '';
  const regionsToRender = DAILY_NEWS_REGIONS.filter(
    reg => dailyNewsRegionFilter === 'all' || reg.key === dailyNewsRegionFilter
  );

  regionsToRender.forEach(reg => {
    const articles = Array.isArray(edition.regions?.[reg.key]) ? edition.regions[reg.key] : [];
    const regionWrap = document.createElement('section');
    regionWrap.className = `news-region-section region-${reg.key}`;
    regionWrap.setAttribute('aria-label', `${reg.title}（${articles.length} 篇）`);

    regionWrap.innerHTML = `
      <div class="news-region-header">
        <div class="news-region-title-group">
          <span class="badge ${reg.badgeClass}">${reg.icon} ${escapeHtml(reg.title)}</span>
          <h3 class="news-region-title">${escapeHtml(reg.title)}精選（${articles.length} 篇）</h3>
        </div>
        <span class="news-region-subtitle">${escapeHtml(reg.subtitle)}</span>
      </div>
      <div class="news-cards-grid"></div>
    `;

    const grid = regionWrap.querySelector('.news-cards-grid');
    if (articles.length === 0) {
      grid.innerHTML = '<div class="empty-state">本區暫無新聞內容。</div>';
    } else {
      articles.forEach((item, idx) => {
        const isRead = readSet.has(item.id);
        const isCommenting =
          activeTopicId === item.id ||
          (selectedDailyTopicForCommentary?._newsItemId === item.id && activeTopicId === selectedDailyTopicForCommentary.id);
        const safeUrl = safeHttpUrl(item.sourceUrl);
        const questionGuides = getArticleQuestionGuides(item);
        const keywords = Array.isArray(item.keywords) ? item.keywords : [];

        const card = document.createElement('article');
        card.className = `news-card${isRead ? ' is-read' : ''}${isCommenting ? ' is-commenting' : ''}`;
        card.innerHTML = `
          <div class="news-card-top">
            <div class="news-card-badges">
              <span class="news-rank-badge" aria-label="第 ${item.rank || idx + 1} 篇">${item.rank || idx + 1}</span>
              <span class="badge ${reg.badgeClass}">${escapeHtml(item.categoryTag || '升中熱門')}</span>
            </div>
            <button type="button" class="news-read-btn" aria-pressed="${isRead ? 'true' : 'false'}">
              ${isRead ? '✓ 已讀' : '標記已讀'}
            </button>
          </div>
          <h4 class="news-headline">${escapeHtml(item.title)}</h4>
          <div class="news-meta">
            <span class="news-source-meta">📰 資料來源：${safeUrl
              ? `<a class="news-source-inline" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.sourceName || '新聞來源')} ↗</a>`
              : escapeHtml(item.sourceName || '新聞資訊')}</span>
            <span class="news-date-meta">📅 ${escapeHtml(item.publishedDate || edition.date)}</span>
          </div>
          <p class="news-summary">${escapeHtml(item.summary)}</p>
          ${keywords.length ? `
            <div class="news-keywords">
              ${keywords.map(kw => `<span class="news-keyword-chip">#${escapeHtml(kw)}</span>`).join('')}
            </div>
          ` : ''}
          <details class="news-interview-drawer"${dailyNewsAllExpanded ? ' open' : ''}>
            <summary>🎯 升中面試考點（中英提問・作答方法・正反思考）</summary>
            <div class="news-drawer-body">
              ${item.interviewAngle ? `<p class="news-drawer-angle">💡 ${escapeHtml(item.interviewAngle)}</p>` : ''}
              ${questionGuides.length ? `
                <div>
                  <strong>考官可能提問（附中英作答方法）：</strong>
                  ${renderQuestionGuidesHtml(questionGuides, { openByDefault: false })}
                </div>
              ` : ''}
              <div class="news-drawer-pros-cons">
                <div class="news-drawer-mini-box"><strong>👍 正面：</strong>${escapeHtml(item.pros)}</div>
                <div class="news-drawer-mini-box"><strong>🤔 思考：</strong>${escapeHtml(item.cons)}</div>
              </div>
              ${safeUrl ? `<a class="news-source-link" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">🔗 閱讀原文來源（${escapeHtml(item.sourceName || '原文')}） ↗</a>` : ''}
            </div>
          </details>
          <div class="news-card-footer">
            <button type="button" class="btn ${isCommenting ? 'btn-accent' : 'btn-soft'} btn-sm btn-comment-news">
              ${isCommenting ? '✍️ 正在下方時事點評練習中' : '💬 用 3 步公式點評此新聞'}
            </button>
          </div>
        `;

        card.querySelector('.news-read-btn').addEventListener('click', () => {
          toggleNewsReadStatus(item.id);
        });

        card.querySelector('.btn-comment-news').addEventListener('click', () => {
          openDailyNewsInCommentary(item, edition);
        });

        grid.appendChild(card);
      });
    }

    sectionsEl.appendChild(regionWrap);
  });
}

function getAllTopics() {
  const seedData = getSeedData();
  const state = getState();
  const base = seedData.prep.currentAffairsTopics || [];
  const custom = state.prep.customTopics || [];
  return [...base, ...custom];
}

export function renderFormulaAndTopics() {
  const seedData = getSeedData();
  const state = getState();
  const formulaGrid = document.getElementById('formula-steps-grid');
  if (formulaGrid) {
    formulaGrid.innerHTML = (seedData.prep.formulaSteps || []).map(step => `
      <div class="formula-card">
        <div class="form-actions">
          <span class="formula-step-num">${step.step}</span>
          <h3>${escapeHtml(step.title)}</h3>
        </div>
        <div class="formula-subtitle">${escapeHtml(step.subtitle)}</div>
        <p class="helper-text">${escapeHtml(step.guide)}</p>
        <ul class="formula-phrases">
          ${(step.starterPhrases || []).map(p => `<li>「${escapeHtml(p)}」</li>`).join('')}
        </ul>
      </div>
    `).join('');
  }

  const baseAndCustom = getAllTopics();
  const displayTopics = [...baseAndCustom];
  if (selectedDailyTopicForCommentary && !baseAndCustom.some(t => t.id === selectedDailyTopicForCommentary.id)) {
    displayTopics.unshift(selectedDailyTopicForCommentary);
  }

  const pillsEl = document.getElementById('ca-topic-pills');
  const detailEl = document.getElementById('ca-topic-detail');
  if (!pillsEl || !detailEl || displayTopics.length === 0) return;

  if (!displayTopics.some(t => t.id === activeTopicId)) {
    activeTopicId = displayTopics[0].id;
  }

  pillsEl.innerHTML = '';
  displayTopics.forEach(tp => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `pill-btn${tp.id === activeTopicId ? ' active' : ''}`;
    if (tp._isDailyNews) {
      const shortTitle = tp.title.length > 20 ? `${tp.title.slice(0, 20)}…` : tp.title;
      btn.textContent = `🕒 ${tp._regionLabel || '時事'}：${shortTitle}`;
    } else {
      btn.textContent = tp.title;
    }
    btn.addEventListener('click', () => {
      activeTopicId = tp.id;
      renderFormulaAndTopics();
      renderDailyNewsSection();
    });
    pillsEl.appendChild(btn);
  });

  const current = displayTopics.find(t => t.id === activeTopicId) || displayTopics[0];
  const savedNote = state.prep.topicNotes[current.id] !== undefined
    ? state.prep.topicNotes[current.id]
    : (current.sampleNote || '');
  const rawBaseId = current._newsItemId || String(current.id || '').replace(/::live$/, '');
  const alreadySavedCustom = (state.prep.customTopics || []).some(
    t => t.title === current.title || (t.id === rawBaseId && t.title === current.title)
  );
  const sampleQuestions = Array.isArray(current._sampleQuestions) ? current._sampleQuestions : [];
  const questionGuides = getArticleQuestionGuides(current);
  const currentSafeUrl = safeHttpUrl(current._sourceUrl);

  detailEl.innerHTML = `
    <div class="card-header" style="margin-bottom:0;">
      <div>
        <span class="badge badge-amber">${escapeHtml(current.tag || '時事焦點')}</span>
        <h3 class="subsection-title" style="margin-top:6px;margin-bottom:0;">${escapeHtml(current.title)}</h3>
      </div>
    </div>
    ${(current._isDailyNews || questionGuides.length > 0) ? `
      <div class="ca-daily-banner">
        <div class="ca-daily-banner-top">
          <span class="badge badge-mint">${current._isDailyNews ? `🕒 升中熱門時事帶入練習（${escapeHtml(current._editionLabel || current._publishedDate || '')}）` : '⭐ 已收藏每日時事話題'}</span>
          ${!alreadySavedCustom ? `<button type="button" class="btn btn-outline btn-sm" id="btn-save-daily-to-custom">⭐ 收藏為自訂時事話題</button>` : '<span class="helper-text">✓ 已收藏至自訂話題</span>'}
        </div>
        ${(current._sourceName || currentSafeUrl) ? `
          <div class="news-meta">
            <span class="news-source-meta">📰 資料來源：${currentSafeUrl
              ? `<a class="news-source-inline" href="${escapeHtml(currentSafeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(current._sourceName || '閱讀原文來源')} ↗</a>`
              : escapeHtml(current._sourceName)}</span>
            ${current._publishedDate ? `<span class="news-date-meta">📅 ${escapeHtml(current._publishedDate)}</span>` : ''}
          </div>
        ` : ''}
        ${current._interviewAngle ? `<p class="helper-text" style="margin:0;">💡 ${escapeHtml(current._interviewAngle)}</p>` : ''}
        ${questionGuides.length ? `
          <div class="ca-daily-questions-box">
            <h4>🎯 考官可能提問與中英建議作答方法</h4>
            ${renderQuestionGuidesHtml(questionGuides, { openByDefault: true })}
          </div>
        ` : ''}
      </div>
    ` : ''}
    <div class="topic-box">
      <h4>1️⃣ 新聞摘要</h4>
      <p style="margin:0;">${escapeHtml(current.summary)}</p>
    </div>
    <div class="topic-pros-cons">
      <div class="topic-box">
        <h4>👍 正面好處</h4>
        <p style="margin:0;">${escapeHtml(current.pros)}</p>
      </div>
      <div class="topic-box">
        <h4>🤔 挑戰與顧慮</h4>
        <p style="margin:0;">${escapeHtml(current.cons)}</p>
      </div>
    </div>
    <div class="topic-pros-cons">
      <div class="topic-box">
        <h4>2️⃣ 參考個人立場</h4>
        <p style="margin:0;">${escapeHtml(current.myView)}</p>
      </div>
      <div class="topic-box">
        <h4>3️⃣ 建議與小學生行動</h4>
        <p style="margin:0;">${escapeHtml(current.actionReflection)}</p>
      </div>
    </div>
    <label class="field">
      <span class="field-label">📝 我的專屬思考與補充筆記（自動儲存）</span>
      <textarea id="ca-user-note" class="textarea" rows="3" placeholder="寫低你打算用邊一個親身例子回答這條時事題...">${escapeHtml(savedNote)}</textarea>
    </label>
  `;

  detailEl.querySelector('#btn-save-daily-to-custom')?.addEventListener('click', () => {
    const customList = state.prep.customTopics || [];
    if (customList.some(t => t.title === current.title || (t.id === rawBaseId && t.title === current.title))) {
      showToast('此話題已收藏在自訂列表中。');
      return;
    }
    const idTakenByOtherTitle = customList.some(t => t.id === rawBaseId && t.title !== current.title);
    const saveId = idTakenByOtherTitle ? `ca-news-${Date.now()}` : rawBaseId;
    if (
      current.id !== saveId &&
      state.prep.topicNotes[current.id] !== undefined &&
      state.prep.topicNotes[saveId] === undefined
    ) {
      state.prep.topicNotes[saveId] = state.prep.topicNotes[current.id];
    }
    const savedCopy = {
      id: saveId,
      title: current.title,
      tag: current.tag,
      summary: current.summary,
      pros: current.pros,
      cons: current.cons,
      myView: current.myView,
      actionReflection: current.actionReflection,
      sampleNote: '',
      _editionLabel: current._editionLabel || '',
      _publishedDate: current._publishedDate || '',
      _sourceName: current._sourceName || '',
      _sourceUrl: currentSafeUrl,
      _interviewAngle: current._interviewAngle || '',
      _sampleQuestions: sampleQuestions.length ? sampleQuestions.slice() : questionGuides.map(g => g.question),
      _questionGuides: questionGuides.map(g => ({ ...g }))
    };
    state.prep.customTopics.push(savedCopy);
    selectedDailyTopicForCommentary = null;
    activeTopicId = savedCopy.id;
    saveState();
    renderFormulaAndTopics();
    showToast('⭐ 已收藏為自訂時事話題！');
  });

  detailEl.querySelector('#ca-user-note').addEventListener('input', e => {
    state.prep.topicNotes[current.id] = e.target.value;
    saveState();
  });
}

function ensureReadingProfile(state) {
  if (!state.prep.readingProfile || typeof state.prep.readingProfile !== 'object') {
    state.prep.readingProfile = { favoriteTypes: '', readingHabits: '' };
  }
  return state.prep.readingProfile;
}

export function renderReadingProfile() {
  const state = getState();
  const profile = ensureReadingProfile(state);
  const favEl = document.getElementById('reading-favorite-types');
  const habitsEl = document.getElementById('reading-habits');
  if (favEl && favEl !== document.activeElement) {
    favEl.value = profile.favoriteTypes || '';
  }
  if (habitsEl && habitsEl !== document.activeElement) {
    habitsEl.value = profile.readingHabits || '';
  }
}

export function renderBooks() {
  const state = getState();
  const grid = document.getElementById('books-grid');
  if (!grid) return;
  grid.innerHTML = '';

  if (state.prep.books.length === 0) {
    grid.innerHTML = '<div class="empty-state">尚未有好書分享卡，按右上角「+ 新增好書分享卡」建立第一本！</div>';
    return;
  }

  state.prep.books.forEach(bk => {
    const card = document.createElement('article');
    card.className = 'book-card';
    const metaParts = [`作者：${bk.author}`];
    if (bk.publisher && String(bk.publisher).trim()) {
      metaParts.push(`出版社：${String(bk.publisher).trim()}`);
    }
    card.innerHTML = `
      <div class="book-head">
        <div>
          <h3 class="book-title">《${escapeHtml(bk.title)}》</h3>
          <div class="book-author">${escapeHtml(metaParts.join(' · '))}</div>
        </div>
        <span class="badge badge-forest">${escapeHtml(bk.lang)}</span>
      </div>
      <div>
        <div class="book-section-lbl">內容概述／最深刻情節</div>
        <p class="book-text">${escapeHtml(bk.memorablePlot)}</p>
      </div>
      <div>
        <div class="book-section-lbl">讀後感想／推薦給考官的原因</div>
        <p class="book-text">${escapeHtml(bk.recommendReason)}</p>
      </div>
      ${bk.keyTakeaway && String(bk.keyTakeaway).trim() ? `
      <div>
        <div class="book-section-lbl">啟發領悟</div>
        <p class="book-text">${escapeHtml(bk.keyTakeaway)}</p>
      </div>` : ''}
      <div class="school-card-footer">
        <button type="button" class="btn btn-outline btn-sm btn-edit-book">✏️ 編輯</button>
        <button type="button" class="btn btn-danger-ghost btn-sm btn-delete-book">刪除</button>
      </div>
    `;

    card.querySelector('.btn-edit-book').addEventListener('click', () => openBookModal(bk));
    card.querySelector('.btn-delete-book').addEventListener('click', () => {
      if (!confirm(`確定要刪除好書分享卡《${bk.title}》嗎？`)) return;
      state.prep.books = state.prep.books.filter(b => b.id !== bk.id);
      saveState();
      renderBooks();
    });

    grid.appendChild(card);
  });
}

export function openBookModal(book = null) {
  document.getElementById('book-edit-id').value = book ? book.id : '';
  document.getElementById('book-modal-title').textContent = book ? `✏️ 編輯好書：${book.title}` : '📖 新增好書分享卡';
  document.getElementById('bk-title').value = book ? book.title : '';
  document.getElementById('bk-lang').value = book ? book.lang : '中文';
  document.getElementById('bk-author').value = book ? book.author : '';
  const pubEl = document.getElementById('bk-publisher');
  if (pubEl) pubEl.value = book ? (book.publisher || '') : '';
  document.getElementById('bk-plot').value = book ? book.memorablePlot : '';
  document.getElementById('bk-reason').value = book ? book.recommendReason : '';
  const takeEl = document.getElementById('bk-takeaway');
  if (takeEl) takeEl.value = book ? (book.keyTakeaway || '') : '';
  openModal('book-modal');
}

function setupDailyNews() {
  document.querySelectorAll('#daily-news-region-pills .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      dailyNewsRegionFilter = btn.dataset.region || 'all';
      document.querySelectorAll('#daily-news-region-pills .pill-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
      });
      renderDailyNewsSection();
    });
  });

  document.getElementById('daily-news-edition-select')?.addEventListener('change', async e => {
    const selectedId = e.target.value;
    const loaded = await ensureEditionLoaded(selectedId);
    if (!loaded) {
      showToast('載入該存檔期數失敗，請稍後重試。');
      renderDailyNewsSection();
      return;
    }
    activeDailyEditionId = selectedId;
    renderDailyNewsSection();
  });

  document.getElementById('btn-toggle-all-interview')?.addEventListener('click', () => {
    dailyNewsAllExpanded = !dailyNewsAllExpanded;
    renderDailyNewsSection();
  });

  const syncLatestDailyNewsIfDue = async ({ force = false } = {}) => {
    if (setupDailyNews._syncInFlight) return { updated: false };
    const hkInfo = getHKTimeInfo();
    updateDailyNewsCountdownUI(hkInfo);

    const prevReleased = getReleasedHotEditions(hkInfo);
    const prevLatestId = prevReleased[0]?.id || '';
    const getEditionFingerprint = ed => {
      if (!ed) return '';
      const items = getEditionItems(ed);
      return `${ed.id}|${ed.generatedAt || ''}|${items.map(it => `${it.title}:${it.pros}`).join('|')}`;
    };
    const prevFingerprint = getEditionFingerprint(prevReleased[0]);
    const slotChanged = hkInfo.activeEditionId !== getLastKnownHKActiveEditionId();
    const isMissingCurrentSlot = prevLatestId !== hkInfo.activeEditionId;
    const nowMs = Date.now();
    const lastPoll = setupDailyNews._lastPendingPollEpoch || 0;
    const pendingRetryDue = isMissingCurrentSlot && (nowMs - lastPoll >= 120000);

    if (!force && !slotChanged && !pendingRetryDue) {
      return { updated: false };
    }

    setupDailyNews._syncInFlight = true;
    setupDailyNews._lastPendingPollEpoch = nowMs;
    try {
      const shouldAutoSwitch = force || !activeDailyEditionId || activeDailyEditionId === prevLatestId;
      await loadDailyNewsData({ bustCache: true });
      const nextReleased = getReleasedHotEditions(hkInfo);
      const nextLatestId = nextReleased[0]?.id || '';
      const nextFingerprint = getEditionFingerprint(nextReleased[0]);
      const arrivedNewEdition = Boolean(nextLatestId && nextLatestId !== prevLatestId);
      const contentUpdated = Boolean(nextFingerprint && nextFingerprint !== prevFingerprint);

      if (nextReleased.length > 0 && (shouldAutoSwitch || slotChanged)) {
        activeDailyEditionId = nextLatestId;
      }
      if (force || slotChanged || arrivedNewEdition || contentUpdated) {
        const reconciled = reconcileDailyCommentaryWithLatestData();
        renderDailyNewsSection();
        renderFormulaAndTopics();
        if (reconciled) {
          flashCommentaryDetailCard();
        }
      }
      if (!force && ((arrivedNewEdition && nextLatestId === hkInfo.activeEditionId) || (slotChanged && arrivedNewEdition))) {
        showToast(`🕒 ${hkInfo.activeSlot} 新一期升中時事（12 篇）已開啟！`);
      }
      return { updated: arrivedNewEdition || contentUpdated, latestId: nextLatestId };
    } finally {
      setupDailyNews._syncInFlight = false;
    }
  };

  document.getElementById('btn-refresh-daily-news')?.addEventListener('click', async () => {
    const btn = document.getElementById('btn-refresh-daily-news');
    if (btn) btn.disabled = true;
    try {
      await syncLatestDailyNewsIfDue({ force: true });
      showToast('🔄 已檢查並同步最新時段（00:00 / 08:00 / 16:00）時事內容！');
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  if (dailyNewsClockIntervalId) clearInterval(dailyNewsClockIntervalId);
  dailyNewsClockIntervalId = setInterval(() => {
    void syncLatestDailyNewsIfDue();
  }, 60000);

  if (setupDailyNews._visibilityHandler) {
    document.removeEventListener('visibilitychange', setupDailyNews._visibilityHandler);
  }
  setupDailyNews._visibilityHandler = () => {
    if (document.visibilityState === 'visible') {
      void syncLatestDailyNewsIfDue();
    }
  };
  document.addEventListener('visibilitychange', setupDailyNews._visibilityHandler);
}

export function setupPrep() {
  setupDailyNews();

  document.getElementById('btn-add-topic')?.addEventListener('click', () => {
    document.getElementById('topic-form').reset();
    openModal('topic-modal');
  });

  document.getElementById('topic-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const state = getState();
    const topic = {
      id: `ca-custom-${Date.now()}`,
      title: document.getElementById('tp-title').value.trim(),
      tag: document.getElementById('tp-tag').value.trim() || '自訂話題',
      summary: document.getElementById('tp-summary').value.trim(),
      pros: document.getElementById('tp-pros').value.trim() || '可與爸媽一起補充討論',
      cons: document.getElementById('tp-cons').value.trim() || '可思考不同持份者角度',
      myView: document.getElementById('tp-view').value.trim() || '保持理性平衡看法',
      actionReflection: document.getElementById('tp-action').value.trim() || '從日常生活小事做起',
      sampleNote: ''
    };
    if (!topic.title) return;
    state.prep.customTopics.push(topic);
    activeTopicId = topic.id;
    saveState();
    renderFormulaAndTopics();
    renderDailyNewsSection();
    closeModal('topic-modal');
    showToast('📰 已新增時事話題！');
  });

  document.getElementById('reading-favorite-types')?.addEventListener('input', e => {
    const state = getState();
    ensureReadingProfile(state).favoriteTypes = e.target.value;
    saveState();
  });

  document.getElementById('reading-habits')?.addEventListener('input', e => {
    const state = getState();
    ensureReadingProfile(state).readingHabits = e.target.value;
    saveState();
  });

  document.getElementById('btn-add-book')?.addEventListener('click', () => openBookModal(null));

  document.getElementById('book-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const state = getState();
    const editId = document.getElementById('book-edit-id').value;
    const existing = editId ? state.prep.books.find(b => b.id === editId) : null;
    const book = {
      ...(existing || {}),
      id: editId || `book-${Date.now()}`,
      title: document.getElementById('bk-title').value.trim(),
      lang: document.getElementById('bk-lang').value,
      author: document.getElementById('bk-author').value.trim(),
      publisher: document.getElementById('bk-publisher')?.value.trim() || '',
      memorablePlot: document.getElementById('bk-plot').value.trim(),
      recommendReason: document.getElementById('bk-reason').value.trim(),
      keyTakeaway: document.getElementById('bk-takeaway')?.value.trim() || ''
    };
    if (!book.title || !book.author) return;

    if (editId) {
      const idx = state.prep.books.findIndex(b => b.id === editId);
      if (idx >= 0) state.prep.books[idx] = book;
    } else {
      state.prep.books.push(book);
    }

    saveState();
    renderBooks();
    closeModal('book-modal');
    showToast(editId ? '已更新好書分享卡！' : '📖 已新增好書分享卡！');
  });
}

export const prepTab = {
  id: 'prep',
  async load() {
    const { releasedHot, releasedArch } = await loadDailyNewsData();
    const hasCurrentId =
      releasedHot.some(ed => ed.id === activeDailyEditionId) ||
      hasLoadedArchivedEdition(activeDailyEditionId) ||
      releasedArch.some(entry => entry.id === activeDailyEditionId);

    if (!hasCurrentId) {
      activeDailyEditionId = releasedHot[0]?.id || '';
    }

    const allTopics = getAllTopics();
    activeTopicId = allTopics.length ? allTopics[0].id : '';
  },
  init: setupPrep,
  render() {
    renderDailyNewsSection();
    renderFormulaAndTopics();
    renderReadingProfile();
    renderBooks();
  }
};
