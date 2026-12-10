/* ==========================================================================
   Tab 2 — Skills & Question Bank (Agent 02)
   ========================================================================== */

import { getState, getSeedData, saveState } from '../core/store.js';
import { openModal, closeModal, showToast } from '../core/ui.js';
import { escapeHtml } from '../core/utils.js';

const ETIQUETTE_DEMOS = [
  {
    id: 'knock',
    stepNum: 1,
    title: '1. 敲門進場',
    mnemonic: '口訣：敲・等・輕',
    durationSec: 9,
    image: 'assets/etiquette/01-knock.webp',
    video: 'assets/etiquette/01-knock.mp4',
    summary: '先輕敲門 2 至 3 下，待考官說「請進」才緩緩推門進入，隨手輕輕關門，不發出巨響。',
    speechText: '第一步，敲門進場。口訣係敲、等、輕。先輕輕敲門兩至三下，聽到老師講請進先緩緩推門，入去之後轉身雙手輕輕關門。',
    beats: [
      { start: 0, end: 3, range: '0–3 秒', label: '輕敲木門 2–3 下' },
      { start: 3, end: 6, range: '3–6 秒', label: '聽到「請進」才緩緩推門' },
      { start: 6, end: 9, range: '6–9 秒', label: '轉身雙手輕輕關門' }
    ],
    dos: [
      '指關節輕敲 2 至 3 下，節奏不急不徐',
      '等老師回應「請進」才開門，進房後雙手輕手關門'
    ],
    donts: [
      '未等老師回應就直接推門衝入課室',
      '背向木門大力「砰」一聲甩門'
    ]
  },
  {
    id: 'greet',
    stepNum: 2,
    title: '2. 親切問好',
    mnemonic: '口訣：站・笑・問',
    durationSec: 8,
    image: 'assets/etiquette/02-greet.webp',
    video: 'assets/etiquette/02-greet.mp4',
    summary: '站定後向考官微微點頭，面帶微笑說：「各位老師早晨／Good morning」，待示意才就坐。',
    speechText: '第二步，親切問好。口訣係站、笑、問。行到椅邊企定，望住老師微笑點頭，清晰講各位老師早晨，等老師示意請坐先坐低。',
    beats: [
      { start: 0, end: 2.5, range: '0–2.5 秒', label: '走到椅旁自然站定' },
      { start: 2.5, end: 5.5, range: '2.5–5.5 秒', label: '微笑點頭清晰問好' },
      { start: 5.5, end: 8, range: '5.5–8 秒', label: '待老師示意「請坐」才就坐' }
    ],
    dos: [
      '企定先開聲，語氣清晰大方、面帶自然微笑',
      '老師示意「請坐」時輕聲回應「多謝老師」再入座'
    ],
    donts: [
      '一邊行路一邊低頭細聲打招呼',
      '未等老師邀請就急忙自己拉椅坐下'
    ]
  },
  {
    id: 'posture',
    stepNum: 3,
    title: '3. 端正坐姿',
    mnemonic: '口訣：坐 2/3・挺背・手放膝',
    durationSec: 9,
    image: 'assets/etiquette/03-posture.webp',
    video: 'assets/etiquette/03-posture.mp4',
    summary: '坐椅子前三分之二，腰背挺直不挨靠背，雙腳平放地面，雙手輕放膝上，切忌抖腳或轉筆。',
    speechText: '第三步，端正坐姿。口訣係坐三分之二、挺背、手放膝。坐喺張椅前三分之二，腰背自然挺直唔挨椅背，雙腳平放地面，雙手輕放膝頭。',
    beats: [
      { start: 0, end: 3, range: '0–3 秒', label: '坐椅子前 2/3、腰背挺直' },
      { start: 3, end: 6, range: '3–6 秒', label: '雙腳平放地面不抖腳' },
      { start: 6, end: 9, range: '6–9 秒', label: '雙手輕放膝上不轉筆' }
    ],
    dos: [
      '背部與椅背留少許空隙，顯得有精神又專注',
      '雙腳踏實平放地面，雙手自然交疊或輕放膝上'
    ],
    donts: [
      '向後攤坐挨靠椅背，或寒背縮肩',
      '緊張時抖腳、翹腳、轉筆或不停摸頭髮'
    ]
  },
  {
    id: 'eyecontact',
    stepNum: 4,
    title: '4. 眼神接觸',
    mnemonic: '口訣：望提問・輪流看',
    durationSec: 9,
    image: 'assets/etiquette/04-eyecontact.webp',
    video: 'assets/etiquette/04-eyecontact.mp4',
    summary: '聆聽與回答時眼神自然望向提問老師，若有多位考官可輪流照顧每位老師的眼神，顯得真誠大方。',
    speechText: '第四步，眼神接觸。口訣係望提問、輪流看。聽題目嗰陣專注望住老師輕輕點頭，回答時保持微笑，如果有幾位考官就自然輪流望下每位老師。',
    beats: [
      { start: 0, end: 3, range: '0–3 秒', label: '聆聽時專注望老師微點頭' },
      { start: 3, end: 6, range: '3–6 秒', label: '回答時保持柔和目光微笑' },
      { start: 6, end: 9, range: '6–9 秒', label: '多位考官自然輪流照顧' }
    ],
    dos: [
      '緊張時可柔和望向老師眉心位置，同樣顯得真誠',
      '回答長問題時順帶眼神掃視其他考官，展現自信'
    ],
    donts: [
      '全程低頭看地板、看雙手或望向天花板思考',
      '只盯著其中一位老師，完全忽略旁邊的考官'
    ]
  },
  {
    id: 'farewell',
    stepNum: 5,
    title: '5. 結束致謝',
    mnemonic: '口訣：謝・推椅・道別',
    durationSec: 9,
    image: 'assets/etiquette/05-farewell.webp',
    video: 'assets/etiquette/05-farewell.mp4',
    summary: '完成回答後輕說「多謝老師／Thank you」，離開時把椅子輕輕推回原位，再有禮道別。',
    speechText: '第五步，結束致謝。口訣係謝、推椅、道別。答完問題微笑講多謝老師，起身用雙手將張椅輕輕推返原位，面向老師微微點頭再見先離開。',
    beats: [
      { start: 0, end: 3, range: '0–3 秒', label: '微笑說「多謝老師 / Thank you」' },
      { start: 3, end: 6, range: '3–6 秒', label: '雙手將椅子輕輕推回原位' },
      { start: 6, end: 9, range: '6–9 秒', label: '面向考官點頭道別輕聲離開' }
    ],
    dos: [
      '起身後用雙手輕提或輕推椅子歸位，不刮花地板發聲',
      '離開前再面向考官點頭微笑說「各位老師再見」'
    ],
    donts: [
      '聽到面試結束就鬆一口氣直接轉身急步衝出門',
      '忘記把椅子推回原位，或大力拉扯撞出巨響'
    ]
  }
];

