/* ==========================================================================
   Tab 1 — Dashboard, Countdown, Daily Teacher Q&A, Milestones & Checklist (Agent 01)
   ========================================================================== */

import { getState, saveState } from '../core/store.js';
import { escapeHtml, fetchJsonSafe, getHKDateISO, shiftDateISO } from '../core/utils.js';
import { showToast, switchTab } from '../core/ui.js';
import { emit, on } from '../core/events.js';
import { tr, tText, tEnum, isEnglish } from '../core/i18n.js';
import {
  MASCOTS,
  THEMES,
  MOODS,
  ensureJourneyState,
  getMascotById,
  getMoodById,
  getRankInfo,
  getDailyMissions,
  computeStreakMetrics,
  applyTheme,
  checkInMood,
  recordDailyActivity,
  savePassportProfile,
  openPassportModal
} from '../core/passport.js';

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
    const defaultLabel = btn.dataset.defaultLabel || tr('🔊 朗讀', '🔊 Listen');
    btn.classList.toggle('is-speaking', isSpeaking);
    btn.setAttribute('aria-pressed', isSpeaking ? 'true' : 'false');
    btn.textContent = isSpeaking ? tr('⏹ 停止', '⏹ Stop') : defaultLabel;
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
    showToast(tr('此瀏覽器暫不支援語音朗讀功能', 'Speech synthesis is not supported in this browser.'));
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
  const txt = s => (isEn ? s : tText(s));
  return `
    <div class="daily-qa-lang-col daily-qa-lang-col--${lang}" lang="${isEn ? 'en-GB' : 'zh-HK'}">
      <div class="daily-qa-lang-label">${isEn ? '🇬🇧 English' : escapeHtml(tr('🇭🇰 中文／廣東話', '🇭🇰 Chinese / Cantonese'))}</div>
      <div class="daily-qa-question-row">
        <p class="daily-qa-question">${escapeHtml(txt(block.question))}</p>
        ${buildSpeakButton(`${q.id}:${lang}:q`, isEn ? '🔊 Listen' : tr('🔊 朗讀', '🔊 Listen'), isEn ? 'Read the question aloud in English' : tr('以廣東話朗讀中文提問', 'Read Chinese question in Cantonese'))}
      </div>
      ${q.intent[lang] ? `
      <div class="daily-qa-intent">
        <span class="daily-qa-intent-label">${isEn ? '🎯 What the teacher looks for: ' : escapeHtml(tr('🎯 考官考核重點：', '🎯 Focus: '))}</span>
        <span>${escapeHtml(txt(q.intent[lang]))}</span>
      </div>` : ''}
    </div>`;
}

