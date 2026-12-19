/* ==========================================================================
   Tab 1 — Dashboard, Countdown, Daily Teacher Q&A, Milestones & Checklist (Agent 01)
   ========================================================================== */

import { getState, saveState } from '../core/store.js';
import { escapeHtml, fetchJsonSafe, getHKDateISO, shiftDateISO } from '../core/utils.js';
import { showToast, switchTab } from '../core/ui.js';
import { emit } from '../core/events.js';

const FALLBACK_DAILY_TEACHER_QA = [
  {
    id: 'dtq-zh-01',
    lang: 'zh',
    category: '個人成長',
    teacherRole: '中一班主任',
    question: '請用大約一分鐘介紹自己，並且告訴我你小學六年裡最自豪的一件事。',
    intent: '觀察學生的自信表達、組織條理及自我肯定能力。',
    suggestedAnswer: '老師早晨，我叫陳一心，今年就讀小六。我的性格開朗而有耐性，平日喜歡閱讀科學故事和打羽毛球。小學六年裡，我最自豪的事是五年級加入學校合唱團後，從原本不敢上台到靠每天練習完成音樂會演出。這件事令我明白，只要肯踏出第一步並持續努力，自己一定可以突破緊張。',
    keyPoints: [
      '簡潔自我介紹：姓名、個性特質與 1 至 2 項真實興趣',
      '選一件有「成長轉變」的經歷，而非只報獎項名稱',
      '用一句話總結這件事令你學到什麼價值觀'
    ],
    avoid: '切忌只背誦長長一串比賽獎狀，卻沒有講出自己的感受和努力過程。',
    followUp: '在練習期間有沒有試過想放棄？當時是誰鼓勵你堅持下去？'
  },
  {
    id: 'dtq-zh-02',
    lang: 'zh',
    category: '選校動機',
    teacherRole: '副校長',
    question: '香港有很多優秀的中學，為什麼你會特別想報讀我們學校？',
    intent: '確認學生對學校有真實了解，而非由家長代為報讀。',
    suggestedAnswer: '老師您好，我之前和爸爸媽媽看過貴校的資訊日影片和網頁，特別欣賞學校重視全人發展和濃厚的英語學習氣氛。我知道貴校設有創科實驗室和英文戲劇學會，配合我喜歡動手探究和表達自己的興趣，所以我非常希望能成為貴校的一份子。',
    keyPoints: [
      '講出 1 至 2 個貴校真實特色（課程、學會、校風或價值觀）',
      '把學校特色連結到自己的興趣、強項或學習目標',
      '分享參觀開放日或瀏覽網頁時的真實感受'
    ],
    avoid: '切忌只答「因為離家近」、「因為名氣大」或「因為爸媽叫我報」。',
    followUp: '如果成功入讀本校，你中一最想加入哪一個學會？為什麼？'
  },
  {
    id: 'dtq-en-01',
    lang: 'en',
    category: '個人成長',
    teacherRole: 'English Panel Teacher',
    question: 'Could you tell me about a hobby you truly enjoy and what you have learned from it?',
    intent: '評估英語口語流暢度，以及能否將興趣連結至個人品格成長。',
    suggestedAnswer: 'My favourite hobby is playing the piano. I started learning four years ago, and I practise for about twenty minutes every day. At first, fast pieces felt really tricky, but breaking each song into small sections taught me patience and discipline. Playing music also helps me relax before exams.',
    keyPoints: [
      '清楚說出 1 項真實熱愛的興趣與練習習慣',
      '分享一個學習過程中曾遇到的難關',
      '連結至正向特質（耐性、自律、抗壓或減壓）'
    ],
    avoid: '切忌只背誦興趣清單，沒有任何細節或學習體會。',
    followUp: 'If you could try a brand new hobby in Form 1, what would you choose?'
  },
  {
    id: 'dtq-en-02',
    lang: 'en',
    category: '選校動機',
    teacherRole: 'Vice Principal',
    question: 'Why would you like to study in an English Medium of Instruction secondary school?',
    intent: '了解學生對英中學習環境的動機，以及面對全英語授課的準備態度。',
    suggestedAnswer: 'I would love to study in an EMI school because learning different subjects in English will build my confidence and open doors to the wider world. I know new words in Science or Geography may be challenging at first, so I am reading English storybooks every evening and keeping a vocabulary notebook.',
    keyPoints: [
      '道出正面動機：提升英語自信、擴闊國際視野',
      '坦誠面對新科目生字的挑戰，展現真實思考',
      '提出具體準備方法：每晚閱讀與建立生字簿'
    ],
    avoid: "切忌只答 'Because my parents told me' 或逞強說 'English is super easy for me'。",
    followUp: 'Which subject do you think will be the most challenging to learn in English?'
  }
];