let qFilterLang = 'all';
let qFilterCat = 'all';
let qSearchText = '';
let qUnpracticedOnly = false;

let activeEtiquetteIdx = 0;
let isPlayAllMode = false;
let isSpeechEnabled = false;
let autoNextTimer = null;
const watchedEtiquetteIds = new Set();

function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
}

function stopEtiquetteSpeech() {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

function speakEtiquetteDemo(demo) {
  stopEtiquetteSpeech();
  if (!isSpeechEnabled || !isSpeechSupported() || !demo?.speechText) return;

  const utter = new SpeechSynthesisUtterance(demo.speechText);
  utter.lang = 'zh-HK';
  utter.rate = 1.05;
  const voices = window.speechSynthesis.getVoices?.() || [];
  const preferredVoice =
    voices.find(v => /zh[-_]HK/i.test(v.lang)) ||
    voices.find(v => /yue/i.test(v.lang)) ||
    voices.find(v => /zh[-_]TW/i.test(v.lang)) ||
    voices.find(v => /^zh/i.test(v.lang));
  if (preferredVoice) utter.voice = preferredVoice;
  window.speechSynthesis.speak(utter);
}

function clearAutoNextTimer() {
  if (autoNextTimer) {
    clearTimeout(autoNextTimer);
    autoNextTimer = null;
  }
}

function updateAutoNextBar() {
  const bar = document.getElementById('etiquette-autonext-bar');
  const textEl = document.getElementById('etiquette-autonext-text');
  if (!bar) return;
  if (!isPlayAllMode) {
    bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  if (textEl) {
    const isLast = activeEtiquetteIdx >= ETIQUETTE_DEMOS.length - 1;
    textEl.textContent = isLast
      ? '🎬 連續示範模式 · 正在播放最後一步（第 5 / 5 步）'
      : `🎬 連續示範模式（${activeEtiquetteIdx + 1} / ${ETIQUETTE_DEMOS.length}）· 播完自動進入下一步`;
  }
}

function updateSpeechButtonUI() {
  const btn = document.getElementById('btn-etiquette-speech');
  if (!btn) return;
  if (!isSpeechSupported()) {
    btn.classList.add('hidden');
    return;
  }
  btn.setAttribute('aria-pressed', isSpeechEnabled ? 'true' : 'false');
  btn.textContent = isSpeechEnabled ? '🔊 廣東話朗讀：已開啟' : '🔊 廣東話口訣朗讀';
}

function highlightActiveBeat(currentTime) {
  const demo = ETIQUETTE_DEMOS[activeEtiquetteIdx];
  const beatsWrap = document.getElementById('etiquette-beats');
  if (!demo || !beatsWrap) return;

  let activeBeatIndex = 0;
  demo.beats.forEach((beat, idx) => {
    if (currentTime + 0.08 >= beat.start) {
      activeBeatIndex = idx;
    }
  });

  beatsWrap.querySelectorAll('.etiquette-beat-btn').forEach((btn, idx) => {
    btn.classList.toggle('is-active', idx === activeBeatIndex);
  });
}

function stopEtiquetteMedia() {
  clearAutoNextTimer();
  stopEtiquetteSpeech();
  const video = document.getElementById('etiquette-video');
  if (video) {
    video.pause();
  }
  isPlayAllMode = false;
  updateAutoNextBar();
}

export function renderEtiquetteGrid() {
  const grid = document.getElementById('etiquette-grid');
  if (!grid) return;

  grid.innerHTML = '';
  ETIQUETTE_DEMOS.forEach((demo, idx) => {
    const watched = watchedEtiquetteIds.has(demo.id);
    const card = document.createElement('article');
    card.className = `etiquette-card${watched ? ' is-watched' : ''}`;
    card.dataset.etiquetteId = demo.id;
    card.innerHTML = `
      <div class="etiquette-thumb-wrap">
        <img
          class="etiquette-thumb-img"
          src="${escapeHtml(demo.image)}"
          alt="${escapeHtml(demo.title)}示範圖解"
          width="768"
          height="432"
          loading="lazy"
        >
        <div class="etiquette-thumb-scrim" aria-hidden="true"></div>
        <span class="etiquette-step-chip">步驟 ${demo.stepNum} / ${ETIQUETTE_DEMOS.length}</span>
        <span class="etiquette-play-center" aria-hidden="true">▶</span>
        <span class="etiquette-duration-chip">▶ ${demo.durationSec}秒示範</span>
      </div>
      <div class="etiquette-card-body">
        <div class="etiquette-card-head">
          <h3>${escapeHtml(demo.title)}</h3>
          ${watched ? '<span class="etiquette-watched-tag">✓ 已看示範</span>' : ''}
        </div>
        <span class="etiquette-mnemonic-pill">${escapeHtml(demo.mnemonic)}</span>
        <p>${escapeHtml(demo.summary)}</p>
        <div class="etiquette-card-footer">
          <button type="button" class="btn btn-soft btn-sm etiquette-demo-btn" data-open-etiquette="${idx}">
            ▶ 觀看 ${demo.durationSec} 秒動作示範
          </button>
        </div>
      </div>
    `;

    card.addEventListener('click', e => {
      if (e.target.closest('button')) return;
      openEtiquetteModal(idx, false);
    });

    card.querySelector('[data-open-etiquette]')?.addEventListener('click', () => {
      openEtiquetteModal(idx, false);
    });

    grid.appendChild(card);
  });
}

function loadEtiquetteStep(index, autoPlay = true) {
  const safeIdx = ((index % ETIQUETTE_DEMOS.length) + ETIQUETTE_DEMOS.length) % ETIQUETTE_DEMOS.length;
  activeEtiquetteIdx = safeIdx;
  const demo = ETIQUETTE_DEMOS[safeIdx];
  clearAutoNextTimer();
  stopEtiquetteSpeech();

  watchedEtiquetteIds.add(demo.id);
  renderEtiquetteGrid();

  const stepEl = document.getElementById('etiquette-modal-step');
  const titleEl = document.getElementById('etiquette-modal-title');
  const mnemonicEl = document.getElementById('etiquette-modal-mnemonic');
  const durEl = document.getElementById('etiquette-modal-duration');
  const descEl = document.getElementById('etiquette-modal-desc');
  const doList = document.getElementById('etiquette-do-list');
  const dontList = document.getElementById('etiquette-dont-list');
  const beatsWrap = document.getElementById('etiquette-beats');
  const prevBtn = document.getElementById('btn-etiquette-prev');
  const nextBtn = document.getElementById('btn-etiquette-next');
  const video = document.getElementById('etiquette-video');

  if (stepEl) stepEl.textContent = `步驟 ${demo.stepNum} / ${ETIQUETTE_DEMOS.length}`;
  if (titleEl) titleEl.textContent = demo.title;
  if (mnemonicEl) mnemonicEl.textContent = demo.mnemonic;
  if (durEl) durEl.textContent = `${demo.durationSec} 秒示範短片`;
  if (descEl) descEl.textContent = demo.summary;
  if (doList) doList.innerHTML = demo.dos.map(item => `<li>${escapeHtml(item)}</li>`).join('');
  if (dontList) dontList.innerHTML = demo.donts.map(item => `<li>${escapeHtml(item)}</li>`).join('');

  if (beatsWrap) {
    beatsWrap.innerHTML = demo.beats.map((beat, idx) => `
      <button type="button" class="etiquette-beat-btn${idx === 0 ? ' is-active' : ''}" data-beat-start="${beat.start}">
        <span class="etiquette-beat-time">${escapeHtml(beat.range)}</span>
        <span class="etiquette-beat-label">${escapeHtml(beat.label)}</span>
      </button>
    `).join('');

    beatsWrap.querySelectorAll('.etiquette-beat-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const startSec = Number(btn.dataset.beatStart || 0);
        if (video) {
          video.currentTime = startSec;
          highlightActiveBeat(startSec);
          video.play().catch(() => {});
        }
      });
    });
  }

  if (prevBtn) prevBtn.disabled = safeIdx === 0;
  if (nextBtn) {
    nextBtn.textContent = safeIdx === ETIQUETTE_DEMOS.length - 1 ? '✓ 完成示範' : '下一步 →';
  }

  updateAutoNextBar();
  updateSpeechButtonUI();

  if (video) {
    video.pause();
    video.poster = demo.image;
    video.src = demo.video;
    video.currentTime = 0;
    video.load();
    highlightActiveBeat(0);

    if (autoPlay) {
      video.play().catch(() => {});
      if (isSpeechEnabled) {
        speakEtiquetteDemo(demo);
      }
    }
  }
}

