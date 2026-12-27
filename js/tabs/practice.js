/* ==========================================================================
   Tab 6 — Practice Simulator (Randomizer, Timer, Web Audio, Recorder) (Agent 06)
   ========================================================================== */

import { getState, getSeedData, saveState } from '../core/store.js';
import { escapeHtml, formatSecondsMMSS, getDateOffsetISO } from '../core/utils.js';
import { showToast } from '../core/ui.js';
import { emit } from '../core/events.js';
import { tr, tText, tEnum } from '../core/i18n.js';
import { recordDailyActivity } from '../core/passport.js';

let lastRandomZhId = null;
let lastRandomEnId = null;
let lastRandomZh = null;
let lastRandomEn = null;

// Timer variables
let timerTotalSec = 30;
let timerRemainingSec = 30;
let timerRunning = false;
let timerEndEpoch = null;
let timerIntervalId = null;
let audioCtx = null;

// Recorder variables
let mediaRecorder = null;
let activeStream = null;
let recChunks = [];
let recIntervalId = null;
let recStartEpoch = 0;
let sessionRecordings = [];

function pickRandomFromList(list, lastId) {
  if (!list.length) return null;
  if (list.length === 1) return list[0];
  const pool = list.filter(item => item.id !== lastId);
  return pool[Math.floor(Math.random() * pool.length)];
}

function applyQuestionToFlipCard(lang, q, { resetFlip = true } = {}) {
  if (!q || !q.question) return;
  const isEn = lang === 'en';
  const card = document.getElementById(isEn ? 'flip-card-en' : 'flip-card-zh');
  const catEl = document.getElementById(isEn ? 'random-en-cat' : 'random-zh-cat');
  const qEl = document.getElementById(isEn ? 'random-en-q' : 'random-zh-q');
  const fwEl = document.getElementById(isEn ? 'random-en-framework' : 'random-zh-framework');
  const tipEl = document.getElementById(isEn ? 'random-en-tip' : 'random-zh-tip');

  if (q.id) {
    if (isEn) {
      lastRandomEnId = q.id;
      lastRandomEn = q;
    } else {
      lastRandomZhId = q.id;
      lastRandomZh = q;
    }
  }

  if (resetFlip) card?.classList.remove('is-flipped');
  if (catEl) catEl.textContent = q.category ? tEnum('questionCategory', q.category) : (isEn ? 'General' : tr('綜合', 'General'));
  if (qEl) qEl.textContent = isEn ? q.question : tText(q.question);
  if (fwEl) {
    fwEl.innerHTML = (Array.isArray(q.framework) ? q.framework : [])
      .map(f => `<li>${escapeHtml(isEn ? f : tText(f))}</li>`)
      .join('');
  }
  if (tipEl) tipEl.textContent = q.tip ? `🌟 ${isEn ? q.tip : tText(q.tip)}` : '';
}

export function drawRandomQuestions() {
  const seedData = getSeedData();
  const all = seedData.questions.questions || [];
  const zhList = all.filter(q => q.lang === 'zh');
  const enList = all.filter(q => q.lang === 'en');

  const zh = pickRandomFromList(zhList, lastRandomZhId);
  const en = pickRandomFromList(enList, lastRandomEnId);

  const zhCard = document.getElementById('flip-card-zh');
  const enCard = document.getElementById('flip-card-en');
  const wasFlipped = (zhCard?.classList.contains('is-flipped')) || (enCard?.classList.contains('is-flipped'));

  zhCard?.classList.remove('is-flipped');
  enCard?.classList.remove('is-flipped');

  const applyContent = () => {
    if (zh) applyQuestionToFlipCard('zh', zh);
    if (en) applyQuestionToFlipCard('en', en);
  };

  if (wasFlipped) {
    setTimeout(applyContent, 240);
  } else {
    applyContent();
  }
}

// Web Audio gentle chime
function ensureAudioContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playGentleChime() {
  if (!document.getElementById('chk-timer-sound')?.checked) return;
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 soft major triad chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.16;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.85);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.9);
    });
  } catch (err) {
    console.warn('Web Audio chime unavailable:', err);
  }
}

