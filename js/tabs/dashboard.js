/* ==========================================================================
   Tab 1 — Dashboard, Countdown, Daily Teacher Q&A, Milestones & Checklist (Agent 01)
   ========================================================================== */

import { getState, saveState } from '../core/store.js';
import { escapeHtml, fetchJsonSafe, getHKDateISO, shiftDateISO } from '../core/utils.js';
import { showToast, switchTab } from '../core/ui.js';
import { emit } from '../core/events.js';

const FALLBACK_DAILY_TEACHER_QA = [
  {
    id: 'dtq-fb-01',
    type: 'general',
    category: '個人成長',
    teacherRole: { zh: '中一班主任', en: 'Form 1 Class Teacher' },
    intent: {
      zh: '觀察學生能否有條理地介紹自己，並展現自信。',
      en: 'To see whether the student can introduce himself or herself clearly and confidently.'
    },
    zh: {
      question: '請用大約一分鐘介紹一下你自己。',
      suggestedAnswer: '老師早晨，我叫陳一心，今年小六。我性格開朗而有耐性，喜歡閱讀科學書和打羽毛球。五年級時我加入合唱團，起初很怕上台，但我每天練習，最後順利完成音樂會演出。這件事令我明白，只要肯踏出第一步並堅持努力，就可以克服困難。我希望升上中學後繼續挑戰自己。',
      keyPoints: ['姓名、性格特質與 1 至 2 項真實興趣', '分享一件有成長轉變的經歷', '用一句話總結學到的價值觀及期望'],
      avoid: '切忌只背誦一長串獎項，卻沒有講出感受和努力過程。',
      followUp: '練習期間你有沒有想過放棄？誰鼓勵你堅持下去？'
    },
    en: {
      question: 'Could you introduce yourself in about one minute?',
      suggestedAnswer: 'Good morning. My name is Chan Yat Sum and I am in Primary Six. I am cheerful and patient, and I love reading science books and playing badminton. In Primary Five, I joined the school choir. At first I was scared of performing on stage, but I practised every day and finally sang in our concert. This taught me that if I take the first step and keep trying, I can overcome difficulties. I hope to keep challenging myself in secondary school.',
      keyPoints: ['Your name, personality and one or two real interests', 'Share one experience that helped you grow', 'Sum up the lesson you learnt and your hopes in one sentence'],
      avoid: 'Do not just list your awards without talking about your feelings and efforts.',
      followUp: 'Did you ever want to give up during practice? Who encouraged you to keep going?'
    }
  },
  {
    id: 'dtq-fb-02',
    type: 'current-affairs',
    category: '時事與科技',
    teacherRole: { zh: '通識科老師', en: 'General Studies Teacher' },
    intent: {
      zh: '了解學生對科技時事的認識，以及能否提出平衡的看法。',
      en: 'To find out how much the student knows about technology news and whether he or she can give a balanced view.'
    },
    zh: {
      question: '現在很多同學會用人工智能（AI）幫忙做功課，你怎樣看？',
      suggestedAnswer: '我認為 AI 是一個很有用的學習工具，但不可以代替自己思考。例如我做專題研習時，會用 AI 幫我找資料方向，然後再查書本和可靠網站核對內容。如果直接抄 AI 的答案，我們便學不到知識，資料也可能出錯。所以我會把 AI 當作「小助手」，自己負責思考和完成功課。',
      keyPoints: ['先表明立場：AI 有用但要善用', '舉一個自己使用 AI 的具體例子', '指出風險並說明自己會怎樣負責任地使用'],
      avoid: '切忌只說「AI 很好，可以幫我做晒功課」或一味全盤否定。',
      followUp: '如果你發現同學用 AI 直接抄答案交功課，你會怎樣做？'
    },
    en: {
      question: 'Nowadays many students use artificial intelligence (AI) to help with their homework. What do you think about this?',
      suggestedAnswer: 'I think AI is a very useful learning tool, but it cannot replace our own thinking. For example, when I do a project, I use AI to find ideas for my research, and then I check the information in books and reliable websites. If we just copy answers from AI, we will not learn anything, and the information may also be wrong. So I treat AI as a "little helper", and I do the thinking and finish my homework myself.',
      keyPoints: ['State your view first: AI is useful but must be used wisely', 'Give a real example of how you use AI', 'Point out the risks and explain how you use it responsibly'],
      avoid: 'Do not just say "AI is great because it can do all my homework", and do not reject it completely.',
      followUp: 'What would you do if you found a classmate copying answers from AI for homework?'
    }
  },
  {
    id: 'dtq-fb-03',
    type: 'general',
    category: '選校動機',
    teacherRole: { zh: '副校長', en: 'Vice Principal' },
    intent: {
      zh: '確認學生對學校有真實了解，而不是只由家長決定。',
      en: 'To check that the student really knows about the school and did not apply only because of the parents.'
    },
    zh: {
      question: '香港有很多好學校，為什麼你想報讀我們學校？',
      suggestedAnswer: '我和爸爸媽媽參觀過貴校的開放日，我很欣賞學校重視全人發展，也有很濃厚的英語學習氣氛。我特別喜歡貴校的科學學會和英文話劇組，因為我喜歡動手做實驗，也想提升英語表達能力。我相信在貴校讀書，可以讓我學得更多，成長得更好。',
      keyPoints: ['講出 1 至 2 個學校的真實特色', '把學校特色連結到自己的興趣和目標', '加入參觀開放日或瀏覽網頁的真實感受'],
      avoid: '切忌只答「因為近屋企」、「因為出名」或「因為爸媽叫我報」。',
      followUp: '如果你成功入讀，中一最想參加哪一個學會？為什麼？'
    },
    en: {
      question: 'There are many good schools in Hong Kong. Why do you want to study at our school?',
      suggestedAnswer: 'My parents and I visited your Open Day, and I really admire how your school values whole-person development and has a strong English learning environment. I especially like your Science Club and English Drama Club, because I enjoy doing experiments and I want to improve my English speaking skills. I believe studying at your school will help me learn more and grow better.',
      keyPoints: ['Mention one or two real features of the school', 'Link these features to your own interests and goals', 'Add your real feelings from the Open Day or the school website'],
      avoid: 'Do not just say "because it is near my home", "because it is famous" or "because my parents told me to".',
      followUp: 'If you are admitted, which club would you like to join in Form 1, and why?'
    }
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

const DAILY_QA_LANGS = ['zh', 'en'];

function pickText(value, lang) {
  if (value && typeof value === 'object') {
    return String(value[lang] || value.zh || value.en || '').trim();
  }
  return String(value || '').trim();
}

function normalizeLangBlock(block) {
  if (!block || typeof block !== 'object') return null;
  const question = String(block.question || '').trim();
  const suggestedAnswer = String(block.suggestedAnswer || '').trim();
  if (!question || !suggestedAnswer) return null;
  return {
    question,
    suggestedAnswer,
    keyPoints: Array.isArray(block.keyPoints) ? block.keyPoints.map(pt => String(pt || '').trim()).filter(Boolean) : [],
    avoid: String(block.avoid || '').trim(),
    followUp: String(block.followUp || '').trim()
  };
}

function normalizeBilingualItem(raw) {
  if (!raw || typeof raw !== 'object' || !raw.id) return null;
  const zh = normalizeLangBlock(raw.zh);
  const en = normalizeLangBlock(raw.en);
  if (!zh || !en) return null;
  return {
    id: String(raw.id),
    type: raw.type === 'current-affairs' ? 'current-affairs' : 'general',
    category: String(raw.category || '').trim() || (raw.type === 'current-affairs' ? '時事與社會' : '入學高頻題'),
    teacherRole: { zh: pickText(raw.teacherRole, 'zh') || '面試老師', en: pickText(raw.teacherRole, 'en') || 'Interviewer' },
    intent: { zh: pickText(raw.intent, 'zh'), en: pickText(raw.intent, 'en') },
    zh,
    en
  };
}

function getActiveDailyItem(todayHK) {
  if (!dailyQaItems.length) return null;
  const dayIndex = getDayIndexFromISO(todayHK);
  const len = dailyQaItems.length;
  const idx = (((dayIndex + dailyQaOffset) % len) + len) % len;
  return dailyQaItems[idx];
}

export async function loadDailyTeacherQA() {
  try {
    const data = await fetchJsonSafe('./data/daily-teacher-qa.json');
    if (data && Array.isArray(data.questions) && data.questions.length > 0) {
      const valid = data.questions.map(normalizeBilingualItem).filter(Boolean);
      if (valid.length > 0) {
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

function buildSpeakButton(key, label, ariaLabel, variant = 'btn-outline') {
  return `
    <button
      type="button"
      class="btn ${variant} btn-sm btn-daily-speak"
      data-speak-key="${escapeHtml(key)}"
      data-default-label="${escapeHtml(label)}"
      aria-pressed="false"
      aria-label="${escapeHtml(ariaLabel)}"
      title="${escapeHtml(ariaLabel)}"
    >${escapeHtml(label)}</button>`;
}

function buildQuestionColumn(q, lang) {
  const block = q[lang];
  const isEn = lang === 'en';
  return `
    <div class="daily-qa-lang-col daily-qa-lang-col--${lang}" lang="${isEn ? 'en-GB' : 'zh-HK'}">
      <div class="daily-qa-lang-label">${isEn ? '🇬🇧 English' : '🇭🇰 中文／廣東話'}</div>
      <div class="daily-qa-question-row">
        <p class="daily-qa-question">${escapeHtml(block.question)}</p>
        ${buildSpeakButton(`${q.id}:${lang}:q`, isEn ? '🔊 Listen' : '🔊 朗讀', isEn ? 'Read the question aloud in English' : '以廣東話朗讀中文提問')}
      </div>
      ${q.intent[lang] ? `
      <div class="daily-qa-intent">
        <span class="daily-qa-intent-label">${isEn ? '🎯 What the teacher looks for: ' : '🎯 考官考核重點：'}</span>
        <span>${escapeHtml(q.intent[lang])}</span>
      </div>` : ''}
    </div>`;
}

function buildAnswerColumn(q, lang) {
  const block = q[lang];
  const isEn = lang === 'en';
  const keyPointsHtml = block.keyPoints.map(pt => `<li>${escapeHtml(pt)}</li>`).join('');
  return `
    <div class="daily-qa-lang-col daily-qa-lang-col--${lang}" lang="${isEn ? 'en-GB' : 'zh-HK'}">
      <div class="daily-qa-suggested">
        <div class="daily-qa-suggested-head">
          <span class="daily-qa-suggested-title">${isEn ? '⭐ Suggested answer' : '⭐ 建議應對回答'}</span>
          ${buildSpeakButton(`${q.id}:${lang}:a`, isEn ? '🔊 Listen' : '🔊 朗讀', isEn ? 'Read the suggested answer aloud in English' : '以廣東話朗讀中文建議回答', 'btn-soft')}
        </div>
        <p class="daily-qa-suggested-text">${escapeHtml(block.suggestedAnswer)}</p>
      </div>
      ${keyPointsHtml ? `
      <div class="daily-qa-framework">
        <div class="daily-qa-subhead">${isEn ? '📋 3-step answer plan' : '📋 3 步答題思路'}</div>
        <ul class="daily-qa-points">${keyPointsHtml}</ul>
      </div>` : ''}
      ${block.avoid ? `<p class="daily-qa-avoid">${isEn ? '⚠️ Avoid: ' : '⚠️ 切忌回答：'}${escapeHtml(block.avoid)}</p>` : ''}
      ${block.followUp ? `<p class="daily-qa-followup">${isEn ? '🔁 Possible follow-up: ' : '🔁 老師常見追問：'}${escapeHtml(block.followUp)}</p>` : ''}
    </div>`;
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
  const q = getActiveDailyItem(todayHK);
  const hasLoggedToday = dailyQa.loggedAchievementDates.includes(todayHK);

  const dateBadge = document.getElementById('daily-qa-date-badge');
  const progressBadge = document.getElementById('daily-qa-progress-badge');
  const streakBadge = document.getElementById('daily-qa-streak-badge');
  const resetBtn = document.getElementById('btn-daily-qa-reset-today');
  const logWinBtn = document.getElementById('btn-daily-qa-log-win');
  const footerNote = document.getElementById('daily-qa-footer-note');

  if (dateBadge) {
    dateBadge.textContent = dailyQaOffset === 0
      ? `📅 ${todayHK} 每日一提`
      : `🔀 額外練習題 #${dailyQaOffset}`;
  }

  if (progressBadge) {
    progressBadge.textContent = todayDoneCount >= 1
      ? (todayDoneCount > 1 ? `✓ 今日已完成 ${todayDoneCount} 題` : '✓ 今日一提已完成')
      : '今日進度 0 / 1';
  }

  if (streakBadge) {
    streakBadge.textContent = `🔥 連續 ${streak} 天`;
  }

  if (resetBtn) {
    resetBtn.classList.toggle('hidden', dailyQaOffset === 0);
  }

  if (logWinBtn) {
    logWinBtn.classList.toggle('hidden', todayDoneCount < 1);
    logWinBtn.disabled = hasLoggedToday;
    logWinBtn.textContent = hasLoggedToday
      ? '✓ 今日已記錄至成就牆'
      : '🌟 記錄今日練習到成就牆';
  }

  if (footerNote) {
    if (todayDoneCount >= 1 && hasLoggedToday) {
      footerNote.textContent = '太棒了！今日一提已完成並貼上成就牆，明天香港時間 00:00 自動換上新題目！';
    } else if (todayDoneCount >= 1) {
      footerNote.textContent = '做得好！今日中英雙語一提已完成，按右邊按鈕記錄到成就牆吧！';
    } else {
      footerNote.textContent = '建議親子每日花 5 分鐘：先聽題自己試答，再用中英文各講一次建議回答，完成即可記錄成就！';
    }
  }

  grid.innerHTML = '';
  if (!q) {
    syncDailySpeakButtonsUI();
    return;
  }

  const isDone = completedToday.includes(q.id);
  const isExpanded = expandedDailyQaIds.has(q.id);
  const isNews = q.type === 'current-affairs';

  const article = document.createElement('article');
  article.className = `daily-qa-item daily-qa-item--bilingual${isDone ? ' is-done' : ''}`;
  article.dataset.dailyQaId = q.id;
  article.dataset.dailyQaType = q.type;
  article.innerHTML = `
    <div class="daily-qa-item-top">
      <div class="daily-qa-badges">
        <span class="daily-qa-type-badge ${isNews ? 'daily-qa-type-badge--news' : 'daily-qa-type-badge--general'}">${isNews ? '📰 時事題 Current Affairs' : '🎯 入學高頻題 Classic Question'}</span>
        <span class="badge badge-amber">${escapeHtml(q.category)}</span>
        <span class="daily-qa-role-chip">👩‍🏫 ${escapeHtml(q.teacherRole.zh)} · ${escapeHtml(q.teacherRole.en)}</span>
      </div>
      <button
        type="button"
        class="btn btn-sm ${isDone ? 'btn-soft' : 'btn-outline'} btn-daily-qa-done"
        aria-pressed="${isDone ? 'true' : 'false'}"
      >${isDone ? '✓ 今日已練習' : '○ 標記今日已練習'}</button>
    </div>

    <div class="daily-qa-bilingual daily-qa-bilingual--questions">
      ${DAILY_QA_LANGS.map(lang => buildQuestionColumn(q, lang)).join('')}
    </div>

    <div class="daily-qa-actions">
      <button
        type="button"
        class="btn btn-soft btn-sm btn-daily-qa-toggle"
        aria-expanded="${isExpanded ? 'true' : 'false'}"
      >${isExpanded ? '🙈 收合中英建議回答' : '💡 查看中英對照建議回答與攻略'}</button>
      <button type="button" class="btn btn-outline btn-sm btn-daily-qa-practice" data-practice-lang="zh">🎙️ 用中文計時試答</button>
      <button type="button" class="btn btn-outline btn-sm btn-daily-qa-practice" data-practice-lang="en">🎙️ Practise in English</button>
    </div>

    <div class="daily-qa-answer-panel daily-qa-bilingual daily-qa-bilingual--answers${isExpanded ? '' : ' hidden'}">
      ${DAILY_QA_LANGS.map(lang => buildAnswerColumn(q, lang)).join('')}
    </div>
  `;

  article.querySelectorAll('.btn-daily-speak').forEach(btn => {
    btn.addEventListener('click', () => {
      const [, lang, part] = String(btn.dataset.speakKey).split(':');
      const block = q[lang === 'en' ? 'en' : 'zh'];
      toggleDailyQaSpeech(btn.dataset.speakKey, part === 'a' ? block.suggestedAnswer : block.question, lang);
    });
  });

  const toggleBtn = article.querySelector('.btn-daily-qa-toggle');
  const answerPanel = article.querySelector('.daily-qa-answer-panel');
  toggleBtn?.addEventListener('click', () => {
    const nowHidden = answerPanel.classList.toggle('hidden');
    if (nowHidden) {
      expandedDailyQaIds.delete(q.id);
      if (activeDailySpeakKey && activeDailySpeakKey.endsWith(':a')) stopDailyQaSpeech();
    } else {
      expandedDailyQaIds.add(q.id);
    }
    toggleBtn.setAttribute('aria-expanded', nowHidden ? 'false' : 'true');
    toggleBtn.textContent = nowHidden ? '💡 查看中英對照建議回答與攻略' : '🙈 收合中英建議回答';
  });

  article.querySelector('.btn-daily-qa-done')?.addEventListener('click', () => {
    const curState = getState();
    const curDailyQa = ensureDailyQaState(curState);
    const curToday = getHKDateISO();
    const list = Array.isArray(curDailyQa.completedByDate[curToday])
      ? [...curDailyQa.completedByDate[curToday]]
      : [];
    const existingIdx = list.indexOf(q.id);
    let justCompletedFirst = false;

    if (existingIdx >= 0) {
      list.splice(existingIdx, 1);
    } else {
      list.push(q.id);
      justCompletedFirst = list.length === 1;
    }

    if (list.length > 0) {
      curDailyQa.completedByDate[curToday] = list;
    } else {
      delete curDailyQa.completedByDate[curToday];
    }
    pruneDailyQaRecords(curDailyQa, curToday);
    saveState();
    renderDailyTeacherQA();

    if (justCompletedFirst) {
      showToast('🎉 今日一提已完成，可以把成果貼上成就牆啦！');
    } else if (existingIdx < 0) {
      showToast('✓ 已標記這題練習完成！');
    }
  });

  article.querySelectorAll('.btn-daily-qa-practice').forEach(btn => {
    btn.addEventListener('click', () => {
      stopDailyQaSpeech();
      const lang = btn.dataset.practiceLang === 'en' ? 'en' : 'zh';
      const block = q[lang];
      const intent = q.intent[lang];
      const tipText = block.avoid
        ? `${intent}${lang === 'en' ? ' | Avoid: ' : '｜避雷：'}${block.avoid}`
        : intent;
      switchTab('practice', {
        timerSeconds: 60,
        focusQuestion: {
          id: `${q.id}-${lang}`,
          lang,
          category: q.category,
          question: block.question,
          framework: block.keyPoints,
          tip: tipText
        }
      });
    });
  });

  grid.appendChild(article);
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
    showToast('🔀 已為你換上另一題中英對照練習題！');
  });

  document.getElementById('btn-daily-qa-reset-today')?.addEventListener('click', () => {
    stopDailyQaSpeech();
    expandedDailyQaIds.clear();
    dailyQaOffset = 0;
    renderDailyTeacherQA();
    showToast('📅 已回到今日一提！');
  });

  document.getElementById('btn-daily-qa-log-win')?.addEventListener('click', () => {
    const state = getState();
    const dailyQa = ensureDailyQaState(state);
    const todayHK = getHKDateISO();
    const doneToday = Array.isArray(dailyQa.completedByDate[todayHK]) ? dailyQa.completedByDate[todayHK] : [];
    if (doneToday.length < 1) {
      showToast('先完成今日一提練習再記錄成就吧！');
      return;
    }
    if (dailyQa.loggedAchievementDates.includes(todayHK)) {
      showToast('今日一提練習已經記錄至成就牆啦！');
      return;
    }

    state.achievements.unshift({
      id: `ach-dailyqa-${Date.now()}`,
      date: todayHK,
      tag: '克服緊張完成練習',
      stars: '⭐⭐⭐',
      note: `完成首頁「每日一提」中英對照面試練習（${todayHK}）！`
    });
    dailyQa.loggedAchievementDates.push(todayHK);
    pruneDailyQaRecords(dailyQa, todayHK);
    saveState();
    emit('achievements:changed');
    renderDailyTeacherQA();
    showToast('🌟 已把今日一提練習貼到「成就牆」啦！');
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