function buildAnswerColumn(q, lang) {
  const block = q[lang];
  const isEn = lang === 'en';
  const txt = s => (isEn ? s : tText(s));
  const keyPointsHtml = block.keyPoints.map(pt => `<li>${escapeHtml(txt(pt))}</li>`).join('');
  return `
    <div class="daily-qa-lang-col daily-qa-lang-col--${lang}" lang="${isEn ? 'en-GB' : 'zh-HK'}">
      <div class="daily-qa-suggested">
        <div class="daily-qa-suggested-head">
          <span class="daily-qa-suggested-title">${isEn ? '⭐ Suggested answer' : escapeHtml(tr('⭐ 建議應對回答', '⭐ Suggested Answer'))}</span>
          ${buildSpeakButton(`${q.id}:${lang}:a`, isEn ? '🔊 Listen' : tr('🔊 朗讀', '🔊 Listen'), isEn ? 'Read the suggested answer aloud in English' : tr('以廣東話朗讀中文建議回答', 'Read Chinese answer in Cantonese'), 'btn-soft')}
        </div>
        <p class="daily-qa-suggested-text">${escapeHtml(txt(block.suggestedAnswer))}</p>
      </div>
      ${keyPointsHtml ? `
      <div class="daily-qa-framework">
        <div class="daily-qa-subhead">${isEn ? '📋 3-step answer plan' : escapeHtml(tr('📋 3 步答題思路', '📋 3-Step Plan'))}</div>
        <ul class="daily-qa-points">${keyPointsHtml}</ul>
      </div>` : ''}
      ${block.avoid ? `<p class="daily-qa-avoid">${isEn ? '⚠️ Avoid: ' : escapeHtml(tr('⚠️ 切忌回答：', '⚠️ Avoid: '))}${escapeHtml(txt(block.avoid))}</p>` : ''}
      ${block.followUp ? `<p class="daily-qa-followup">${isEn ? '🔁 Possible follow-up: ' : escapeHtml(tr('🔁 老師常見追問：', '🔁 Follow-up: '))}${escapeHtml(txt(block.followUp))}</p>` : ''}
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
  const enMode = isEnglish();
  const orderedLangs = enMode ? ['en', 'zh'] : DAILY_QA_LANGS;

  const dateBadge = document.getElementById('daily-qa-date-badge');
  const progressBadge = document.getElementById('daily-qa-progress-badge');
  const streakBadge = document.getElementById('daily-qa-streak-badge');
  const resetBtn = document.getElementById('btn-daily-qa-reset-today');
  const logWinBtn = document.getElementById('btn-daily-qa-log-win');
  const footerNote = document.getElementById('daily-qa-footer-note');

  if (dateBadge) {
    dateBadge.textContent = dailyQaOffset === 0
      ? tr(`📅 ${todayHK} 每日一提`, `📅 ${todayHK} Daily Q&A`)
      : tr(`🔀 額外練習題 #${dailyQaOffset}`, `🔀 Bonus Prompt #${dailyQaOffset}`);
  }

  if (progressBadge) {
    progressBadge.textContent = todayDoneCount >= 1
      ? (todayDoneCount > 1
          ? tr(`✓ 今日已完成 ${todayDoneCount} 題`, `✓ Completed ${todayDoneCount} Today`)
          : tr('✓ 今日一提已完成', '✓ Daily Q&A Done'))
      : tr('今日進度 0 / 1', "Today's Progress 0 / 1");
  }

  if (streakBadge) {
    streakBadge.textContent = tr(`🔥 連續 ${streak} 天`, `🔥 ${streak}-day Streak`);
  }

  if (resetBtn) {
    resetBtn.classList.toggle('hidden', dailyQaOffset === 0);
  }

  if (logWinBtn) {
    logWinBtn.classList.toggle('hidden', todayDoneCount < 1);
    logWinBtn.disabled = hasLoggedToday;
    logWinBtn.textContent = hasLoggedToday
      ? tr('✓ 今日已記錄至成就牆', '✓ Logged to Win Wall')
      : tr('🌟 記錄今日練習到成就牆', '🌟 Log Today to Win Wall');
  }

  if (footerNote) {
    if (todayDoneCount >= 1 && hasLoggedToday) {
      footerNote.textContent = tr(
        '太棒了！今日一提已完成並貼上成就牆，明天香港時間 00:00 自動換上新題目！',
        'Awesome! Today’s prompt is logged to your Win Wall. A new one refreshes at 00:00 HKT!'
      );
    } else if (todayDoneCount >= 1) {
      footerNote.textContent = tr(
        '做得好！今日中英雙語一提已完成，按右邊按鈕記錄到成就牆吧！',
        'Well done! Tap the button on the right to log today’s bilingual practice!'
      );
    } else {
      footerNote.textContent = tr(
        '建議每日花 5 分鐘：先聽題自己試答，再用中英文各講一次建議回答，完成即可記錄成就！',
        'Tip: Spend 5 minutes daily — listen, try answering yourself, read both languages aloud, then log your win!'
      );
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
  const roleLabel = enMode ? q.teacherRole.en : `${tText(q.teacherRole.zh)} · ${q.teacherRole.en}`;
  const typeLabel = isNews
    ? tr('📰 時事題 Current Affairs', '📰 Current Affairs')
    : tr('🎯 入學高頻題 Classic Question', '🎯 Classic Question');

  const article = document.createElement('article');
  article.className = `daily-qa-item daily-qa-item--bilingual${isDone ? ' is-done' : ''}`;
  article.dataset.dailyQaId = q.id;
  article.dataset.dailyQaType = q.type;
  article.innerHTML = `
    <div class="daily-qa-item-top">
      <div class="daily-qa-badges">
        <span class="daily-qa-type-badge ${isNews ? 'daily-qa-type-badge--news' : 'daily-qa-type-badge--general'}">${escapeHtml(typeLabel)}</span>
        <span class="badge badge-amber">${escapeHtml(tEnum('questionCategory', q.category))}</span>
        <span class="daily-qa-role-chip">👩‍🏫 ${escapeHtml(roleLabel)}</span>
      </div>
      <button
        type="button"
        class="btn btn-sm ${isDone ? 'btn-soft' : 'btn-outline'} btn-daily-qa-done"
        aria-pressed="${isDone ? 'true' : 'false'}"
      >${escapeHtml(isDone ? tr('✓ 今日已練習', '✓ Practised Today') : tr('○ 標記今日已練習', '○ Mark Practised'))}</button>
    </div>

    <div class="daily-qa-bilingual daily-qa-bilingual--questions">
      ${orderedLangs.map(lang => buildQuestionColumn(q, lang)).join('')}
    </div>

    <div class="daily-qa-actions">
      <button
        type="button"
        class="btn btn-soft btn-sm btn-daily-qa-toggle"
        aria-expanded="${isExpanded ? 'true' : 'false'}"
      >${escapeHtml(isExpanded ? tr('🙈 收合中英建議回答', '🙈 Hide Bilingual Answers') : tr('💡 查看中英對照建議回答與攻略', '💡 Show Bilingual Answers & Tips'))}</button>
      <button type="button" class="btn btn-outline btn-sm btn-daily-qa-practice" data-practice-lang="zh">${escapeHtml(tr('🎙️ 用中文計時試答', '🎙️ Practise in Chinese'))}</button>
      <button type="button" class="btn btn-outline btn-sm btn-daily-qa-practice" data-practice-lang="en">🎙️ Practise in English</button>
    </div>

    <div class="daily-qa-answer-panel daily-qa-bilingual daily-qa-bilingual--answers${isExpanded ? '' : ' hidden'}">
      ${orderedLangs.map(lang => buildAnswerColumn(q, lang)).join('')}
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
    toggleBtn.textContent = nowHidden
      ? tr('💡 查看中英對照建議回答與攻略', '💡 Show Bilingual Answers & Tips')
      : tr('🙈 收合中英建議回答', '🙈 Hide Bilingual Answers');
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
    if (existingIdx < 0) {
      recordDailyActivity('daily-qa');
    }

    if (justCompletedFirst) {
      showToast(tr('🎉 今日一提已完成，可以把成果貼上成就牆啦！', '🎉 Daily Q&A done! Log it to your Win Wall!'));
    } else if (existingIdx < 0) {
      showToast(tr('✓ 已標記這題練習完成！', '✓ Marked as practised!'));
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

function getCountdownDiffDays(targetDateStr) {
  if (!targetDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(targetDateStr)) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = targetDateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

const DEFAULT_TEACHER_NOTE = {
  author: '班主任／輔導老師',
  message: '記住保持真誠微笑、放慢語速，把你最真實的成長故事自然分享出來就已經很棒！',
  updatedAt: ''
};

const SPRINT_TASKS = [
  {
    id: 'sp-7',
    day: 7,
    tag: 'T-7',
    zh: '定稿中英文 1 分鐘自我介紹，用手機計時順讀 2 次，語速保持自然穩定。',
    en: 'Finalise your 1-min Chinese & English self-intros and practise reading aloud twice with a timer.'
  },
  {
    id: 'sp-6',
    day: 6,
    tag: 'T-6',
    zh: '打開「目標中學」重溫志願學校的辦學特色、宗教背景與「為何報讀」個人理由。',
    en: 'Review your starred schools’ features, ethos, and personal “why this school” notes.'
  },
  {
    id: 'sp-5',
    day: 5,
    tag: 'T-5',
    zh: '在「時事好書」溫習 2 則近期時事話題與 1 本最喜歡的好書推介重點。',
    en: 'Revisit 2 recent news topics and 1 favourite book card in the Prep Hub.'
  },
  {
    id: 'sp-4',
    day: 4,
    tag: 'T-4',
    zh: '前往「實戰練習中心」完成 1 次 8 分鐘全流程模擬面試並填寫 5 維自評量表。',
    en: 'Complete one 8-minute full mock interview and score yourself with the 5-dimension rubric.'
  },
  {
    id: 'sp-3',
    day: 3,
    tag: 'T-3',
    zh: '在「技巧題庫」加強 3 題不熟的題目，並練習 1 篇朗讀文章＋1 題看圖說話。',
    en: 'Polish 3 tricky Q-bank questions plus 1 reading-aloud passage and 1 picture prompt.'
  },
  {
    id: 'sp-2',
    day: 2,
    tag: 'T-2',
    zh: '核對並整理個人檔案（Portfolio）與列印「個人面試備忘紙」，檢查所需文件影印本。',
    en: 'Check your Portfolio pages, print your Interview Cheat Sheet, and gather document copies.'
  },
  {
    id: 'sp-1',
    day: 1,
    tag: 'T-1',
    zh: '對照「出發前清單」執齊書包、熨好校服、確認前往路線，今晚早睡養足精神！',
    en: 'Pack using the checklist, prepare your uniform, confirm the travel route, and sleep early!'
  },
  {
    id: 'sp-0',
    day: 0,
    tag: 'T-0',
    zh: '做 3 回合 4-7-8 深呼吸，整理儀容微笑出門，把最真實自信的自己帶去面試！',
    en: 'Take 3 rounds of 4-7-8 breathing, smile warmly, and bring your genuine, confident self!'
  }
];

function ensureTeacherNoteState(state) {
  if (!state.dashboard.teacherNote || typeof state.dashboard.teacherNote !== 'object') {
    state.dashboard.teacherNote = { ...DEFAULT_TEACHER_NOTE };
  }
  return state.dashboard.teacherNote;
}

function ensureSprintState(state) {
  if (!Array.isArray(state.dashboard.sprintCheckedIds)) {
    state.dashboard.sprintCheckedIds = [];
  }
  return state.dashboard.sprintCheckedIds;
}

export function renderTeacherNote() {
  const authorEl = document.getElementById('teacher-note-author');
  const updatedEl = document.getElementById('teacher-note-updated');
  const messageEl = document.getElementById('teacher-note-message');
  if (!authorEl || !messageEl) return;

  const note = ensureTeacherNoteState(getState());
  const rawAuthor = note.author || DEFAULT_TEACHER_NOTE.author;
  const rawMessage = note.message || DEFAULT_TEACHER_NOTE.message;
  authorEl.textContent = tText(rawAuthor);
  messageEl.textContent = tText(rawMessage);
  if (updatedEl) {
    updatedEl.textContent = note.updatedAt
      ? tr(`更新於 ${note.updatedAt}`, `Updated ${note.updatedAt}`)
      : '';
    updatedEl.classList.toggle('hidden', !note.updatedAt);
  }
}

function computeReadinessDimensions(state) {
  const checkedModules = Array.isArray(state.selfIntro?.checkedModules) ? state.selfIntro.checkedModules.length : 0;
  const portfolioList = Array.isArray(state.selfIntro?.portfolio) ? state.selfIntro.portfolio : [];
  const portfolioDone = portfolioList.filter(p => p && p.checked).length;
  const profileDone = Math.min(checkedModules, 4) + Math.min(portfolioDone, 5);
  const profileRatio = profileDone / 9;

  const qCount = Array.isArray(state.practicedQuestionIds) ? state.practicedQuestionIds.length : 0;
  const qRatio = Math.min(qCount, 20) / 20;

  const readingCount = Array.isArray(state.practicedReadingIds) ? state.practicedReadingIds.length : 0;
  const readingRatio = Math.min(readingCount, 14) / 14;

  const schools = Array.isArray(state.schools) ? state.schools : [];
  const starredCount = schools.filter(s => s && s.priority).length;
  const notedCount = schools.filter(s => s && (String(s.whyThisSchool || '').trim() || String(s.interviewNotes || '').trim())).length;
  const schoolRatio = (Math.min(starredCount, 2) / 2) * 0.5 + (Math.min(notedCount, 3) / 3) * 0.5;

  const readNewsCount = Array.isArray(state.prep?.readNewsIds) ? state.prep.readNewsIds.length : 0;
  const booksCount = Array.isArray(state.prep?.books) ? state.prep.books.length : 0;
  const prepRatio = (Math.min(readNewsCount, 6) / 6) * 0.5 + (Math.min(booksCount, 2) / 2) * 0.5;

  const rubricCount = Array.isArray(state.practiceRubrics) ? state.practiceRubrics.length : 0;
  const achCount = Array.isArray(state.achievements) ? state.achievements.length : 0;
  const practiceRatio = (Math.min(rubricCount, 2) / 2) * 0.5 + (Math.min(achCount, 3) / 3) * 0.5;

  return [
    {
      id: 'profile',
      icon: '🗣️',
      title: tr('自我介紹與檔案', 'Self-Intro & Portfolio'),
      pct: Math.round(profileRatio * 100),
      detail: tr(`${profileDone} / 9 項完成（4 模組＋5 頁檔案）`, `${profileDone} / 9 done (4 modules + 5 pages)`),
      advice: tr('勾選自介結構模組與個人檔案規劃清單，再列印一頁面試備忘紙！', 'Complete your 4-module intro guide and portfolio checklist, then print your Cheat Sheet!'),
      action: () => switchTab('profile')
    },
    {
      id: 'qbank',
      icon: '📚',
      title: tr('分類面試題庫', 'Interview Q-Bank'),
      pct: Math.round(qRatio * 100),
      detail: tr(`${Math.min(qCount, 20)} / 20 題目標`, `${Math.min(qCount, 20)} / 20 target`),
      advice: tr('每天練習 2 至 3 題高頻題目並勾選「已練習」，累積答題信心！', 'Practise 2–3 key questions a day and mark them done to build fluency!'),
      action: () => switchTab('skills', { subtab: 'qbank' })
    },
    {
      id: 'reading',
      icon: '📖',
      title: tr('朗讀與看圖說話', 'Reading & Picture'),
      pct: Math.round(readingRatio * 100),
      detail: tr(`${Math.min(readingCount, 14)} / 14 篇目標`, `${Math.min(readingCount, 14)} / 14 target`),
      advice: tr('朗讀中英文短文留意停頓標記，再練 1 題看圖說話訓練即時組織力！', 'Practise pause marks on reading passages and 1 picture-description prompt!'),
      action: () => switchTab('skills', { subtab: 'reading-picture' })
    },
    {
      id: 'schools',
      icon: '🏫',
      title: tr('目標中學志願', 'Target Schools'),
      pct: Math.round(schoolRatio * 100),
      detail: tr(`已標記 ${starredCount} 志願・${notedCount} 校筆記`, `${starredCount} starred · ${notedCount} notes`),
      advice: tr('先標記自行第 1／2 志願，並寫下「為何想報讀」的個人理由！', 'Star your DP #1/#2 choices and jot down genuine “why this school” notes!'),
      action: () => switchTab('schools')
    },
    {
      id: 'prep',
      icon: '📰',
      title: tr('時事與好書卡', 'News & Books'),
      pct: Math.round(prepRatio * 100),
      detail: tr(`已讀 ${readNewsCount} 則・${booksCount} 本好書`, `${readNewsCount} news · ${booksCount} books`),
      advice: tr('閱讀最新時事並標記已讀，整理 2 本好書推介卡備用！', 'Read and check off daily news and polish at least 2 book cards!'),
      action: () => switchTab('prep')
    },
    {
      id: 'practice',
      icon: '🎙️',
      title: tr('模擬評分與成就', 'Mock & Wins'),
      pct: Math.round(practiceRatio * 100),
      detail: tr(`${rubricCount} 次自評・${achCount} 項成就`, `${rubricCount} rubrics · ${achCount} wins`),
      advice: tr('啟動 8 分鐘全流程模擬並填寫 5 維評分，把進步貼上成就牆！', 'Run an 8-min full mock, fill out the 5-dim rubric, and log a win!'),
      action: () => switchTab('practice')
    }
  ];
}

export function renderReadinessDashboard() {
  const grid = document.getElementById('readiness-dimensions-grid');
  const overallBadge = document.getElementById('readiness-overall-badge');
  const masterBar = document.getElementById('readiness-master-bar');
  const nextBox = document.getElementById('readiness-next-action');
  if (!grid) return;

  const dims = computeReadinessDimensions(getState());
  const overallPct = Math.round(dims.reduce((sum, d) => sum + d.pct, 0) / dims.length);

  if (overallBadge) {
    overallBadge.textContent = tr(`整體進度 ${overallPct}%`, `Overall ${overallPct}%`);
    overallBadge.className = `badge ${overallPct >= 80 ? 'badge-mint' : overallPct >= 40 ? 'badge-sky' : 'badge-amber'}`;
  }
  if (masterBar) {
    masterBar.style.width = `${overallPct}%`;
  }

  grid.innerHTML = '';
  dims.forEach(dim => {
    const tone = dim.pct >= 80 ? 'is-strong' : dim.pct >= 40 ? 'is-mid' : 'is-start';
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `readiness-dim-card ${tone}`;
    card.dataset.dimId = dim.id;
    card.innerHTML = `
      <div class="readiness-dim-head">
        <span class="readiness-dim-title">${dim.icon} ${escapeHtml(dim.title)}</span>
        <span class="readiness-dim-pct">${dim.pct}%</span>
      </div>
      <div class="progress-track readiness-dim-track">
        <div class="progress-fill" style="width: ${dim.pct}%;"></div>
      </div>
      <span class="readiness-dim-detail">${escapeHtml(dim.detail)}</span>
    `;
    card.addEventListener('click', () => dim.action());
    grid.appendChild(card);
  });

  if (nextBox) {
    const lowest = [...dims].sort((a, b) => a.pct - b.pct)[0];
    if (overallPct >= 100) {
      nextBox.innerHTML = `
        <div class="readiness-next-copy">
          <span class="readiness-next-kicker">${escapeHtml(tr('🎉 備戰狀態滿分！', '🎉 100% Ready!'))}</span>
          <p class="readiness-next-text">${escapeHtml(tr('6 大維度全部達標！記得保持微笑、早點休息，帶著平常心去迎接面試吧。', 'All 6 dimensions are complete! Keep smiling, rest well, and trust your preparation.'))}</p>
        </div>
        <button type="button" class="btn btn-accent btn-sm" id="btn-readiness-next-cta">${escapeHtml(tr('抽張打氣卡 →', 'Draw Encouragement →'))}</button>
      `;
      nextBox.querySelector('#btn-readiness-next-cta')?.addEventListener('click', () => switchTab('relax'));
    } else {
      nextBox.innerHTML = `
        <div class="readiness-next-copy">
          <span class="readiness-next-kicker">${escapeHtml(tr(`💡 今日最推薦先加強：${lowest.icon} ${lowest.title}（${lowest.pct}%）`, `💡 Recommended Next Step: ${lowest.icon} ${lowest.title} (${lowest.pct}%)`))}</span>
          <p class="readiness-next-text">${escapeHtml(lowest.advice)}</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-readiness-next-cta">${escapeHtml(tr('立即前往 →', 'Go Now →'))}</button>
      `;
      nextBox.querySelector('#btn-readiness-next-cta')?.addEventListener('click', () => lowest.action());
    }
  }
}

export function renderSprintChecklist() {
  const container = document.getElementById('sprint-checklist-items');
  const badge = document.getElementById('sprint-progress-badge');
  const bar = document.getElementById('sprint-progress-bar');
  if (!container) return;

  const state = getState();
  const checkedIds = new Set(ensureSprintState(state));
  const diffDays = getCountdownDiffDays(state.dashboard?.targetDate);
  const doneCount = SPRINT_TASKS.filter(t => checkedIds.has(t.id)).length;
  const pct = Math.round((doneCount / SPRINT_TASKS.length) * 100);

  if (badge) {
    badge.textContent = tr(`已完成 ${doneCount} / ${SPRINT_TASKS.length} 項`, `${doneCount} / ${SPRINT_TASKS.length} Done`);
    badge.className = `badge ${doneCount === SPRINT_TASKS.length ? 'badge-mint' : 'badge-amber'}`;
  }
  if (bar) {
    bar.style.width = `${pct}%`;
  }

  container.innerHTML = '';
  SPRINT_TASKS.forEach(task => {
    const isChecked = checkedIds.has(task.id);
    const isToday = diffDays !== null && diffDays >= 0 && diffDays <= 7 && diffDays === task.day;
    const row = document.createElement('label');
    row.className = `sprint-item${isChecked ? ' is-done' : ''}${isToday ? ' is-today' : ''}`;
    row.dataset.sprintId = task.id;
    row.innerHTML = `
      <input type="checkbox" class="sprint-checkbox" ${isChecked ? 'checked' : ''} aria-label="${escapeHtml(task.tag)}">
      <span class="sprint-day-pill">${escapeHtml(task.tag)}</span>
      <span class="sprint-text">${escapeHtml(tr(task.zh, task.en))}</span>
      ${isToday ? `<span class="badge badge-amber sprint-today-badge">${escapeHtml(tr('🔥 今日衝刺', '🔥 Today'))}</span>` : ''}
    `;
    const cb = row.querySelector('input[type="checkbox"]');
    cb.addEventListener('change', () => {
      const curState = getState();
      const list = new Set(ensureSprintState(curState));
      if (cb.checked) {
        list.add(task.id);
      } else {
        list.delete(task.id);
      }
      curState.dashboard.sprintCheckedIds = SPRINT_TASKS.map(t => t.id).filter(id => list.has(id));
      saveState();
      renderSprintChecklist();
    });
    container.appendChild(row);
  });
}

export function renderCountdown() {
  const state = getState();
  const titleEl = document.getElementById('countdown-event-title');
  const dateEl = document.getElementById('countdown-date-display');
  const noteEl = document.getElementById('countdown-status-note');
  const daysEl = document.getElementById('countdown-days');
  const unitEl = document.getElementById('countdown-unit');
  const topPillEl = document.getElementById('topbar-countdown-text');

  const rawTarget = state.dashboard.targetEvent || '下一場升中面試';
  const targetName = tText(rawTarget);
  const targetDateStr = state.dashboard.targetDate;

  if (titleEl) titleEl.textContent = tr(`距離「${targetName}」`, targetName);
  if (dateEl) dateEl.textContent = tr(`目標日期：${targetDateStr}`, `Target date: ${targetDateStr}`);

  const diffDays = getCountdownDiffDays(targetDateStr) ?? 0;

  if (diffDays > 0) {
    daysEl.textContent = String(diffDays);
    unitEl.textContent = tr('天', diffDays === 1 ? 'Day' : 'Days');
    noteEl.textContent = diffDays <= 7
      ? tr('最後衝刺週：保持作息規律、睡夠精神好，自信已經準備就緒！', 'Final week: keep a steady routine, sleep well, and trust your preparation!')
      : tr('每日穩步練習 15 分鐘，心裡就會越來越踏實！', 'Practise steadily for 15 minutes a day and confidence grows naturally!');
    topPillEl.textContent = tr(`距離面試 ${diffDays} 天`, `${diffDays}d to interview`);
  } else if (diffDays === 0) {
    daysEl.textContent = '0';
    unitEl.textContent = tr('就是今天', 'Today!');
    noteEl.textContent = tr('深呼吸、帶上微笑，把平常的自己表現出來就最棒！', 'Take a deep breath, smile warmly, and just be your wonderful self!');
    topPillEl.textContent = tr('🌟 今天面試加油！', '🌟 Interview Day — You got this!');
  } else {
    const absDays = Math.abs(diffDays);
    daysEl.textContent = String(absDays);
    unitEl.textContent = tr('天前完成', absDays === 1 ? 'Day Ago' : 'Days Ago');
    noteEl.textContent = tr('這場經歷已經完成啦！可以更新下一個目標日期，並到成就牆記錄收穫。', 'All done! Set your next target date and log your reflections on the Win Wall.');
    topPillEl.textContent = tr('可更新下一個面試日', 'Update next interview date');
  }
}

export function renderMilestones() {
  const state = getState();
  const container = document.getElementById('milestones-list');
  const badgeEl = document.getElementById('milestones-progress-badge');
  if (!container) return;
  container.innerHTML = '';

  const totalMs = state.dashboard.milestones.length;
  const doneMs = state.dashboard.milestones.filter(m => m.done).length;
  if (badgeEl) {
    badgeEl.textContent = tr(`已完成 ${doneMs} / ${totalMs} 階段`, `${doneMs} / ${totalMs} Done`);
    badgeEl.className = `badge ${totalMs > 0 && doneMs === totalMs ? 'badge-mint' : 'badge-sky'}`;
  }

  state.dashboard.milestones.forEach((ms, index) => {
    const item = document.createElement('div');
    item.className = `timeline-item${ms.done ? ' is-done' : ''}`;
    item.innerHTML = `
      <button type="button" class="timeline-check" aria-label="${escapeHtml(tr('標記完成狀態', 'Toggle completed'))}" title="${escapeHtml(tr('切換完成狀態', 'Toggle done'))}">${ms.done ? '✓' : ''}</button>
      <div class="timeline-body">
        <div class="timeline-top">
          <span class="timeline-title">${escapeHtml(tText(ms.title))}</span>
          <div class="form-actions">
            <input type="text" class="timeline-date-input" value="${escapeHtml(tText(ms.date))}" aria-label="${escapeHtml(tr('編輯日期', 'Edit date'))}">
            <button type="button" class="btn btn-danger-ghost btn-sm" aria-label="${escapeHtml(tr('刪除此里程碑', 'Delete milestone'))}" title="${escapeHtml(tr('刪除', 'Delete'))}">✕</button>
          </div>
        </div>
        <p class="timeline-desc">${escapeHtml(tText(ms.desc || ''))}</p>
      </div>
    `;

    item.querySelector('.timeline-check').addEventListener('click', () => {
      state.dashboard.milestones[index].done = !state.dashboard.milestones[index].done;
      saveState();
      renderMilestones();
    });

    item.querySelector('.timeline-date-input').addEventListener('change', e => {
      state.dashboard.milestones[index].date = e.target.value.trim() || tr('待定', 'TBD');
      saveState();
      showToast(tr('已更新里程碑日期', 'Milestone date updated.'));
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
  const headerBadgeEl = document.getElementById('checklist-header-badge');
  const pctEl = document.getElementById('checklist-progress-pct');
  const barEl = document.getElementById('checklist-progress-bar');
  if (!listEl) return;

  const items = state.dashboard.checklist;
  const total = items.length;
  const done = items.filter(i => i.checked).length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  textEl.textContent = tr(`已完成 ${done} / ${total} 項`, `Completed ${done} / ${total}`);
  if (headerBadgeEl) {
    headerBadgeEl.textContent = tr(`已完成 ${done} / ${total} 項`, `${done} / ${total} Done`);
    headerBadgeEl.className = `badge ${total > 0 && done === total ? 'badge-mint' : 'badge-sky'}`;
  }
  pctEl.textContent = `${pct}%`;
  barEl.style.width = `${pct}%`;

  listEl.innerHTML = '';
  items.forEach((chk, index) => {
    const li = document.createElement('li');
    li.className = `checklist-item${chk.checked ? ' checked' : ''}`;
    li.innerHTML = `
      <label>
        <input type="checkbox" ${chk.checked ? 'checked' : ''}>
        <span>${escapeHtml(tText(chk.text))}</span>
      </label>
      <button type="button" class="btn btn-danger-ghost btn-sm" aria-label="${escapeHtml(tr('刪除清單項目', 'Delete checklist item'))}" title="${escapeHtml(tr('刪除', 'Delete'))}">✕</button>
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
      showToast(tr(`已切換教師朗讀語速：${btn.textContent.trim()}`, `Speech rate set to: ${btn.textContent.trim()}`));
    });
  });

  document.getElementById('btn-daily-qa-shuffle')?.addEventListener('click', () => {
    stopDailyQaSpeech();
    expandedDailyQaIds.clear();
    dailyQaOffset += 1;
    renderDailyTeacherQA();
    showToast(tr('🔀 已為你換上另一題中英對照練習題！', '🔀 Loaded another bilingual prompt!'));
  });

  document.getElementById('btn-daily-qa-reset-today')?.addEventListener('click', () => {
    stopDailyQaSpeech();
    expandedDailyQaIds.clear();
    dailyQaOffset = 0;
    renderDailyTeacherQA();
    showToast(tr('📅 已回到今日一提！', "📅 Back to today's prompt!"));
  });

  document.getElementById('btn-daily-qa-log-win')?.addEventListener('click', () => {
    const state = getState();
    const dailyQa = ensureDailyQaState(state);
    const todayHK = getHKDateISO();
    const doneToday = Array.isArray(dailyQa.completedByDate[todayHK]) ? dailyQa.completedByDate[todayHK] : [];
    if (doneToday.length < 1) {
      showToast(tr('先完成今日一提練習再記錄成就吧！', "Complete today's prompt before logging!"));
      return;
    }
    if (dailyQa.loggedAchievementDates.includes(todayHK)) {
      showToast(tr('今日一提練習已經記錄至成就牆啦！', "Today's practice is already on your Win Wall!"));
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
    showToast(tr('🌟 已把今日一提練習貼到「成就牆」啦！', "🌟 Today's prompt logged to your Win Wall!"));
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
    renderSprintChecklist();
    manualFoldOverrides.delete('sprint-checklist-card');
    syncSprintAutoFold();
    editForm.classList.add('hidden');
    showToast(tr('📅 已更新倒數目標日期！', '📅 Target date updated!'));
  });

  // Pinned Teacher Note edit form
  const teacherNoteForm = document.getElementById('teacher-note-form');
  const teacherNoteDisplay = document.getElementById('teacher-note-display');
  document.getElementById('btn-edit-teacher-note')?.addEventListener('click', () => {
    const note = ensureTeacherNoteState(getState());
    document.getElementById('input-teacher-author').value = note.author || DEFAULT_TEACHER_NOTE.author;
    document.getElementById('input-teacher-message').value = note.message || '';
    teacherNoteDisplay?.classList.add('hidden');
    teacherNoteForm?.classList.remove('hidden');
    document.getElementById('input-teacher-message')?.focus();
  });

  document.getElementById('btn-cancel-teacher-note')?.addEventListener('click', () => {
    teacherNoteForm?.classList.add('hidden');
    teacherNoteDisplay?.classList.remove('hidden');
  });

  teacherNoteForm?.addEventListener('submit', e => {
    e.preventDefault();
    const state = getState();
    const note = ensureTeacherNoteState(state);
    const author = document.getElementById('input-teacher-author').value.trim();
    const message = document.getElementById('input-teacher-message').value.trim();
    if (!message) return;
    note.author = (author || DEFAULT_TEACHER_NOTE.author).slice(0, 30);
    note.message = message.slice(0, 240);
    note.updatedAt = getHKDateISO();
    saveState();
    renderTeacherNote();
    teacherNoteForm.classList.add('hidden');
    teacherNoteDisplay?.classList.remove('hidden');
    showToast(tr('📌 已更新老師重點提醒！', '📌 Teacher note updated!'));
  });

  // 7-Day Sprint reset
  document.getElementById('btn-reset-sprint')?.addEventListener('click', () => {
    const state = getState();
    state.dashboard.sprintCheckedIds = [];
    saveState();
    renderSprintChecklist();
    showToast(tr('已重設 7 天衝刺清單勾選狀態', 'Sprint checklist reset.'));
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
    showToast(tr('已加入新的里程碑！', 'New milestone added!'));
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
    showToast(tr('已重設出發前清單勾選狀態', 'Checklist reset.'));
  });

  on('passport:changed', payload => {
    renderBelongingHub(Boolean(payload?.bonusJustEarned));
  });
}