let dailyQaItems = FALLBACK_DAILY_TEACHER_QA;
let dailyQaOffset = 0;
let dailyQaSpeechRate = 0.9;
let activeDailySpeakKey = null;
const expandedDailyQaIds = new Set();

function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
}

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
      .replace(/\s*\/\s*/g, '. ');
  } else {
    clean = clean.replace(/\s*[／/]\s*/g, '，');
  }
  return clean;
}

function syncDailySpeakButtonsUI() {
  document.querySelectorAll('#daily-qa-grid .btn-daily-speak').forEach(btn => {
    const key = btn.dataset.speakKey;
    const isSpeaking = Boolean(activeDailySpeakKey && key === activeDailySpeakKey);
    const defaultLabel = btn.dataset.defaultLabel || '🔊 朗讀';
    btn.classList.toggle('is-speaking', isSpeaking);
    btn.setAttribute('aria-pressed', isSpeaking ? 'true' : 'false');
    btn.textContent = isSpeaking ? '⏹ 停止' : defaultLabel;
  });
}

function stopDailyQaSpeech() {
  activeDailySpeakKey = null;
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
  syncDailySpeakButtonsUI();
}

function toggleDailyQaSpeech(key, rawText, lang) {
  if (!isSpeechSupported()) {
    showToast('此瀏覽器暫不支援語音朗讀功能');
    return;
  }

  if (activeDailySpeakKey === key) {
    stopDailyQaSpeech();
    return;
  }

  window.speechSynthesis.cancel();
  activeDailySpeakKey = key;
  syncDailySpeakButtonsUI();

  const utter = new SpeechSynthesisUtterance(sanitizeTextForSpeech(rawText, lang));
  utter.lang = lang === 'en' ? 'en-GB' : 'zh-HK';
  utter.rate = dailyQaSpeechRate;
  utter.pitch = 1.0;

  const voice = pickBestVoice(lang);
  if (voice) utter.voice = voice;

  const clearIfCurrent = () => {
    if (activeDailySpeakKey === key) {
      activeDailySpeakKey = null;
      syncDailySpeakButtonsUI();
    }
  };

  utter.onend = clearIfCurrent;
  utter.onerror = clearIfCurrent;
  window.speechSynthesis.speak(utter);
}

function ensureDailyQaState(state) {
  if (!state.dashboard.dailyQa || typeof state.dashboard.dailyQa !== 'object') {
    state.dashboard.dailyQa = { completedByDate: {}, loggedAchievementDates: [] };
  }
  if (!state.dashboard.dailyQa.completedByDate || typeof state.dashboard.dailyQa.completedByDate !== 'object') {
    state.dashboard.dailyQa.completedByDate = {};
  }
  if (!Array.isArray(state.dashboard.dailyQa.loggedAchievementDates)) {
    state.dashboard.dailyQa.loggedAchievementDates = [];
  }
  return state.dashboard.dailyQa;
}

function pruneDailyQaRecords(dailyQa, todayHK) {
  const cutoff = shiftDateISO(todayHK, -90);
  Object.keys(dailyQa.completedByDate).forEach(dateKey => {
    if (dateKey < cutoff || !Array.isArray(dailyQa.completedByDate[dateKey]) || dailyQa.completedByDate[dateKey].length === 0) {
      delete dailyQa.completedByDate[dateKey];
    }
  });
  dailyQa.loggedAchievementDates = [...new Set(dailyQa.loggedAchievementDates)]
    .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= cutoff)
    .sort()
    .slice(-90);
}

function getDayIndexFromISO(dateISO) {
  const [y, m, d] = String(dateISO).split('-').map(Number);
  return Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / 86400000);
}

function computeDailyQaStreak(completedByDate, todayHK) {
  const hasEntry = dateKey => Array.isArray(completedByDate?.[dateKey]) && completedByDate[dateKey].length > 0;
  let cursor = hasEntry(todayHK) ? todayHK : shiftDateISO(todayHK, -1);
  let streak = 0;
  while (streak < 365 && hasEntry(cursor)) {
    streak += 1;
    cursor = shiftDateISO(cursor, -1);
  }
  return streak;
}