function openEtiquetteModal(index, playAll = false) {
  stopQuestionSpeech();
  isPlayAllMode = Boolean(playAll);
  openModal('etiquette-modal');
  loadEtiquetteStep(index, true);
}

function setupEtiquetteDemoModal() {
  const modal = document.getElementById('etiquette-modal');
  const video = document.getElementById('etiquette-video');
  const playAllBtn = document.getElementById('btn-play-all-etiquette');
  const stopAutoNextBtn = document.getElementById('btn-stop-autonext');
  const replayBtn = document.getElementById('btn-etiquette-replay');
  const speechBtn = document.getElementById('btn-etiquette-speech');
  const prevBtn = document.getElementById('btn-etiquette-prev');
  const nextBtn = document.getElementById('btn-etiquette-next');

  playAllBtn?.addEventListener('click', () => {
    openEtiquetteModal(0, true);
  });

  stopAutoNextBtn?.addEventListener('click', () => {
    clearAutoNextTimer();
    isPlayAllMode = false;
    updateAutoNextBar();
  });

  replayBtn?.addEventListener('click', () => {
    if (!video) return;
    clearAutoNextTimer();
    video.currentTime = 0;
    highlightActiveBeat(0);
    video.play().catch(() => {});
    if (isSpeechEnabled) {
      speakEtiquetteDemo(ETIQUETTE_DEMOS[activeEtiquetteIdx]);
    }
  });

  speechBtn?.addEventListener('click', () => {
    if (!isSpeechSupported()) return;
    isSpeechEnabled = !isSpeechEnabled;
    updateSpeechButtonUI();
    if (isSpeechEnabled) {
      speakEtiquetteDemo(ETIQUETTE_DEMOS[activeEtiquetteIdx]);
      showToast('已開啟廣東話口訣朗讀 🔊');
    } else {
      stopEtiquetteSpeech();
    }
  });

  prevBtn?.addEventListener('click', () => {
    if (activeEtiquetteIdx > 0) {
      loadEtiquetteStep(activeEtiquetteIdx - 1, true);
    }
  });

  nextBtn?.addEventListener('click', () => {
    if (activeEtiquetteIdx < ETIQUETTE_DEMOS.length - 1) {
      loadEtiquetteStep(activeEtiquetteIdx + 1, true);
    } else {
      stopEtiquetteMedia();
      closeModal('etiquette-modal');
      showToast('已看完 5 步升中面試禮儀示範，記住口訣就充滿自信！✨');
    }
  });

  video?.addEventListener('timeupdate', () => {
    highlightActiveBeat(video.currentTime);
  });

  video?.addEventListener('ended', () => {
    if (!isPlayAllMode) return;
    if (activeEtiquetteIdx < ETIQUETTE_DEMOS.length - 1) {
      clearAutoNextTimer();
      autoNextTimer = setTimeout(() => {
        if (modal && !modal.classList.contains('hidden') && isPlayAllMode) {
          loadEtiquetteStep(activeEtiquetteIdx + 1, true);
        }
      }, 750);
    } else {
      isPlayAllMode = false;
      updateAutoNextBar();
      showToast('5 步儀態示範已全部播放完畢！🎉');
    }
  });

  // Guarantee media & speech stop whenever #etiquette-modal is hidden (✕ button, backdrop click, or closeModal)
  if (modal && typeof MutationObserver !== 'undefined') {
    const observer = new MutationObserver(() => {
      if (modal.classList.contains('hidden')) {
        stopEtiquetteMedia();
      }
    });
    observer.observe(modal, { attributes: true, attributeFilter: ['class'] });
  }

  document.addEventListener('keydown', e => {
    if (!modal || modal.classList.contains('hidden')) return;
    if (e.key === 'Escape') {
      stopEtiquetteMedia();
      closeModal('etiquette-modal');
    } else if (e.key === 'ArrowLeft' && activeEtiquetteIdx > 0) {
      loadEtiquetteStep(activeEtiquetteIdx - 1, true);
    } else if (e.key === 'ArrowRight' && activeEtiquetteIdx < ETIQUETTE_DEMOS.length - 1) {
      loadEtiquetteStep(activeEtiquetteIdx + 1, true);
    }
  });

  updateSpeechButtonUI();
}