function getHKGreetingWord(name) {
  let hkHour = 12;
  try {
    hkHour = Number(
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Hong_Kong', hour: '2-digit', hour12: false }).format(new Date())
    );
  } catch {
    hkHour = new Date().getHours();
  }
  const safeName = name ? `${name}` : tr('同學', 'Explorer');
  if (hkHour < 12) return tr(`早安，${safeName}！`, `Good morning, ${safeName}!`);
  if (hkHour < 18) return tr(`午安，${safeName}！`, `Good afternoon, ${safeName}!`);
  return tr(`晚安，${safeName}！`, `Good evening, ${safeName}!`);
}

function spawnBelongingStars(container) {
  const layer = container.querySelector('#belonging-confetti-layer');
  if (!layer) return;
  layer.innerHTML = '';
  const glyphs = ['✨', '⭐', '🌟', '🎉', '💫'];
  for (let i = 0; i < 16; i++) {
    const el = document.createElement('span');
    el.className = 'belonging-star-piece';
    el.textContent = glyphs[i % glyphs.length];
    el.style.left = `${12 + Math.random() * 76}%`;
    el.style.top = `${20 + Math.random() * 35}%`;
    el.style.setProperty('--bx', `${Math.round((Math.random() - 0.5) * 140)}px`);
    el.style.setProperty('--by', `${Math.round(-40 - Math.random() * 90)}px`);
    el.style.animationDelay = `${(i * 0.03).toFixed(2)}s`;
    layer.appendChild(el);
  }
  setTimeout(() => { layer.innerHTML = ''; }, 1400);
}