function getActiveDailyPair(todayHK) {
  const zhList = dailyQaItems.filter(q => q.lang === 'zh');
  const enList = dailyQaItems.filter(q => q.lang === 'en');
  const dayIndex = getDayIndexFromISO(todayHK);
  const pair = [];

  if (zhList.length > 0) {
    const idx = (((dayIndex + dailyQaOffset) % zhList.length) + zhList.length) % zhList.length;
    pair.push(zhList[idx]);
  }
  if (enList.length > 0) {
    const idx = (((dayIndex + dailyQaOffset) % enList.length) + enList.length) % enList.length;
    pair.push(enList[idx]);
  }
  return pair;
}

export async function loadDailyTeacherQA() {
  try {
    const data = await fetchJsonSafe('./data/daily-teacher-qa.json');
    if (data && Array.isArray(data.questions) && data.questions.length > 0) {
      const valid = data.questions.filter(
        q => q && q.id && (q.lang === 'zh' || q.lang === 'en') && q.question && q.suggestedAnswer
      );
      if (valid.some(q => q.lang === 'zh') && valid.some(q => q.lang === 'en')) {
        dailyQaItems = valid;
        return;
      }
    }
    dailyQaItems = FALLBACK_DAILY_TEACHER_QA;
  } catch (err) {
    console.info('Could not load daily-teacher-qa.json, using built-in fallback.', err);
    dailyQaItems = FALLBACK_DAILY_TEACHER_QA;
  }
}