/* ---------- Question Bank TTS (Moderate Pace Demonstration) ---------- */
let qSpeechRate = 0.9;
let activeSpeakKey = null;
const expandedQuestionIds = new Set();

function pickBestVoice(lang) {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices?.() || [];
  if (!voices.length) return null;

  if (lang === 'en') {
    return (
      voices.find(v => /en[-_]GB/i.test(v.lang) && /Google UK|Libby|Sonia|Serena|Daniel|Martha/i.test(v.name)) ||
      voices.find(v => /en[-_]GB/i.test(v.lang)) ||
      voices.find(v => /en[-_]AU/i.test(v.lang)) ||
      voices.find(v => /en[-_]US/i.test(v.lang) && /Google US|Samantha|Aria|Jenny/i.test(v.name)) ||
      voices.find(v => /^en/i.test(v.lang)) ||
      null
    );
  }

  return (
    voices.find(v => /zh[-_]HK/i.test(v.lang)) ||
    voices.find(v => /yue/i.test(v.lang)) ||
    voices.find(v => /zh[-_]TW/i.test(v.lang)) ||
    voices.find(v => /^zh/i.test(v.lang)) ||
    null
  );
}

function sanitizeTextForSpeech(text, lang) {
  let clean = String(text || '').trim();
  if (lang === 'en') {
    clean = clean
      .replace(/\bhis\/her\b/gi, 'his or her')
      .replace(/\bhim\/her\b/gi, 'him or her')
      .replace(/\bhe\/she\b/gi, 'he or she')
      .replace(/subject\(s\)/gi, 'subjects')
      .replace(/\s*\/\s*/g, '. ');
  } else {
    clean = clean.replace(/\s*[／/]\s*/g, '，');
  }
  return clean;
}