export function updateTimerUI() {
  const digitsEl = document.getElementById('timer-display');
  const barEl = document.getElementById('timer-progress-bar');
  const statusEl = document.getElementById('timer-status-text');
  const startBtn = document.getElementById('btn-timer-start');
  if (!digitsEl) return;

  digitsEl.textContent = formatSecondsMMSS(timerRemainingSec);
  digitsEl.classList.toggle('timer-warning', timerRemainingSec > 0 && timerRemainingSec <= 10);

  const pct = timerTotalSec > 0 ? Math.max(0, Math.min(100, (timerRemainingSec / timerTotalSec) * 100)) : 0;
  barEl.style.width = `${pct}%`;

  if (timerRunning) {
    startBtn.textContent = tr('⏸ 暫停計時', '⏸ Pause');
    statusEl.textContent = timerRemainingSec <= 10
      ? tr('⏳ 最後 10 秒，準備簡潔收尾！', '⏳ Final 10 seconds — wrap up cleanly!')
      : tr('計時進行中，保持自然從容節奏...', 'Timer running — keep a calm, natural pace...');
  } else {
    startBtn.textContent = timerRemainingSec === 0
      ? tr('▶ 重新開始', '▶ Restart')
      : (timerRemainingSec < timerTotalSec ? tr('▶ 繼續計時', '▶ Resume') : tr('▶ 開始計時', '▶ Start Timer'));
    if (timerRemainingSec === 0) {
      statusEl.textContent = tr('🔔 時間到！做得非常好！', '🔔 Time is up! Great job!');
    } else if (timerRemainingSec < timerTotalSec) {
      statusEl.textContent = tr('已暫停', 'Paused');
    } else {
      statusEl.textContent = tr('準備好就按開始計時', 'Press Start when ready');
    }
  }
}

function stopTimerInterval() {
  if (timerIntervalId) {
    clearInterval(timerIntervalId);
    timerIntervalId = null;
  }
  timerRunning = false;
}

export function setTimerDuration(seconds) {
  stopTimerInterval();
  timerTotalSec = seconds;
  timerRemainingSec = seconds;
  document.querySelectorAll('#timer-mode-group .pill-btn').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.seconds) === seconds);
  });
  updateTimerUI();
}

function toggleTimer() {
  ensureAudioContext();
  if (timerRunning) {
    timerRemainingSec = Math.max(0, Math.ceil((timerEndEpoch - Date.now()) / 1000));
    stopTimerInterval();
    updateTimerUI();
    return;
  }

  if (timerRemainingSec <= 0) {
    timerRemainingSec = timerTotalSec;
  }
  timerRunning = true;
  timerEndEpoch = Date.now() + timerRemainingSec * 1000;
  updateTimerUI();

  timerIntervalId = setInterval(() => {
    const left = Math.ceil((timerEndEpoch - Date.now()) / 1000);
    if (left <= 0) {
      timerRemainingSec = 0;
      stopTimerInterval();
      updateTimerUI();
      playGentleChime();
    } else {
      timerRemainingSec = left;
      updateTimerUI();
    }
  }, 200);
}