export function renderDailyTeacherQA() {
  const grid = document.getElementById('daily-qa-grid');
  if (!grid) return;

  const state = getState();
  const dailyQa = ensureDailyQaState(state);
  const todayHK = getHKDateISO();
  const completedToday = Array.isArray(dailyQa.completedByDate[todayHK]) ? dailyQa.completedByDate[todayHK] : [];
  const todayDoneCount = completedToday.length;
  const streak = computeDailyQaStreak(dailyQa.completedByDate, todayHK);
  const pair = getActiveDailyPair(todayHK);
  const hasLoggedToday = dailyQa.loggedAchievementDates.includes(todayHK);

  const dateBadge = document.getElementById('daily-qa-date-badge');
  const progressBadge = document.getElementById('daily-qa-progress-badge');
  const streakBadge = document.getElementById('daily-qa-streak-badge');
  const resetBtn = document.getElementById('btn-daily-qa-reset-today');
  const logWinBtn = document.getElementById('btn-daily-qa-log-win');
  const footerNote = document.getElementById('daily-qa-footer-note');

  if (dateBadge) {
    dateBadge.textContent = dailyQaOffset === 0
      ? `📅 ${todayHK} 今日精選`
      : `🔀 額外練習組 #${dailyQaOffset}`;
  }

  if (progressBadge) {
    if (todayDoneCount >= 2) {
      progressBadge.textContent = todayDoneCount > 2
        ? `✓ 今日已完成 ${todayDoneCount} 題`
        : '✓ 今日雙語已完成';
    } else {
      progressBadge.textContent = `今日進度 ${todayDoneCount} / 2`;
    }
  }

  if (streakBadge) {
    streakBadge.textContent = `🔥 連續 ${streak} 天`;
  }

  if (resetBtn) {
    resetBtn.classList.toggle('hidden', dailyQaOffset === 0);
  }

  if (logWinBtn) {
    const showLogBtn = todayDoneCount >= 2;
    logWinBtn.classList.toggle('hidden', !showLogBtn);
    logWinBtn.disabled = hasLoggedToday;
    logWinBtn.textContent = hasLoggedToday
      ? '✓ 今日已記錄至成就牆'
      : '🌟 記錄今日練習到成就牆';
  }

  if (footerNote) {
    if (todayDoneCount >= 2 && hasLoggedToday) {
      footerNote.textContent = '太棒了！今日雙語教師提問已完成並貼上成就牆，明天 00:00 自動換上新題目！';
    } else if (todayDoneCount >= 2) {
      footerNote.textContent = '做得好好！今日中英文雙語練習已完成，按右邊按鈕記錄到成就牆吧！';
    } else {
      footerNote.textContent = '建議親子每日花 5 分鐘模擬問答，完成雙語 2 題即可記錄成就！';
    }
  }

  grid.innerHTML = '';

  pair.forEach(q => {
    const isDone = completedToday.includes(q.id);
    const isExpanded = expandedDailyQaIds.has(q.id);
    const qSpeakKey = `${q.id}:q`;
    const aSpeakKey = `${q.id}:a`;
    const langLabel = q.lang === 'en' ? 'English' : '中文／廣東話';
    const keyPointsHtml = (Array.isArray(q.keyPoints) ? q.keyPoints : [])
      .map(pt => `<li>${escapeHtml(pt)}</li>`)
      .join('');

    const article = document.createElement('article');
    article.className = `daily-qa-item${isDone ? ' is-done' : ''}`;
    article.dataset.dailyQaId = q.id;
    article.innerHTML = `
      <div class="daily-qa-item-top">
        <div class="daily-qa-badges">
          <span class="badge badge-forest">${langLabel}</span>
          <span class="badge badge-amber">${escapeHtml(q.category)}</span>
          <span class="daily-qa-role-chip">👩‍🏫 ${escapeHtml(q.teacherRole)}</span>
        </div>
        <button
          type="button"
          class="btn btn-sm ${isDone ? 'btn-soft' : 'btn-outline'} btn-daily-qa-done"
          aria-pressed="${isDone ? 'true' : 'false'}"
        >${isDone ? '✓ 今日已練習' : '○ 標記今日已練習'}</button>
      </div>

      <div class="daily-qa-question-row">
        <p class="daily-qa-question">${escapeHtml(q.question)}</p>
        <button
          type="button"
          class="btn btn-outline btn-sm btn-daily-speak"
          data-speak-key="${escapeHtml(qSpeakKey)}"
          data-default-label="🔊 老師發問"
          aria-pressed="false"
          aria-label="朗讀教師提問"
          title="以選定語速朗讀教師提問"
        >🔊 老師發問</button>
      </div>

      <div class="daily-qa-intent">
        <span class="daily-qa-intent-label">🎯 考官考核重點：</span>
        <span>${escapeHtml(q.intent)}</span>
      </div>

      <div class="daily-qa-actions">
        <button
          type="button"
          class="btn btn-soft btn-sm btn-daily-qa-toggle"
          aria-expanded="${isExpanded ? 'true' : 'false'}"
        >${isExpanded ? '🙈 收合建議應對回答' : '💡 查看建議應對回答與攻略'}</button>
        <button
          type="button"
          class="btn btn-outline btn-sm btn-daily-qa-practice"
        >🎙️ 帶此題去計時試答</button>
      </div>

      <div class="daily-qa-answer-panel${isExpanded ? '' : ' hidden'}">
        <div class="daily-qa-suggested">
          <div class="daily-qa-suggested-head">
            <span class="daily-qa-suggested-title">⭐ 建議應對回答</span>
            <button
              type="button"
              class="btn btn-soft btn-sm btn-daily-speak"
              data-speak-key="${escapeHtml(aSpeakKey)}"
              data-default-label="🔊 朗讀建議回答"
              aria-pressed="false"
              aria-label="朗讀建議應對回答"
              title="以選定語速朗讀建議回答"
            >🔊 朗讀建議回答</button>
          </div>
          <p class="daily-qa-suggested-text">${escapeHtml(q.suggestedAnswer)}</p>
        </div>

        <div class="daily-qa-framework">
          <div class="daily-qa-subhead">📋 3 步答題思路</div>
          <ul class="daily-qa-points">${keyPointsHtml}</ul>
        </div>

        <p class="daily-qa-avoid">⚠️ 切忌回答：${escapeHtml(q.avoid)}</p>
        <p class="daily-qa-followup">🔁 老師常見追問：${escapeHtml(q.followUp)}</p>
      </div>
    `;

    article.querySelector(`[data-speak-key="${qSpeakKey}"]`)?.addEventListener('click', () => {
      toggleDailyQaSpeech(qSpeakKey, q.question, q.lang);
    });

    article.querySelector(`[data-speak-key="${aSpeakKey}"]`)?.addEventListener('click', () => {
      toggleDailyQaSpeech(aSpeakKey, q.suggestedAnswer, q.lang);
    });

    const toggleBtn = article.querySelector('.btn-daily-qa-toggle');
    const answerPanel = article.querySelector('.daily-qa-answer-panel');
    toggleBtn?.addEventListener('click', () => {
      const nowHidden = answerPanel.classList.toggle('hidden');
      if (nowHidden) {
        expandedDailyQaIds.delete(q.id);
        if (activeDailySpeakKey === aSpeakKey) stopDailyQaSpeech();
      } else {
        expandedDailyQaIds.add(q.id);
      }
      toggleBtn.setAttribute('aria-expanded', nowHidden ? 'false' : 'true');
      toggleBtn.textContent = nowHidden ? '💡 查看建議應對回答與攻略' : '🙈 收合建議應對回答';
    });

    article.querySelector('.btn-daily-qa-done')?.addEventListener('click', () => {
      const curState = getState();
      const curDailyQa = ensureDailyQaState(curState);
      const curToday = getHKDateISO();
      const list = Array.isArray(curDailyQa.completedByDate[curToday])
        ? [...curDailyQa.completedByDate[curToday]]
        : [];
      const existingIdx = list.indexOf(q.id);
      let justCompletedPair = false;

      if (existingIdx >= 0) {
        list.splice(existingIdx, 1);
      } else {
        list.push(q.id);
        justCompletedPair = list.length === 2;
      }

      if (list.length > 0) {
        curDailyQa.completedByDate[curToday] = list;
      } else {
        delete curDailyQa.completedByDate[curToday];
      }
      pruneDailyQaRecords(curDailyQa, curToday);
      saveState();
      renderDailyTeacherQA();

      if (justCompletedPair) {
        showToast('🎉 今日雙語教師提問已完成，可以把成果貼上成就牆啦！');
      } else if (existingIdx < 0) {
        showToast('✓ 已標記今日練習完成！');
      }
    });

    article.querySelector('.btn-daily-qa-practice')?.addEventListener('click', () => {
      stopDailyQaSpeech();
      const tipText = q.avoid ? `${q.intent}｜避雷：${q.avoid}` : q.intent;
      switchTab('practice', {
        timerSeconds: 60,
        focusQuestion: {
          id: q.id,
          lang: q.lang,
          category: q.category,
          question: q.question,
          framework: Array.isArray(q.keyPoints) ? q.keyPoints : [],
          tip: tipText
        }
      });
    });

    grid.appendChild(article);
  });

  syncDailySpeakButtonsUI();
}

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
  // Warm up browser voice list if supported
  if (isSpeechSupported() && typeof window.speechSynthesis.getVoices === 'function') {
    window.speechSynthesis.getVoices();
  }

  // Daily Teacher Q&A controls
  document.querySelectorAll('#daily-qa-rate-group .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextRate = Number(btn.dataset.rate);
      if (!Number.isFinite(nextRate)) return;
      dailyQaSpeechRate = nextRate;
      document.querySelectorAll('#daily-qa-rate-group .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
      showToast(`已切換教師朗讀語速：${btn.textContent.trim()}`);
    });
  });

  document.getElementById('btn-daily-qa-shuffle')?.addEventListener('click', () => {
    stopDailyQaSpeech();
    expandedDailyQaIds.clear();
    dailyQaOffset += 1;
    renderDailyTeacherQA();
    showToast('🔀 已為你換上新一組雙語教師提問！');
  });

  document.getElementById('btn-daily-qa-reset-today')?.addEventListener('click', () => {
    stopDailyQaSpeech();
    expandedDailyQaIds.clear();
    dailyQaOffset = 0;
    renderDailyTeacherQA();
    showToast('📅 已回到今日精選教師提問！');
  });

  document.getElementById('btn-daily-qa-log-win')?.addEventListener('click', () => {
    const state = getState();
    const dailyQa = ensureDailyQaState(state);
    const todayHK = getHKDateISO();
    const doneToday = Array.isArray(dailyQa.completedByDate[todayHK]) ? dailyQa.completedByDate[todayHK] : [];
    if (doneToday.length < 2) {
      showToast('先完成今日雙語 2 題練習再記錄成就吧！');
      return;
    }
    if (dailyQa.loggedAchievementDates.includes(todayHK)) {
      showToast('今日雙語練習已經記錄至成就牆啦！');
      return;
    }

    state.achievements.unshift({
      id: `ach-dailyqa-${Date.now()}`,
      date: todayHK,
      tag: '克服緊張完成練習',
      stars: '⭐⭐⭐',
      note: `完成首頁「每日中學教師提問」中英文雙語練習（${todayHK}）！`
    });
    dailyQa.loggedAchievementDates.push(todayHK);
    pruneDailyQaRecords(dailyQa, todayHK);
    saveState();
    emit('achievements:changed');
    renderDailyTeacherQA();
    showToast('🌟 已把今日雙語練習貼到「成就牆」啦！');
  });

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
  load: loadDailyTeacherQA,
  init: setupDashboard,
  render() {
    renderCountdown();
    renderDailyTeacherQA();
    renderMilestones();
    renderChecklist();
  },
  onDeactivate() {
    stopDailyQaSpeech();
  }
};