export function renderBelongingHub(celebrate = false) {
  const container = document.getElementById('belonging-hub-card');
  const state = getState();
  if (!container || !state) return;

  const sj = ensureJourneyState(state);
  const todayHK = getHKDateISO();

  // State A: Embedded, non-blocking 3-step onboarding card
  if (!sj.onboardingDone) {
    container.className = 'card belonging-hub-card is-onboarding';
    const currentMascot = sj.mascotId || 'pair';
    const currentTheme = sj.theme || 'classic-blue';
    container.innerHTML = `
      <div class="onboarding-head">
        <span class="badge badge-sky">${escapeHtml(tr('✨ 30 秒個人化歡迎', '✨ 30-Sec Welcome Setup'))}</span>
        <h2 class="section-title">${escapeHtml(tr('👋 歡迎來到你的升中基地！建立專屬升中護照', '👋 Welcome! Build Your Personal S1 Passport'))}</h2>
        <p class="section-desc">${escapeHtml(tr('選一個名字、陪伴你的小公仔和喜歡的顏色，每天打開都更有歸屬感！（之後隨時可在「我的護照」修改）', 'Pick a nickname, a mascot buddy, and your favourite theme colour — editable anytime in My Passport!'))}</p>
      </div>
      <form id="onboarding-passport-form" class="onboarding-form">
        <div class="form-grid-2">
          <label class="field">
            <span class="field-label">${escapeHtml(tr('① 你的專屬暱稱（選填）', '① Your Nickname (optional)'))}</span>
            <input type="text" id="onb-nickname" class="input" maxlength="20" value="${escapeHtml(state.settings?.childName || '')}" placeholder="${escapeHtml(tr('例如：樂樂 / Chloe', 'e.g. Lok Lok / Chloe'))}">
          </label>
          <label class="field">
            <span class="field-label">${escapeHtml(tr('③ 一句鼓勵自己的座右銘（選填）', '③ Personal Motto (optional)'))}</span>
            <input type="text" id="onb-motto" class="input" maxlength="60" value="${escapeHtml(sj.motto || '')}" placeholder="${escapeHtml(tr('例如：每天進步一點點，微笑迎接新挑戰！', 'e.g. A little progress every day with a warm smile!'))}">
          </label>
        </div>
        <div class="onboarding-pick-row">
          <div class="onboarding-pick-group">
            <span class="field-label">${escapeHtml(tr('② 選擇陪伴你的公仔夥伴', '② Choose Your Mascot Buddy'))}</span>
            <div class="mascot-picker-grid" id="onb-mascot-picker">
              ${MASCOTS.map(m => `
                <button type="button" class="mascot-pick-btn${currentMascot === m.id ? ' active' : ''}" data-mascot-id="${m.id}" aria-pressed="${currentMascot === m.id}">
                  <img src="${m.src}" alt="${escapeHtml(tr(m.labelZh, m.labelEn))}">
                  <span>${escapeHtml(tr(m.labelZh, m.labelEn))}</span>
                </button>
              `).join('')}
            </div>
          </div>
          <div class="onboarding-pick-group">
            <span class="field-label">${escapeHtml(tr('選擇專屬重點色', 'Choose Your Theme Colour'))}</span>
            <div class="theme-swatch-row" id="onb-theme-picker">
              ${THEMES.map(t => `
                <button type="button" class="theme-pick-btn${currentTheme === t.id ? ' active' : ''}" data-theme-id="${t.id}" aria-pressed="${currentTheme === t.id}">
                  <span class="theme-swatch" style="background:${t.swatch};" aria-hidden="true"></span>
                  <span>${escapeHtml(tr(t.labelZh, t.labelEn))}</span>
                </button>
              `).join('')}
            </div>
          </div>
        </div>
        <div class="form-actions onboarding-actions">
          <button type="submit" class="btn btn-primary">${escapeHtml(tr('✨ 開啟我的升中基地', '✨ Enter My S1 Base'))}</button>
          <button type="button" class="btn btn-ghost" id="btn-skip-onboarding">${escapeHtml(tr('先逛逛，稍後設定', 'Skip for Now'))}</button>
        </div>
      </form>
    `;

    container.querySelectorAll('#onb-mascot-picker .mascot-pick-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('#onb-mascot-picker .mascot-pick-btn').forEach(b => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
      });
    });

    container.querySelectorAll('#onb-theme-picker .theme-pick-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('#onb-theme-picker .theme-pick-btn').forEach(b => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        applyTheme(btn.dataset.themeId);
      });
    });

    container.querySelector('#btn-skip-onboarding')?.addEventListener('click', () => {
      applyTheme(sj.theme);
      savePassportProfile({ onboardingDone: true });
      showToast(tr('隨時可從左側「我的升中護照」自訂暱稱、公仔與主題色！', 'You can customise your passport anytime from the sidebar!'));
    });

    container.querySelector('#onboarding-passport-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const childName = container.querySelector('#onb-nickname')?.value || '';
      const motto = container.querySelector('#onb-motto')?.value || '';
      const mascotId = container.querySelector('#onb-mascot-picker .mascot-pick-btn.active')?.dataset.mascotId || 'pair';
      const theme = container.querySelector('#onb-theme-picker .theme-pick-btn.active')?.dataset.themeId || 'classic-blue';
      savePassportProfile({ childName, mascotId, motto, theme, onboardingDone: true });
      showToast(tr('🎉 專屬升中護照建立完成！選個今日心情開始吧。', '🎉 Passport ready! Pick today’s mood to begin.'));
    });
    return;
  }

  // State B: Daily Check-In + 5 Moods + 3 Smart Micro-Missions
  const mascot = getMascotById(sj.mascotId);
  const rank = getRankInfo(sj.xp);
  const streak = computeStreakMetrics(state, todayHK);
  const missions = getDailyMissions(state, todayHK);
  const doneCount = missions.filter(m => m.done).length;
  const allDone = doneCount === missions.length;
  const todayEntry = sj.checkIns[todayHK] || {};
  const activeMood = todayEntry.mood ? getMoodById(todayEntry.mood) : null;
  const childName = (state.settings?.childName || '').trim();
  const isCollapsed = allDone && sj.cardCollapsedDate === todayHK;

  if (isCollapsed) {
    container.className = 'card belonging-hub-card is-collapsed';
    container.innerHTML = `
      <div class="belonging-collapsed-bar">
        <div class="belonging-collapsed-left">
          <img class="daily-mascot-mini" src="${mascot.src}" alt="${escapeHtml(tr(mascot.labelZh, mascot.labelEn))}">
          <span class="badge badge-mint">${escapeHtml(tr('🎉 今日 3 / 3 全達成', '🎉 Today 3 / 3 Done'))}</span>
          <span class="belonging-collapsed-meta">${escapeHtml(getHKGreetingWord(childName))} · ${rank.icon} Lv.${rank.level} · 🔥 ${streak.currentStreak}${escapeHtml(tr('天', 'd'))}</span>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-soft btn-sm" id="btn-expand-belonging">${escapeHtml(tr('展開今日任務', 'Expand'))}</button>
          <button type="button" class="btn btn-outline btn-sm" id="btn-belonging-open-passport">${escapeHtml(tr('🏅 我的護照', '🏅 Passport'))}</button>
        </div>
      </div>
    `;
    container.querySelector('#btn-expand-belonging')?.addEventListener('click', () => {
      sj.cardCollapsedDate = '';
      saveState();
      renderBelongingHub();
    });
    container.querySelector('#btn-belonging-open-passport')?.addEventListener('click', () => openPassportModal(false));
    return;
  }

  container.className = `card belonging-hub-card${allDone ? ' is-all-done' : ''}`;
  container.innerHTML = `
    <div id="belonging-confetti-layer" class="belonging-confetti-layer" aria-hidden="true"></div>
    <div class="daily-belonging-header">
      <div class="daily-belonging-identity">
        <img class="daily-mascot-avatar" src="${mascot.src}" alt="${escapeHtml(tr(mascot.labelZh, mascot.labelEn))}">
        <div class="daily-belonging-copy">
          <div class="daily-belonging-greeting-row">
            <h2 class="daily-belonging-title">${escapeHtml(getHKGreetingWord(childName))}</h2>
            <span class="badge badge-sky">${rank.icon} Lv.${rank.level} ${escapeHtml(tr(rank.titleZh, rank.titleEn))}</span>
          </div>
          <p class="daily-belonging-motto">「${escapeHtml(tText(sj.motto || ''))}」</p>
          <div class="daily-belonging-pills">
            <span class="belonging-stat-pill">🔥 ${escapeHtml(tr(`連勝 ${streak.currentStreak} 天`, `${streak.currentStreak}d Streak`))}</span>
            <span class="belonging-stat-pill">📅 ${escapeHtml(tr(`累積 ${streak.totalDays} 天`, `${streak.totalDays}d Total`))}</span>
            <span class="belonging-stat-pill">🛡️ ${escapeHtml(tr(`本月保護券 ${streak.shieldsRemaining}/2`, `Shields ${streak.shieldsRemaining}/2`))}</span>
            <span class="belonging-stat-pill is-xp">✨ ${rank.xp} XP</span>
          </div>
        </div>
      </div>
      <div class="daily-belonging-actions">
        <button type="button" class="btn btn-soft btn-sm" id="btn-belonging-open-passport">${escapeHtml(tr('🏅 我的護照', '🏅 My Passport'))}</button>
        ${allDone ? `<button type="button" class="btn btn-ghost btn-sm" id="btn-collapse-belonging">${escapeHtml(tr('收合為精巧條', 'Collapse'))}</button>` : ''}
      </div>
    </div>

    <div class="daily-mood-section">
      <div class="daily-section-label">${escapeHtml(tr('① 今日心情溫度計（點選即完成簽到 +10 XP）', '① Today’s Mood Check-In (Tap to check in +10 XP)'))}</div>
      <div class="daily-mood-row" role="group" aria-label="${escapeHtml(tr('選擇今日心情', 'Select today mood'))}">
        ${MOODS.map(m => {
          const active = activeMood?.id === m.id;
          return `
            <button type="button" class="mood-pill${active ? ' active' : ''}" data-mood="${m.id}" aria-pressed="${active ? 'true' : 'false'}">
              <span class="mood-emoji" aria-hidden="true">${m.emoji}</span>
              <span>${escapeHtml(tr(m.labelZh, m.labelEn))}</span>
            </button>
          `;
        }).join('')}
      </div>
      ${activeMood ? `<div id="daily-mood-reply" class="daily-mood-reply" aria-live="polite">💬 ${escapeHtml(tr(activeMood.replyZh, activeMood.replyEn))}</div>` : ''}
    </div>

    <div class="daily-missions-section">
      <div class="daily-missions-head">
        <span class="daily-section-label">${escapeHtml(tr('② 今日 3 分鐘微任務（自動偵測各分頁進度）', '② Today’s 3-Minute Micro-Missions (Auto-detected)'))}</span>
        <span class="badge ${allDone ? 'badge-mint' : 'badge-amber'}">${escapeHtml(tr(`今日 ${doneCount} / 3 完成`, `${doneCount} / 3 Done`))}</span>
      </div>
      <div class="daily-missions-grid">
        ${missions.map((m, idx) => `
          <div class="daily-mission-card${m.done ? ' is-done' : ''}" data-mission-id="${m.id}">
            <div class="daily-mission-top">
              <span class="daily-mission-check" aria-hidden="true">${m.done ? '✓' : idx + 1}</span>
              <span class="daily-mission-title">${m.icon} ${escapeHtml(tr(m.titleZh, m.titleEn))}</span>
              <span class="daily-mission-xp">+${m.xp} XP</span>
            </div>
            <p class="daily-mission-desc">${escapeHtml(tr(m.descZh, m.descEn))}</p>
            ${!m.done && (m.targetTab || m.targetScroll) ? `
              <button type="button" class="btn btn-outline btn-sm daily-mission-cta" data-mission-tab="${m.targetTab || ''}" data-mission-scroll="${m.targetScroll || ''}">
                ${escapeHtml(tr('前往完成 →', 'Go →'))}
              </button>
            ` : (m.done ? `<span class="daily-mission-done-tag">${escapeHtml(tr('✓ 已完成', '✓ Done'))}</span>` : '')}
          </div>
        `).join('')}
      </div>
      ${allDone ? `<div class="daily-all-done-banner">🎊 ${escapeHtml(tr('太棒了！今日 3 件微任務全數達成，已額外獲得 +20 勇氣星點！可以安心去休息或自由探索。', 'All 3 daily missions complete! You earned a +20 XP bonus!'))}</div>` : ''}
    </div>
  `;

  container.querySelector('#btn-belonging-open-passport')?.addEventListener('click', () => openPassportModal(false));
  container.querySelector('#btn-collapse-belonging')?.addEventListener('click', () => {
    sj.cardCollapsedDate = todayHK;
    saveState();
    renderBelongingHub();
  });

  container.querySelectorAll('.mood-pill[data-mood]').forEach(btn => {
    btn.addEventListener('click', () => {
      checkInMood(btn.dataset.mood);
    });
  });

  container.querySelectorAll('.daily-mission-cta').forEach(btn => {
    btn.addEventListener('click', () => {
      const scrollId = btn.dataset.missionScroll;
      const tab = btn.dataset.missionTab;
      if (scrollId && document.getElementById(scrollId)) {
        document.getElementById(scrollId).scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (tab) {
        switchTab(tab);
      }
    });
  });

  if (celebrate && allDone) {
    spawnBelongingStars(container);
  }
}