// Voice Recorder via MediaRecorder API
function detectRecorderFormat() {
  if (typeof MediaRecorder === 'undefined') return { mimeType: '', ext: 'webm' };
  const candidates = [
    { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
    { mimeType: 'audio/webm', ext: 'webm' },
    { mimeType: 'audio/mp4', ext: 'm4a' },
    { mimeType: 'audio/ogg;codecs=opus', ext: 'ogg' }
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

function renderRecordings() {
  const listEl = document.getElementById('recordings-list');
  if (!listEl) return;
  listEl.innerHTML = '';

  sessionRecordings.forEach((rec, index) => {
    const item = document.createElement('div');
    item.className = 'recording-item';
    item.innerHTML = `
      <div class="recording-item-top">
        <span>${escapeHtml(tr(`🎧 練習錄音 #${sessionRecordings.length - index}（${rec.durationStr}）`, `🎧 Recording #${sessionRecordings.length - index} (${rec.durationStr})`))}</span>
        <div class="form-actions">
          <a href="${rec.url}" download="${escapeHtml(rec.filename)}" class="btn btn-outline btn-sm">${escapeHtml(tr('⬇️ 下載', '⬇️ Download'))}</a>
          <button type="button" class="btn btn-danger-ghost btn-sm" aria-label="${escapeHtml(tr('刪除錄音', 'Delete recording'))}">✕</button>
        </div>
      </div>
      <audio controls src="${rec.url}"></audio>
    `;

    item.querySelector('.btn-danger-ghost').addEventListener('click', () => {
      URL.revokeObjectURL(rec.url);
      sessionRecordings.splice(index, 1);
      renderRecordings();
    });

    listEl.appendChild(item);
  });
}

async function toggleRecording() {
  const btn = document.getElementById('btn-record-toggle');
  const badge = document.getElementById('rec-status-badge');
  const statusText = document.getElementById('rec-status-text');
  const recDurEl = document.getElementById('rec-duration');
  const noteEl = document.getElementById('rec-compatibility-note');

  if (mediaRecorder && mediaRecorder.state === 'recording') {
    mediaRecorder.stop();
    return;
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
    noteEl.textContent = tr(
      '⚠️ 目前瀏覽環境不支援網頁錄音（請確認使用 HTTPS 或 localhost 並允許麥克風權限）。',
      '⚠️ Web audio recording is not supported here (use HTTPS or localhost with mic permission).'
    );
    showToast(tr('無法啟動錄音，請檢查瀏覽器安全環境與權限', 'Cannot start recording — check browser HTTPS & mic permissions.'));
    return;
  }

  try {
    activeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const format = detectRecorderFormat();
    const options = format.mimeType ? { mimeType: format.mimeType } : undefined;
    mediaRecorder = options ? new MediaRecorder(activeStream, options) : new MediaRecorder(activeStream);
    recChunks = [];

    mediaRecorder.ondataavailable = e => {
      if (e.data && e.data.size > 0) {
        recChunks.push(e.data);
      }
    };

    mediaRecorder.onstop = () => {
      if (recIntervalId) {
        clearInterval(recIntervalId);
        recIntervalId = null;
      }
      const elapsedSec = Math.max(1, Math.round((Date.now() - recStartEpoch) / 1000));
      const blobType = mediaRecorder.mimeType || format.mimeType || 'audio/webm';
      const blob = new Blob(recChunks, { type: blobType });
      const url = URL.createObjectURL(blob);
      const nowStr = new Date().toISOString().slice(11, 19).replace(/:/g, '');

      sessionRecordings.unshift({
        url,
        filename: `road2secondary-practice-${nowStr}.${format.ext}`,
        durationStr: formatSecondsMMSS(elapsedSec)
      });

      if (activeStream) {
        activeStream.getTracks().forEach(t => t.stop());
        activeStream = null;
      }

      btn.textContent = tr('🎙️ 開始錄音', '🎙️ Start Recording');
      btn.classList.remove('btn-primary');
      btn.classList.add('btn-accent');
      badge.classList.remove('recording');
      statusText.textContent = tr('已完成錄音', 'Recording saved');
      recDurEl.textContent = '00:00';
      renderRecordings();
      showToast(tr('🎧 錄音完成，現在可以按播放鍵重聽啦！', '🎧 Recording complete — press Play to review!'));
    };

    mediaRecorder.start();
    recStartEpoch = Date.now();
    btn.textContent = tr('⏹️ 停止錄音', '⏹️ Stop Recording');
    btn.classList.remove('btn-accent');
    btn.classList.add('btn-primary');
    badge.classList.add('recording');
    statusText.textContent = tr('錄音中...', 'Recording...');

    recIntervalId = setInterval(() => {
      const sec = Math.floor((Date.now() - recStartEpoch) / 1000);
      recDurEl.textContent = formatSecondsMMSS(sec);
    }, 250);
  } catch (err) {
    console.warn('Microphone access error:', err);
    noteEl.textContent = tr(
      '⚠️ 未能存取麥克風：請於瀏覽器網址列允許麥克風權限後再試。',
      '⚠️ Could not access microphone — please allow mic permission in your browser.'
    );
    showToast(tr('請先允許瀏覽器存取麥克風權限', 'Please allow microphone access first.'));
  }
}

/* ---------- 8-Minute Full Mock Interview Mode ---------- */

const MOCK_STAGES = [
  {
    key: 'intro',
    seconds: 60,
    timeLabel: '1 分鐘',
    timeLabelEn: '1 min',
    titleZh: '① 自我介紹',
    titleEn: '① Self-Intro',
    lang: 'zh',
    descZh: '先微笑問好「各位老師早晨！」，自然介紹姓名、性格特質、興趣與小學服務經歷，切忌背書語氣。',
    descEn: 'Smile and greet the panel warmly, then share your name, strengths, hobbies, and school roles naturally.'
  },
  {
    key: 'en-qa',
    seconds: 120,
    timeLabel: '2 分鐘',
    timeLabelEn: '2 min',
    titleZh: '② 英文對答',
    titleEn: '② English Q&A',
    lang: 'en',
    descZh: '用清晰聲量及完整句子作答英文個人或校園題（Point → Reason → Example），聽不清可禮貌請考官重複。',
    descEn: 'Answer in clear full sentences using Point → Reason → Example. Keep steady eye contact and smile!'
  },
  {
    key: 'zh-scenario',
    seconds: 180,
    timeLabel: '3 分鐘',
    timeLabelEn: '3 min',
    titleZh: '③ 中文處境／個人',
    titleEn: '③ Chinese Scenario',
    lang: 'zh',
    descZh: '遇上處境解難或校園挑戰題時，先冷靜分析，展現同理心、責任感與解決問題的具體步驟。',
    descEn: 'Stay calm on situational prompts: show empathy, clear priorities, and practical problem-solving steps.'
  },
  {
    key: 'closing',
    seconds: 120,
    timeLabel: '2 分鐘',
    timeLabelEn: '2 min',
    titleZh: '④ 時事價值觀與收尾',
    titleEn: '④ News & Closing',
    lang: 'zh',
    descZh: '運用「摘要＋正反觀點＋建議反思」作答時事或品德題，結束時微笑說「多謝各位老師！」並推好椅子。',
    descEn: 'Use Summary → Pros/Cons → Reflection, then thank the teachers warmly and push your chair back gently.'
  }
];

let mockActive = false;
let mockCompleted = false;
let mockStageIndex = 0;

function pickMockQuestionForStage(stage) {
  const seedData = getSeedData();
  const all = seedData?.questions?.questions || [];
  const state = getState();

  if (stage.key === 'intro') {
    const draft = String(state?.selfIntro?.zh1 || '').trim();
    const preview = draft ? `${draft.slice(0, 72)}${draft.length > 72 ? '…' : ''}` : tr('（可在「我的個人檔案」先準備自我介紹講稿）', '(Draft your intro in My Profile & Intro)');
    return {
      id: 'mock-intro',
      lang: 'zh',
      category: tr('自我介紹', 'Self-Intro'),
      question: tr('各位老師好！請用約 1 分鐘介紹一下你自己。', 'Good morning! Please introduce yourself in about 1 minute.'),
      framework: [
        tr('基本資料：姓名、小學及一兩個性格特質', 'Basics: name, school, 1–2 personality traits'),
        tr('學習與興趣亮點（附具體活動／比賽經驗）', 'Strengths & hobbies with 1 real example'),
        tr(`你的講稿開頭參考：${preview}`, `Your draft opening: ${preview}`)
      ],
      tip: tr('保持自然微笑，語速約每分鐘 180–200 字，避免背書語氣。', 'Smile naturally and speak at a relaxed, conversational pace.')
    };
  }

  if (stage.key === 'en-qa') {
    const pool = all.filter(q => q.lang === 'en' && ['個人成長', '校園點滴', '家庭生活', '朋友與社交'].includes(q.category));
    return pickRandomFromList(pool.length ? pool : all.filter(q => q.lang === 'en'), lastRandomEnId);
  }

  if (stage.key === 'zh-scenario') {
    const pool = all.filter(q => q.lang === 'zh' && ['處境解難', '個人成長', '校園點滴', '朋友與社交'].includes(q.category));
    return pickRandomFromList(pool.length ? pool : all.filter(q => q.lang === 'zh'), lastRandomZhId);
  }

  const pool = all.filter(q => q.lang === 'zh' && ['時事創意', '品德價值觀', '數理常識'].includes(q.category));
  return pickRandomFromList(pool.length ? pool : all.filter(q => q.lang === 'zh'), lastRandomZhId);
}

function loadCurrentMockStage({ resetTimer = true } = {}) {
  const stage = MOCK_STAGES[mockStageIndex];
  if (!stage) return;
  const q = pickMockQuestionForStage(stage);
  if (q) {
    applyQuestionToFlipCard(stage.lang, q);
  }
  if (resetTimer) {
    setTimerDuration(stage.seconds);
  }
  renderFullMockUI();
}

function renderFullMockUI() {
  const stepper = document.getElementById('full-mock-stepper');
  const stageBox = document.getElementById('full-mock-stage-box');
  const badge = document.getElementById('mock-mode-badge');
  const startBtn = document.getElementById('btn-mock-start');
  const nextBtn = document.getElementById('btn-mock-next');
  const swapBtn = document.getElementById('btn-mock-swap');
  const stopBtn = document.getElementById('btn-mock-stop');
  if (!stepper || !stageBox) return;

  stepper.innerHTML = MOCK_STAGES.map((st, idx) => {
    const stateCls = mockCompleted
      ? 'is-done'
      : (mockActive ? (idx < mockStageIndex ? 'is-done' : (idx === mockStageIndex ? 'is-active' : '')) : '');
    return `
      <div class="mock-step ${stateCls}" role="listitem">
        <span class="mock-step-title">${escapeHtml(tr(st.titleZh, st.titleEn))}</span>
        <span class="mock-step-time">${escapeHtml(tr(st.timeLabel, st.timeLabelEn))}</span>
      </div>
    `;
  }).join('');

  if (mockCompleted) {
    if (badge) badge.textContent = tr('✓ 已完成 8 分鐘模擬', '✓ 8-Min Mock Complete');
    stageBox.innerHTML = `
      <div class="mock-complete-inner">
        <strong>${escapeHtml(tr('🎉 太棒了！你已完成整套 8 分鐘全真模擬面試！', '🎉 Awesome! You completed the full 8-minute mock interview!'))}</strong>
        <p>${escapeHtml(tr('趁記憶猶新，現在就到下方「5 維度評分表」記錄強項與下次改進點吧！', 'Score your performance right below in the 5-Dimension Rubric while it is fresh!'))}</p>
        <button type="button" class="btn btn-primary btn-sm" id="btn-mock-goto-rubric">${escapeHtml(tr('📋 立即前往評分表', '📋 Jump to Rubric'))}</button>
      </div>
    `;
    stageBox.querySelector('#btn-mock-goto-rubric')?.addEventListener('click', () => {
      const ctxInput = document.getElementById('rubric-context');
      if (ctxInput && !ctxInput.value.trim()) {
        ctxInput.value = tr('8 分鐘全真模擬面試', '8-Min Full Mock Interview');
      }
      document.getElementById('practice-rubric-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    startBtn?.classList.remove('hidden');
    if (startBtn) startBtn.textContent = tr('↺ 再來一次 8 分鐘模擬', '↺ Run Another 8-Min Mock');
    nextBtn?.classList.add('hidden');
    swapBtn?.classList.add('hidden');
    stopBtn?.classList.add('hidden');
    return;
  }

  if (!mockActive) {
    if (badge) badge.textContent = tr('4 階段連貫模擬', '4-Stage Guided');
    stageBox.innerHTML = `<p class="mock-idle-text">${escapeHtml(tr('按下方「開始 8 分鐘模擬」，系統會逐階段把題目載入抽題卡並自動調好倒數秒數（1 → 2 → 3 → 2 分鐘）。', 'Tap "Start 8-Min Mock" to load each stage prompt and set the timer automatically (1 → 2 → 3 → 2 min).'))}</p>`;
    startBtn?.classList.remove('hidden');
    if (startBtn) startBtn.textContent = tr('▶ 開始 8 分鐘模擬', '▶ Start 8-Min Mock');
    nextBtn?.classList.add('hidden');
    swapBtn?.classList.add('hidden');
    stopBtn?.classList.add('hidden');
    return;
  }

  const stage = MOCK_STAGES[mockStageIndex];
  const isLast = mockStageIndex === MOCK_STAGES.length - 1;
  if (badge) badge.textContent = tr(`進行中：第 ${mockStageIndex + 1} / 4 階段`, `Stage ${mockStageIndex + 1} / 4`);
  stageBox.innerHTML = `
    <div class="mock-active-inner">
      <div class="mock-active-title">
        <strong>${escapeHtml(tr(stage.titleZh, stage.titleEn))}</strong>
        <span class="badge badge-amber">⏱️ ${escapeHtml(tr(stage.timeLabel, stage.timeLabelEn))}</span>
      </div>
      <p>${escapeHtml(tr(stage.descZh, stage.descEn))}</p>
    </div>
  `;

  startBtn?.classList.add('hidden');
  nextBtn?.classList.remove('hidden');
  if (nextBtn) nextBtn.textContent = isLast ? tr('✓ 完成模擬並評分', '✓ Finish & Score') : tr('→ 下一階段', '→ Next Stage');
  swapBtn?.classList.toggle('hidden', stage.key === 'intro');
  stopBtn?.classList.remove('hidden');
}

/* ---------- 5-Dimension Mock Interview Rubric ---------- */

const RUBRIC_DIMENSIONS = [
  {
    key: 'posture',
    icon: '👀',
    labelZh: '眼神與儀態',
    labelEn: 'Eye Contact & Posture',
    tipZh: '下次回答前先企定／坐直，輪流望向考官微笑點頭，減少低頭或小動作。',
    tipEn: 'Sit upright and share gentle eye contact with each interviewer while listening and speaking.'
  },
  {
    key: 'voice',
    icon: '🔊',
    labelZh: '聲量與咬字',
    labelEn: 'Voice & Clarity',
    tipZh: '試試放慢半拍、開大口咬字，並在句尾保持穩定音量，避免細聲收尾。',
    tipEn: 'Slow down slightly and project clearly all the way to the end of each sentence.'
  },
  {
    key: 'structure',
    icon: '🧭',
    labelZh: '內容條理',
    labelEn: 'Structure & Logic',
    tipZh: '多用「立場 → 原因 → 例子 → 小結」框架，以及「首先、此外、總括而言」連接。',
    tipEn: 'Use Point → Reason → Example → Summary with clear linking words like First, Also, Finally.'
  },
  {
    key: 'sincerity',
    icon: '✨',
    labelZh: '真誠與個人例子',
    labelEn: 'Sincerity & Examples',
    tipZh: '把抽象形容詞換成 1 個小學真實故事，更容易令老師記住你的閃光點。',
    tipEn: 'Swap general adjectives for one real primary school story so your personality shines.'
  },
  {
    key: 'timing',
    icon: '⏱️',
    labelZh: '時間掌握',
    labelEn: 'Time Management',
    tipZh: '練習最後 10 秒用一句簡潔小結收尾，既不超時也不會過早停頓冷場。',
    tipEn: 'Practise wrapping up cleanly during the final 10 seconds without rushing or trailing off.'
  }
];

let rubricDraftScores = { posture: 4, voice: 4, structure: 4, sincerity: 4, timing: 4 };
let latestSavedRubric = null;

function getRubricEvaluatorLabel(ev) {
  if (ev === 'teacher') return tr('老師評分', 'Teacher');
  if (ev === 'parent') return tr('家長評分', 'Parent');
  return tr('自評', 'Self-check');
}

function getRubricDimensionsSafe() {
  return Array.isArray(getState().practiceRubrics) ? getState().practiceRubrics : (getState().practiceRubrics = []);
}

function updateRubricLiveTotal() {
  const el = document.getElementById('rubric-live-total');
  if (!el) return;
  const total = RUBRIC_DIMENSIONS.reduce((sum, d) => sum + (rubricDraftScores[d.key] || 4), 0);
  el.textContent = `${total} / 25`;
}

function renderRubricDimensions() {
  const container = document.getElementById('rubric-dimensions');
  if (!container) return;
  container.innerHTML = '';

  RUBRIC_DIMENSIONS.forEach(dim => {
    const val = rubricDraftScores[dim.key] || 4;
    const row = document.createElement('div');
    row.className = 'rubric-dim-row';
    const starsHtml = [1, 2, 3, 4, 5].map(n => `
      <button
        type="button"
        class="star-btn${n <= val ? ' is-active' : ''}"
        data-dim="${dim.key}"
        data-star="${n}"
        aria-label="${escapeHtml(`${tr(dim.labelZh, dim.labelEn)} ${n} / 5`)}"
        aria-pressed="${n <= val ? 'true' : 'false'}"
      >★</button>
    `).join('');

    row.innerHTML = `
      <div class="rubric-dim-info">
        <span class="rubric-dim-name">${dim.icon} ${escapeHtml(tr(dim.labelZh, dim.labelEn))}</span>
        <span class="rubric-dim-val">${val} / 5</span>
      </div>
      <div class="star-rating-group" role="group" aria-label="${escapeHtml(tr(dim.labelZh, dim.labelEn))}">
        ${starsHtml}
      </div>
    `;

    row.querySelectorAll('.star-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        rubricDraftScores[dim.key] = Number(btn.dataset.star);
        renderRubricDimensions();
        updateRubricLiveTotal();
      });
    });

    container.appendChild(row);
  });

  updateRubricLiveTotal();
}

function computeRubricCoaching(record) {
  let strongest = RUBRIC_DIMENSIONS[0];
  let weakest = RUBRIC_DIMENSIONS[0];
  RUBRIC_DIMENSIONS.forEach(d => {
    const sc = record.scores?.[d.key] || 0;
    if (sc > (record.scores?.[strongest.key] || 0)) strongest = d;
    if (sc < (record.scores?.[weakest.key] || 0)) weakest = d;
  });
  return { strongest, weakest };
}

function renderRubricFeedback() {
  const box = document.getElementById('rubric-latest-feedback');
  if (!box) return;
  if (!latestSavedRubric) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }

  const { strongest, weakest } = computeRubricCoaching(latestSavedRubric);
  const allEqualMax = RUBRIC_DIMENSIONS.every(d => (latestSavedRubric.scores?.[d.key] || 0) === 5);

  box.classList.remove('hidden');
  box.innerHTML = `
    <div class="rubric-feedback-head">
      <strong>${escapeHtml(tr(`✨ 本次評分分析：${latestSavedRubric.total} / 25 分`, `✨ Feedback Summary: ${latestSavedRubric.total} / 25`))}</strong>
      <span class="badge badge-forest">${escapeHtml(getRubricEvaluatorLabel(latestSavedRubric.evaluator))}</span>
    </div>
    <p>${escapeHtml(tr(`🌟 最突出強項：${strongest.icon} ${strongest.labelZh}（${latestSavedRubric.scores[strongest.key]}/5）`, `🌟 Top strength: ${strongest.icon} ${strongest.labelEn} (${latestSavedRubric.scores[strongest.key]}/5)`))}</p>
    <p>${allEqualMax
      ? escapeHtml(tr('🏆 五個維度全部滿分！繼續保持這份從容與真誠，可以挑戰更難的時事或英文題！', '🏆 Perfect 25/25! Keep this poise and challenge yourself with tougher news or English prompts!'))
      : escapeHtml(tr(`🎯 下次優先突破：${weakest.icon} ${weakest.labelZh}（${latestSavedRubric.scores[weakest.key]}/5）— ${weakest.tipZh}`, `🎯 Next focus: ${weakest.icon} ${weakest.labelEn} (${latestSavedRubric.scores[weakest.key]}/5) — ${weakest.tipEn}`))}</p>
  `;
}

function renderRubricHistory() {
  const listEl = document.getElementById('rubric-history-list');
  const avgBadge = document.getElementById('rubric-avg-badge');
  if (!listEl) return;

  const list = getRubricDimensionsSafe();
  if (avgBadge) {
    if (!list.length) {
      avgBadge.textContent = tr('尚無評分紀錄', 'No scores yet');
    } else {
      const avg = (list.reduce((s, r) => s + (r.total || 0), 0) / list.length).toFixed(1);
      avgBadge.textContent = tr(`平均 ${avg} / 25 · 共 ${list.length} 次`, `Avg ${avg} / 25 · ${list.length} saved`);
    }
  }

  listEl.innerHTML = '';
  if (!list.length) {
    listEl.innerHTML = `<div class="empty-state">${escapeHtml(tr('完成第一次評分後，紀錄與進步趨勢會顯示在這裡！', 'Save your first score above to track progress here!'))}</div>`;
    return;
  }

  list.slice(0, 10).forEach(rec => {
    const item = document.createElement('div');
    item.className = 'rubric-history-item';
    const dimChips = RUBRIC_DIMENSIONS.map(d => `<span class="rubric-mini-chip">${d.icon} ${rec.scores?.[d.key] || 0}</span>`).join('');
    item.innerHTML = `
      <div class="rubric-history-top">
        <div class="rubric-history-meta">
          <span class="badge badge-sky">${escapeHtml(getRubricEvaluatorLabel(rec.evaluator))}</span>
          <span class="badge badge-amber">${rec.total} / 25</span>
          <span class="rubric-history-date">${escapeHtml(rec.date)}</span>
          ${rec.context ? `<strong class="rubric-history-ctx">${escapeHtml(rec.context)}</strong>` : ''}
        </div>
        <div class="rubric-history-actions">
          <button type="button" class="btn btn-sm ${rec.syncedToWall ? 'btn-soft' : 'btn-outline'} btn-sync-rubric" ${rec.syncedToWall ? 'disabled' : ''}>
            ${escapeHtml(rec.syncedToWall ? tr('✓ 已貼成就牆', '✓ On Win Wall') : tr('🌟 同步到成就牆', '🌟 Log to Win Wall'))}
          </button>
          <button type="button" class="btn btn-danger-ghost btn-sm btn-del-rubric" aria-label="${escapeHtml(tr('刪除紀錄', 'Delete record'))}">✕</button>
        </div>
      </div>
      <div class="rubric-mini-chips">${dimChips}</div>
      ${rec.note ? `<p class="rubric-history-note">💬 ${escapeHtml(rec.note)}</p>` : ''}
    `;

    item.querySelector('.btn-sync-rubric')?.addEventListener('click', () => {
      if (rec.syncedToWall) return;
      const state = getState();
      const stars = rec.total >= 21 ? '⭐⭐⭐' : (rec.total >= 15 ? '⭐⭐' : '⭐');
      const ctxPart = rec.context ? `「${rec.context}」` : '模擬面試練習';
      state.achievements.unshift({
        id: `ach-rub-${Date.now()}`,
        date: rec.date || getDateOffsetISO(0),
        tag: '克服緊張完成練習',
        stars,
        note: `${ctxPart}獲得 ${rec.total}/25 分（${getRubricEvaluatorLabel(rec.evaluator)}）${rec.note ? `：${rec.note}` : '！'}`
      });
      rec.syncedToWall = true;
      saveState();
      emit('achievements:changed');
      renderRubricHistory();
      showToast(tr('🌟 已將評分成就貼到「成就牆」！', '🌟 Score logged to your Win Wall!'));
    });

    item.querySelector('.btn-del-rubric')?.addEventListener('click', () => {
      const state = getState();
      state.practiceRubrics = getRubricDimensionsSafe().filter(r => r.id !== rec.id);
      if (latestSavedRubric?.id === rec.id) latestSavedRubric = null;
      saveState();
      renderRubricFeedback();
      renderRubricHistory();
    });

    listEl.appendChild(item);
  });
}

export function setupPracticeCenter() {
  drawRandomQuestions();

  document.getElementById('btn-draw-random')?.addEventListener('click', drawRandomQuestions);

  document.getElementById('btn-mock-start')?.addEventListener('click', () => {
    mockActive = true;
    mockCompleted = false;
    mockStageIndex = 0;
    loadCurrentMockStage({ resetTimer: true });
    showToast(tr('🎬 8 分鐘全真模擬開始！先從 1 分鐘自我介紹開始。', '🎬 8-min full mock started! Begin with your 1-min intro.'));
  });

  document.getElementById('btn-mock-next')?.addEventListener('click', () => {
    if (mockStageIndex < MOCK_STAGES.length - 1) {
      mockStageIndex += 1;
      loadCurrentMockStage({ resetTimer: true });
      showToast(tr(`進入第 ${mockStageIndex + 1} / 4 階段，計時已自動切換！`, `Stage ${mockStageIndex + 1} / 4 ready — timer updated!`));
    } else {
      mockActive = false;
      mockCompleted = true;
      stopTimerInterval();
      updateTimerUI();
      renderFullMockUI();
      playGentleChime();
      showToast(tr('🎉 恭喜完成 8 分鐘全真模擬！可以前往下方評分。', '🎉 Full 8-min mock complete! Score it below.'));
    }
  });

  document.getElementById('btn-mock-swap')?.addEventListener('click', () => {
    if (!mockActive) return;
    loadCurrentMockStage({ resetTimer: false });
    showToast(tr('已為此階段換上一條新題目！', 'Swapped in a new prompt for this stage!'));
  });

  document.getElementById('btn-mock-stop')?.addEventListener('click', () => {
    mockActive = false;
    mockCompleted = false;
    mockStageIndex = 0;
    stopTimerInterval();
    updateTimerUI();
    renderFullMockUI();
  });

  ['flip-card-zh', 'flip-card-en'].forEach(id => {
    const card = document.getElementById(id);
    if (!card) return;
    card.addEventListener('click', () => card.classList.toggle('is-flipped'));
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        card.classList.toggle('is-flipped');
      }
    });
  });

  document.querySelectorAll('#timer-mode-group .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => setTimerDuration(Number(btn.dataset.seconds)));
  });
  document.getElementById('btn-timer-start')?.addEventListener('click', toggleTimer);
  document.getElementById('btn-timer-reset')?.addEventListener('click', () => setTimerDuration(timerTotalSec));
  updateTimerUI();

  document.getElementById('btn-record-toggle')?.addEventListener('click', toggleRecording);

  document.getElementById('btn-log-practice-win')?.addEventListener('click', () => {
    const state = getState();
    state.achievements.unshift({
      id: `ach-${Date.now()}`,
      date: getDateOffsetISO(0),
      tag: '克服緊張完成練習',
      stars: '⭐⭐⭐',
      note: '剛在實戰練習中心完成了中英文抽題與模擬計時練習！'
    });
    saveState();
    emit('achievements:changed');
    recordDailyActivity('practice');
    showToast(tr('🌟 已把這次練習貼到「成就牆」啦！', '🌟 Practice logged to your Win Wall!'));
  });

  document.getElementById('rubric-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const state = getState();
    const evaluator = document.getElementById('rubric-evaluator')?.value || 'self';
    const context = (document.getElementById('rubric-context')?.value || '').trim().slice(0, 80);
    const note = (document.getElementById('rubric-note')?.value || '').trim().slice(0, 200);
    const scores = { ...rubricDraftScores };
    const total = RUBRIC_DIMENSIONS.reduce((sum, d) => sum + (scores[d.key] || 0), 0);

    const record = {
      id: `rub-${Date.now()}`,
      date: getDateOffsetISO(0),
      evaluator,
      context,
      scores,
      total,
      note,
      syncedToWall: false
    };

    if (!Array.isArray(state.practiceRubrics)) state.practiceRubrics = [];
    state.practiceRubrics.unshift(record);
    if (state.practiceRubrics.length > 50) state.practiceRubrics.length = 50;
    latestSavedRubric = record;
    saveState();
    recordDailyActivity('practice');

    const noteEl = document.getElementById('rubric-note');
    if (noteEl) noteEl.value = '';
    renderRubricFeedback();
    renderRubricHistory();
    showToast(tr(`💾 已儲存評分（${total} / 25）並產生專屬建議！`, `💾 Score saved (${total} / 25) with feedback!`));
  });

  renderFullMockUI();
  renderRubricDimensions();
  renderRubricHistory();
}

function renderPracticeView() {
  updateTimerUI();
  renderRecordings();
  renderFullMockUI();
  renderRubricDimensions();
  renderRubricFeedback();
  renderRubricHistory();
  if (lastRandomZh) applyQuestionToFlipCard('zh', lastRandomZh, { resetFlip: false });
  if (lastRandomEn) applyQuestionToFlipCard('en', lastRandomEn, { resetFlip: false });
  const statusText = document.getElementById('rec-status-text');
  if (statusText && (!mediaRecorder || mediaRecorder.state !== 'recording')) {
    statusText.textContent = sessionRecordings.length
      ? tr('已完成錄音', 'Recording saved')
      : tr('待命中', 'Standby');
  }
}

export const practiceTab = {
  id: 'practice',
  init: setupPracticeCenter,
  render: renderPracticeView,
  onActivate(params) {
    if (params && typeof params.timerSeconds === 'number') {
      setTimerDuration(params.timerSeconds);
    }
    if (params && params.focusQuestion && params.focusQuestion.question) {
      const fq = params.focusQuestion;
      const lang = fq.lang === 'en' ? 'en' : 'zh';
      applyQuestionToFlipCard(lang, fq);
      if (typeof params.practiceToast === 'string' && params.practiceToast.trim()) {
        showToast(tText(params.practiceToast.trim()));
      } else if (params.timerSeconds === 300) {
        showToast(tr('🎯 已載入小組討論題目與 5 分鐘模擬計時，準備好就開始！', '🎯 Loaded group prompt with 5-minute timer — ready when you are!'));
      } else {
        showToast(lang === 'en'
          ? tr('🎯 已載入今日英文教師提問與 1 分鐘計時，開始練習吧！', '🎯 Loaded English teacher prompt with 1-minute timer!')
          : tr('🎯 已載入今日中文教師提問與 1 分鐘計時，開始練習吧！', '🎯 Loaded Chinese teacher prompt with 1-minute timer!'));
      }
    }
  },
  onDeactivate() {
    if (timerRunning) {
      stopTimerInterval();
      updateTimerUI();
    }
  }
};