function syncSpeakButtonsUI() {
  document.querySelectorAll('#questions-list .btn-speak-inline').forEach(btn => {
    const key = btn.dataset.speakKey;
    const isSpeaking = Boolean(activeSpeakKey && key === activeSpeakKey);
    const defaultLabel = btn.dataset.defaultLabel || '🔊 朗讀';
    btn.classList.toggle('is-speaking', isSpeaking);
    btn.setAttribute('aria-pressed', isSpeaking ? 'true' : 'false');
    btn.textContent = isSpeaking ? '⏹ 停止' : defaultLabel;
  });
}

function stopQuestionSpeech() {
  activeSpeakKey = null;
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
  syncSpeakButtonsUI();
}

function toggleQuestionSpeech(key, rawText, lang) {
  if (!isSpeechSupported()) {
    showToast('此瀏覽器暫不支援語音朗讀功能');
    return;
  }

  if (activeSpeakKey === key) {
    stopQuestionSpeech();
    return;
  }

  stopEtiquetteSpeech();
  window.speechSynthesis.cancel();
  activeSpeakKey = key;
  syncSpeakButtonsUI();

  const utter = new SpeechSynthesisUtterance(sanitizeTextForSpeech(rawText, lang));
  utter.lang = lang === 'en' ? 'en-GB' : 'zh-HK';
  utter.rate = qSpeechRate;
  utter.pitch = 1.0;

  const voice = pickBestVoice(lang);
  if (voice) utter.voice = voice;

  const clearIfCurrent = () => {
    if (activeSpeakKey === key) {
      activeSpeakKey = null;
      syncSpeakButtonsUI();
    }
  };

  utter.onend = clearIfCurrent;
  utter.onerror = clearIfCurrent;

  window.speechSynthesis.speak(utter);
}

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
      const hay = `${q.question} ${q.category} ${q.subtopic || ''} ${q.suggestedAnswer || ''} ${(q.framework || []).join(' ')} ${q.tip || ''}`.toLowerCase();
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
    const isExpanded = expandedQuestionIds.has(q.id);
    const card = document.createElement('article');
    card.className = `question-card${practiced ? ' is-practiced' : ''}`;
    card.dataset.questionId = q.id;
    const langLabel = q.lang === 'en' ? 'English' : '中文／廣東話';
    const frameworkItems = (q.framework || []).map(item => `<li>${escapeHtml(item)}</li>`).join('');
    const qSpeakKey = `${q.id}:q`;
    const aSpeakKey = `${q.id}:a`;
    const subtopicBadge = q.subtopic ? `<span class="badge badge-subtopic">${escapeHtml(q.subtopic)}</span>` : '';

    card.innerHTML = `
      <div class="question-card-top">
        <div class="question-badges">
          <span class="badge badge-forest">${langLabel}</span>
          <span class="badge badge-amber">${escapeHtml(q.category)}</span>
          ${subtopicBadge}
        </div>
        <button type="button" class="btn btn-sm ${practiced ? 'btn-soft' : 'btn-outline'} btn-toggle-practiced">
          ${practiced ? '✓ 已練習' : '○ 標記已練習'}
        </button>
      </div>
      <div class="question-text-row">
        <p class="question-text">${escapeHtml(q.question)}</p>
        <button
          type="button"
          class="btn btn-outline btn-sm btn-speak-inline"
          data-speak-key="${escapeHtml(qSpeakKey)}"
          data-default-label="🔊 朗讀題目"
          aria-pressed="false"
          aria-label="示範朗讀題目"
          title="以適中語速示範朗讀題目"
        >🔊 朗讀題目</button>
      </div>
      <div class="question-actions">
        <button type="button" class="btn btn-soft btn-sm btn-toggle-hint" aria-expanded="${isExpanded ? 'true' : 'false'}">
          ${isExpanded ? '🙈 收合建議答案與思路' : '💡 顯示建議答案與答題思路'}
        </button>
      </div>
      <div class="question-hint-box${isExpanded ? '' : ' hidden'}">
        ${q.suggestedAnswer ? `
          <div class="suggested-answer-box">
            <div class="suggested-answer-head">
              <span class="suggested-answer-title">⭐ 建議參考答案</span>
              <button
                type="button"
                class="btn btn-soft btn-sm btn-speak-inline"
                data-speak-key="${escapeHtml(aSpeakKey)}"
                data-default-label="🔊 朗讀答案"
                aria-pressed="false"
                aria-label="示範朗讀建議答案"
                title="以適中語速示範朗讀建議答案"
              >🔊 朗讀答案</button>
            </div>
            <p class="suggested-answer-text">${escapeHtml(q.suggestedAnswer)}</p>
          </div>
        ` : ''}
        <div class="framework-section-title">📋 答題思路 / 參考框架</div>
        <ul class="framework-list">${frameworkItems}</ul>
        ${q.tip ? `<p class="tip-callout">🌟 小貼士：${escapeHtml(q.tip)}</p>` : ''}
      </div>
    `;

    card.querySelector(`[data-speak-key="${qSpeakKey}"]`)?.addEventListener('click', () => {
      toggleQuestionSpeech(qSpeakKey, q.question, q.lang);
    });

    if (q.suggestedAnswer) {
      card.querySelector(`[data-speak-key="${aSpeakKey}"]`)?.addEventListener('click', () => {
        toggleQuestionSpeech(aSpeakKey, q.suggestedAnswer, q.lang);
      });
    }

    const hintBtn = card.querySelector('.btn-toggle-hint');
    const hintBox = card.querySelector('.question-hint-box');
    hintBtn.addEventListener('click', () => {
      const isHidden = hintBox.classList.toggle('hidden');
      if (isHidden) {
        expandedQuestionIds.delete(q.id);
        if (activeSpeakKey === aSpeakKey) stopQuestionSpeech();
      } else {
        expandedQuestionIds.add(q.id);
      }
      hintBtn.setAttribute('aria-expanded', isHidden ? 'false' : 'true');
      hintBtn.textContent = isHidden ? '💡 顯示建議答案與答題思路' : '🙈 收合建議答案與思路';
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

  syncSpeakButtonsUI();
}

export function setupSkillsTab() {
  setupEtiquetteDemoModal();

  // Warm up browser voice list if supported
  if (isSpeechSupported() && typeof window.speechSynthesis.getVoices === 'function') {
    window.speechSynthesis.getVoices();
  }

  document.querySelectorAll('#filter-lang-group .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      qFilterLang = btn.dataset.lang;
      document.querySelectorAll('#filter-lang-group .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
      stopQuestionSpeech();
      renderQuestionBank();
    });
  });

  document.querySelectorAll('#filter-cat-group .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      qFilterCat = btn.dataset.cat;
      document.querySelectorAll('#filter-cat-group .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
      stopQuestionSpeech();
      renderQuestionBank();
    });
  });

  document.querySelectorAll('#qbank-rate-group .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextRate = Number(btn.dataset.rate);
      if (!Number.isFinite(nextRate)) return;
      qSpeechRate = nextRate;
      document.querySelectorAll('#qbank-rate-group .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
      showToast(`已切換示範朗讀語速：${btn.textContent.trim()}`);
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

export function renderSkillsTab() {
  renderEtiquetteGrid();
  renderQuestionBank();
}

export const skillsTab = {
  id: 'skills',
  init: setupSkillsTab,
  render: renderSkillsTab,
  onDeactivate() {
    stopEtiquetteMedia();
    stopQuestionSpeech();
    closeModal('etiquette-modal');
  }
};