const manualFoldOverrides = new Set();

function setCardFold(cardId, expanded) {
  const card = document.getElementById(cardId);
  const btn = document.querySelector(`.card-fold-btn[data-fold-card="${cardId}"]`);
  if (!card || !btn) return;
  const bodyId = btn.dataset.foldTarget;
  const body = bodyId ? document.getElementById(bodyId) : null;

  card.classList.toggle('is-collapsed', !expanded);
  if (body) body.classList.toggle('hidden', !expanded);
  btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
  btn.textContent = expanded ? tr('收合 ▴', 'Hide ▴') : tr('展開查看 ▾', 'Open ▾');
}

function syncFoldLabels() {
  document.querySelectorAll('.card-fold-btn[data-fold-card]').forEach(btn => {
    const expanded = btn.getAttribute('aria-expanded') === 'true';
    btn.textContent = expanded ? tr('收合 ▴', 'Hide ▴') : tr('展開查看 ▾', 'Open ▾');
  });
}

function syncSprintAutoFold() {
  if (manualFoldOverrides.has('sprint-checklist-card')) return;
  const state = getState();
  const diffDays = getCountdownDiffDays(state?.dashboard?.targetDate);
  const shouldExpand = diffDays !== null && diffDays >= 0 && diffDays <= 7;
  setCardFold('sprint-checklist-card', shouldExpand);
}

function initDashboardFolds() {
  document.querySelectorAll('.card-fold-btn[data-fold-card]').forEach(btn => {
    if (btn.dataset.foldBound === '1') return;
    btn.dataset.foldBound = '1';
    btn.addEventListener('click', () => {
      const cardId = btn.dataset.foldCard;
      const expanded = btn.getAttribute('aria-expanded') === 'true';
      manualFoldOverrides.add(cardId);
      setCardFold(cardId, !expanded);
    });
  });
}

export const dashboardTab = {
  id: 'dashboard',
  load: loadDailyTeacherQA,
  init() {
    setupDashboard();
    initDashboardFolds();
  },
  render() {
    renderBelongingHub();
    renderCountdown();
    renderTeacherNote();
    renderDailyTeacherQA();
    renderReadinessDashboard();
    renderMilestones();
    renderChecklist();
    renderSprintChecklist();
    syncSprintAutoFold();
    syncFoldLabels();
  },
  onActivate() {
    renderBelongingHub();
    renderReadinessDashboard();
    renderSprintChecklist();
    syncSprintAutoFold();
  },
  onDeactivate() {
    stopDailyQaSpeech();
  }
};
