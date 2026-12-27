/* ==========================================================================
   Tab 8 — Wishing Pool (升中許願池: Prayers to God & Wishes to Mom & Dad)
   ========================================================================== */

import { getState, saveState } from '../core/store.js';
import { escapeHtml, fetchJsonSafe, getDateOffsetISO, safeHttpUrl } from '../core/utils.js';
import { showToast } from '../core/ui.js';
import { emit } from '../core/events.js';
import { tr, tText, tEnum, isEnglish } from '../core/i18n.js';

const DEFAULT_CONFIG = {
  adminEmail: 'jacqhim@gmail.com',
  formFallbackUrl: 'https://forms.gle/YzNc2C95NA7Lq6LV7',
  formResponseUrl: '',
  formPrefillUrl: '',
  fields: {
    infoTopic: '',
    content: '',
    author: '',
    createdAt: ''
  }
};

const VERSES = [
  {
    text: '你們祈求，就給你們；尋找，就尋見；叩門，就給你們開門。',
    ref: '馬太福音 7:7',
    textEn: 'Ask and it will be given to you; seek and you will find; knock and the door will be opened.',
    refEn: 'Matthew 7:7'
  },
  {
    text: '應當一無掛慮，只要凡事藉著禱告、祈求，和感謝，將你們所要的告訴神。神所賜、出人意外的平安必在基督耶穌裡保守你們的心懷意念。',
    ref: '腓立比書 4:6–7',
    textEn: 'Do not worry about anything — bring every request to God with prayer and thanks, and His peace will guard your heart.',
    refEn: 'Philippians 4:6–7'
  },
  {
    text: '你當剛強壯膽！不要懼怕，也不要驚惶；因為你無論往哪裡去，耶和華你的神必與你同在。',
    ref: '約書亞記 1:9',
    textEn: 'Be strong and courageous! Do not be afraid, for God goes with you wherever you go.',
    refEn: 'Joshua 1:9'
  },
  {
    text: '人心籌算自己的道路；惟耶和華指引他的腳步。',
    ref: '箴言 16:9',
    textEn: 'We plan our path in our hearts, and God guides every step we take.',
    refEn: 'Proverbs 16:9'
  },
  {
    text: '你出你入，耶和華要保護你，從今時直到永遠。',
    ref: '詩篇 121:8',
    textEn: 'God watches over your going out and coming in, now and always.',
    refEn: 'Psalm 121:8'
  }
];

const PRAYER_TEMPLATES = [
  {
    label: '🙏 求平安與自信',
    labelEn: '🙏 Peace & Confidence',
    text: '天父，祈求祢在我準備升中面試的日子賜我平靜的心與自信，讓我放鬆微笑、真誠發揮所長！阿們。',
    textEn: 'Heavenly Father, please grant me a calm heart and confidence as I prepare for my S1 interviews, so I can smile and do my best. Amen.'
  },
  {
    label: '🏫 期盼升上心儀中學',
    labelEn: '🏫 Dream Secondary School',
    text: '天父，我把升中選校交託在祢手裡，期盼可以升上心儀的中學，在那裡遇見好老師與好朋友，快樂成長！阿們。',
    textEn: 'Heavenly Father, I place my school choices in Your hands. I hope to join my dream school, meet kind teachers and friends, and grow happily. Amen.'
  },
  {
    label: '🗣️ 英文對答更流暢',
    labelEn: '🗣️ Fluent English Speaking',
    text: '天父，求祢賜我智慧與勇氣，讓我在英文面試和小組討論時能夠清楚表達想法、不怕講錯，愈講愈自然！阿們。',
    textEn: 'Heavenly Father, give me wisdom and courage to speak English clearly and naturally in interviews without fearing mistakes. Amen.'
  },
  {
    label: '💛 感恩家人師長',
    labelEn: '💛 Thanks for Family & Teachers',
    text: '天父，感謝爸爸媽媽和老師一直用心陪伴與鼓勵我。無論派位結果如何，我都相信祢會為我安排最好的道路！阿們。',
    textEn: 'Heavenly Father, thank You for my parents and teachers who support me. Whatever the result, I trust You have the best path for me. Amen.'
  }
];

const ADMIN_TEMPLATES = [
  {
    label: '🏫 新增中學資訊',
    labelEn: '🏫 Add School Info',
    topic: '新增目標中學資料',
    text: '希望爸爸媽媽可以加入更多九龍區／港島區目標中學的面試形式、校風及常見問題參考。',
    textEn: 'Please add more info on interview formats, ethos, and common questions for target Kowloon / HK Island schools.'
  },
  {
    label: '🎯 補充中英面試題',
    labelEn: '🎯 More Bilingual Questions',
    topic: '補充面試題庫／答題示範',
    text: '希望爸爸媽媽可以補充更多處境解難題及中英文雙語答題示範，方便我們在家跟讀練習！',
    textEn: 'Please add more situational prompts and bilingual sample answers for home practice!'
  },
  {
    label: '✨ 建議網站新功能',
    labelEn: '✨ Suggest New Feature',
    topic: '網站新功能許願',
    text: '希望網站可以加入更多互動小工具，例如升中派位問答懶人包或面試前 7 日溫習清單。',
    textEn: 'It would be great to have more interactive tools like an S1 allocation FAQ or a 7-day countdown checklist.'
  }
];

const REPORT_TEMPLATES = [
  {
    label: '🗣️ 個人中英問答',
    labelEn: '🗣️ Individual Q&A',
    text: '1. 為什麼想報讀本校？\n2. 你覺得自己有什麼優點和缺點？\n3. Tell me about your favourite hobby or book.',
    textEn: '1. Why do you want to join our school?\n2. What is one strength and one area to improve?\n3. Tell me about your favourite hobby or book.'
  },
  {
    label: '🤝 小組討論',
    labelEn: '🤝 Group Discussion',
    text: '討論題目：\n1. （請填寫題目）\n準備時間：＿ 分鐘\n討論時間：＿ 分鐘\n考官提示：',
    textEn: 'Discussion Topic:\n1. (Enter topic)\nPrep time: _ min\nDiscussion time: _ min\nTeacher notes:'
  },
  {
    label: '📖 朗讀＋時事追問',
    labelEn: '📖 Reading + Current Affairs',
    text: '1. 英文／中文文章朗讀（主題：＿＿）\n2. 文章理解提問：\n3. 相關時事或日常生活意見題：',
    textEn: '1. Reading aloud passage (Topic: __)\n2. Comprehension question:\n3. Current affairs / daily life opinion question:'
  }
];

const REPORT_TOPIC_LABEL = '面試完回報中學真題';

let wishConfig = structuredClone(DEFAULT_CONFIG);
const submittingWishIds = new Set();

let activeCategory = 'prayer_school';
let adminSubmode = 'general';
let activeFilter = 'all';
let searchKeyword = '';
let sortMode = 'newest';
let verseIndex = 0;
let splashTimerId = null;
let pulsingWishId = null;

function sanitizeConfig(raw) {
  const next = structuredClone(DEFAULT_CONFIG);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return next;

  const emailCandidate = raw.parentEmail || raw.adminEmail;
  if (typeof emailCandidate === 'string' && emailCandidate.trim()) {
    next.adminEmail = emailCandidate.trim();
  }
  const gf = (raw.googleForm && typeof raw.googleForm === 'object') ? raw.googleForm : raw;
  if (typeof gf.formFallbackUrl === 'string') {
    next.formFallbackUrl = gf.formFallbackUrl.trim();
  }
  if (typeof gf.formResponseUrl === 'string') {
    next.formResponseUrl = gf.formResponseUrl.trim();
  }
  if (typeof gf.formPrefillUrl === 'string') {
    next.formPrefillUrl = gf.formPrefillUrl.trim();
  }
  if (gf.fields && typeof gf.fields === 'object' && !Array.isArray(gf.fields)) {
    ['infoTopic', 'content', 'author', 'createdAt'].forEach(key => {
      if (typeof gf.fields[key] === 'string') {
        next.fields[key] = gf.fields[key].trim();
      }
    });
  }
  return next;
}

async function load() {
  try {
    const raw = await fetchJsonSafe('./data/wishing-well-config.json');
    wishConfig = sanitizeConfig(raw);
  } catch (err) {
    console.info('Wishing pool config unavailable, using built-in defaults.', err);
    wishConfig = structuredClone(DEFAULT_CONFIG);
  }
}

function ensureWishingWellState() {
  const state = getState();
  if (!state) return { wishes: [] };
  if (!state.wishingWell || typeof state.wishingWell !== 'object') {
    state.wishingWell = { wishes: [] };
  }
  if (!Array.isArray(state.wishingWell.wishes)) {
    state.wishingWell.wishes = [];
  }
  return state.wishingWell;
}

function getWishes() {
  return ensureWishingWellState().wishes;
}

function generateWishId() {
  return `wish-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function isInterviewReport(wish) {
  return Boolean(wish && wish.category === 'admin_info' && wish.submode === 'interview_report');
}

function buildGoogleFormContent(wish) {
  if (!isInterviewReport(wish)) return String(wish?.content || '');
  const meta = wish.interviewMeta || {};
  const lines = [
    `【面試中學】${wish.targetSchool || '未指定'}`,
    `【面試日期】${meta.interviewDate || '未填'}`,
    `【面試形式】${Array.isArray(meta.formats) && meta.formats.length ? meta.formats.join('、') : '未填'}`,
    `【面試語言】${Array.isArray(meta.languages) && meta.languages.length ? meta.languages.join('、') : '未填'}`,
    '【面試真題】',
    String(wish.content || '').trim()
  ];
  if (meta.tips && String(meta.tips).trim()) {
    lines.push('【給師弟妹貼士】', String(meta.tips).trim());
  }
  return lines.join('\n');
}

function buildAdminShareText(wish) {
  const isReport = isInterviewReport(wish);
  const topic = wish.infoTopic || (isReport ? REPORT_TOPIC_LABEL : '其他升中資訊');
  const author = wish.author || '匿名同學';
  const date = wish.createdAt || getDateOffsetISO(0);
  const statusText = wish.status === 'fulfilled'
    ? (isReport ? '已更新至題目庫' : '已加入網站資訊')
    : (isReport ? '待爸爸媽媽更新題庫' : '等待爸爸媽媽查看');

  if (isReport) {
    return [
      '【go2secondary 面試完回報中學真題】',
      `分類：${topic}`,
      `回報者：${author}`,
      `回報日期：${date}`,
      `狀態：${statusText}`,
      buildGoogleFormContent(wish)
    ].join('\n');
  }

  return [
    '【go2secondary 升中資訊許願】',
    `分類：${topic}`,
    `署名：${author}`,
    `日期：${date}`,
    `狀態：${statusText}`,
    `內容：${wish.content}`
  ].join('\n');
}

function isGoogleFormDirectReady() {
  const responseUrl = safeHttpUrl(wishConfig.formResponseUrl);
  if (!responseUrl) return false;
  if (!responseUrl.includes('docs.google.com/forms/') || !responseUrl.includes('formResponse')) {
    return false;
  }
  return /^entry\.\d+$/.test(String(wishConfig.fields?.content || '').trim());
}

function buildMailtoUrl(wish) {
  const email = String(wishConfig.adminEmail || '').trim();
  if (!email || !email.includes('@') || /\s/.test(email)) return '';
  const isReport = isInterviewReport(wish);
  const subject = isReport
    ? `[go2secondary 真題回報] ${wish.targetSchool || '目標中學'}面試題目更新`
    : `[go2secondary 許願池] ${wish.infoTopic || '升中資訊許願'}：${wish.content.replace(/\s+/g, ' ').slice(0, 32)}`;
  const body = buildAdminShareText(wish);
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function buildFallbackFormUrl(wish) {
  const prefillBase = safeHttpUrl(wishConfig.formPrefillUrl);
  if (prefillBase) {
    try {
      const url = new URL(prefillBase);
      const map = {
        infoTopic: wish.infoTopic || (isInterviewReport(wish) ? REPORT_TOPIC_LABEL : '其他升中資訊'),
        content: buildGoogleFormContent(wish),
        author: wish.author || '匿名同學',
        createdAt: wish.createdAt || getDateOffsetISO(0)
      };
      Object.entries(map).forEach(([key, value]) => {
        const entryId = String(wishConfig.fields?.[key] || '').trim();
        if (/^entry\.\d+$/.test(entryId)) {
          url.searchParams.set(entryId, value);
        }
      });
      return safeHttpUrl(url.toString());
    } catch {
      return prefillBase;
    }
  }
  const userUrl = safeHttpUrl(getState()?.wishingWell?.googleFormUrl);
  return userUrl || safeHttpUrl(wishConfig.formFallbackUrl);
}

async function copyTextSafe(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function renderTemplates() {
  const prayerWrap = document.getElementById('wish-prayer-templates');
  if (prayerWrap) {
    prayerWrap.innerHTML = PRAYER_TEMPLATES.map((tpl, idx) => (
      `<button type="button" class="wish-tpl-chip is-prayer" data-tpl-cat="prayer_school" data-tpl-idx="${idx}">${escapeHtml(tr(tpl.label, tpl.labelEn))}</button>`
    )).join('');
  }

  const adminWrap = document.getElementById('wish-admin-templates');
  if (adminWrap) {
    adminWrap.innerHTML = ADMIN_TEMPLATES.map((tpl, idx) => (
      `<button type="button" class="wish-tpl-chip is-admin" data-tpl-cat="admin_info" data-tpl-idx="${idx}">${escapeHtml(tr(tpl.label, tpl.labelEn))}</button>`
    )).join('');
  }

  const reportWrap = document.getElementById('wish-report-templates');
  if (reportWrap) {
    reportWrap.innerHTML = REPORT_TEMPLATES.map((tpl, idx) => (
      `<button type="button" class="wish-tpl-chip is-report" data-tpl-cat="interview_report" data-tpl-idx="${idx}">${escapeHtml(tr(tpl.label, tpl.labelEn))}</button>`
    )).join('');
  }
}

function renderVerse() {
  const verse = VERSES[verseIndex % VERSES.length];
  const textEl = document.getElementById('wish-verse-text');
  const refEl = document.getElementById('wish-verse-ref');
  if (textEl) textEl.textContent = tr(verse.text, verse.textEn);
  if (refEl) refEl.textContent = tr(`—— ${verse.ref}`, `— ${verse.refEn}`);
}

function buildSchoolOptionsHtml(placeholderText) {
  const schools = Array.isArray(getState()?.schools) ? getState().schools : [];
  const enMode = isEnglish();
  const options = [placeholderText];

  const seenNames = new Set();
  schools.forEach(s => {
    const name = String(s?.name || '').trim();
    if (!name || seenNames.has(name)) return;
    seenNames.add(name);
    const district = String(s?.district || '').trim();
    const displayName = enMode ? (String(s?.englishName || '').trim() || name) : tText(name);
    const displayDistrict = district ? tEnum('district', district) : '';
    const label = displayDistrict
      ? (enMode ? `${displayName} (${displayDistrict})` : `${displayName}（${displayDistrict}）`)
      : displayName;
    options.push(`<option value="${escapeHtml(name)}">${escapeHtml(label)}</option>`);
  });

  options.push(`<option value="__custom__">${escapeHtml(tr('✍️ 自行輸入其他中學…', '✍️ Enter another school…'))}</option>`);
  return options.join('');
}

function populateSchoolSelect() {
  const select = document.getElementById('wish-school-select');
  if (!select) return;
  const previous = select.value || '__none__';
  select.innerHTML = buildSchoolOptionsHtml(
    `<option value="__none__">${escapeHtml(tr('交託天父安排（不指定特定中學）', "Leave in God's hands (no specific school)"))}</option>`
  );
  const exists = Array.from(select.options).some(opt => opt.value === previous);
  select.value = exists ? previous : '__none__';
  syncCustomSchoolVisibility();
}

function populateReportSchoolSelect() {
  const select = document.getElementById('wish-report-school-select');
  if (!select) return;
  const previous = select.value || '';
  select.innerHTML = buildSchoolOptionsHtml(
    `<option value="">${escapeHtml(tr('請選擇剛完成面試的中學…', 'Select the school you interviewed at…'))}</option>`
  );
  const exists = Array.from(select.options).some(opt => opt.value === previous);
  select.value = exists ? previous : '';
  syncReportCustomSchoolVisibility();

  const dateInput = document.getElementById('wish-report-date');
  if (dateInput && !dateInput.value) {
    dateInput.value = getDateOffsetISO(0);
  }
}

function syncCustomSchoolVisibility() {
  const select = document.getElementById('wish-school-select');
  const customWrap = document.getElementById('wish-school-custom-wrap');
  if (!select || !customWrap) return;
  customWrap.classList.toggle('hidden', select.value !== '__custom__');
}

function syncReportCustomSchoolVisibility() {
  const select = document.getElementById('wish-report-school-select');
  const customWrap = document.getElementById('wish-report-school-custom-wrap');
  if (!select || !customWrap) return;
  customWrap.classList.toggle('hidden', select.value !== '__custom__');
}

function syncAuthorPlaceholder() {
  const authorInput = document.getElementById('wish-author');
  if (!authorInput) return;
  const childName = String(getState()?.settings?.childName || '').trim();
  authorInput.placeholder = childName
    ? tr(`留空預設署名：${childName}`, `Default name if blank: ${childName}`)
    : tr('可留空或填寫暱稱，例如：小六同學 / Chloe', 'Optional nickname, e.g. P6 Student / Chloe');
}

function updateCharCounter() {
  const textarea = document.getElementById('wish-content');
  const counter = document.getElementById('wish-char-count');
  if (!textarea || !counter) return;
  counter.textContent = `${textarea.value.length} / 600`;
}

function syncCategoryUI() {
  const isPrayer = activeCategory === 'prayer_school';
  const isReport = !isPrayer && adminSubmode === 'interview_report';
  const prayerBtn = document.getElementById('wish-cat-prayer');
  const adminBtn = document.getElementById('wish-cat-admin');
  const prayerFields = document.getElementById('wish-prayer-fields');
  const adminFields = document.getElementById('wish-admin-fields');
  const generalPanel = document.getElementById('wish-admin-general-panel');
  const reportPanel = document.getElementById('wish-admin-report-panel');
  const contentLabel = document.getElementById('wish-content-label');
  const textarea = document.getElementById('wish-content');
  const submitHint = document.getElementById('wish-submit-hint');
  const submitBtn = document.getElementById('btn-submit-wish');

  if (prayerBtn) {
    prayerBtn.classList.toggle('active', isPrayer);
    prayerBtn.setAttribute('aria-checked', isPrayer ? 'true' : 'false');
  }
  if (adminBtn) {
    adminBtn.classList.toggle('active', !isPrayer);
    adminBtn.setAttribute('aria-checked', !isPrayer ? 'true' : 'false');
  }
  if (prayerFields) prayerFields.classList.toggle('hidden', !isPrayer);
  if (adminFields) adminFields.classList.toggle('hidden', isPrayer);

  document.querySelectorAll('#wish-admin-submode-bar [data-admin-submode]').forEach(btn => {
    const match = btn.dataset.adminSubmode === adminSubmode;
    btn.classList.toggle('active', match);
    btn.setAttribute('aria-selected', match ? 'true' : 'false');
  });
  if (generalPanel) generalPanel.classList.toggle('hidden', isReport);
  if (reportPanel) reportPanel.classList.toggle('hidden', !isReport);

  if (contentLabel) {
    if (isPrayer) {
      contentLabel.textContent = tr('禱告內容 *', 'Prayer *');
    } else if (isReport) {
      contentLabel.textContent = tr('剛被問到的面試題目 *', 'Questions Asked in Your Interview *');
    } else {
      contentLabel.textContent = tr('想加入的升中資訊內容 *', 'Info or Feature Request *');
    }
  }
  if (textarea) {
    if (isPrayer) {
      textarea.placeholder = tr('寫下你想向天父祈求的心意，例如希望面試平安順利、升上最適合的中學...', 'Share your prayer — e.g. peace, confidence, and entering the best-fit secondary school...');
    } else if (isReport) {
      textarea.placeholder = tr(
        '例如：\n1. 為什麼想報讀本校？\n2. Tell me about your favourite hobby.',
        'e.g.\n1. Why do you want to join our school?\n2. Tell me about your favourite hobby.'
      );
    } else {
      textarea.placeholder = tr('寫下你希望爸爸媽媽加入的升中資訊，例如某間中學的介紹、題庫類型或小工具...', 'Share the S1 info, school profile, question type, or tool you would like us to add...');
    }
  }
  if (submitHint) {
    if (isPrayer) {
      submitHint.textContent = tr('溫馨提示：每一份真誠的禱告都值得被記下與珍惜。', 'Reminder: Every sincere prayer is worth keeping and cherishing.');
    } else if (isReport) {
      submitHint.textContent = tr(
        '提示：儲存後可按卡片上的「📮 通知爸爸媽媽更新題庫」直傳至爸爸媽媽 Google 表單，並可一鍵「🌟 記進成就牆」慶祝完成面試！',
        'Tip: After saving, click "📮 Share with Mom & Dad" to send via Google Form, and celebrate on your Achievement Wall!'
      );
    } else {
      submitHint.textContent = tr(
        '提示：投下後可按卡片上的「📮 提交許願單」直傳至爸爸媽媽 Google 表單，或用「✉️ 電郵」／「📋 複製」轉交。',
        'Tip: After posting, use "📮 Submit to Admin", "✉️ Email", or "📋 Copy" on your card to send it.'
      );
    }
  }
  if (submitBtn) {
    if (isPrayer) {
      submitBtn.textContent = tr('✨ 誠心投入許願池', '✨ Drop Wish into Pool');
    } else if (isReport) {
      submitBtn.textContent = tr('📝 儲存真題並準備通知爸爸媽媽', '📝 Save Report & Share with Mom & Dad');
    } else {
      submitBtn.textContent = tr('📮 投下資訊許願卡', '📮 Post Admin Wish');
    }
  }
}

function updateStats() {
  const wishes = getWishes();
  const prayerCount = wishes.filter(w => w.category === 'prayer_school').length;
  const adminCount = wishes.filter(w => w.category === 'admin_info').length;
  const amenTotal = wishes.reduce((sum, w) => sum + (Number(w.amenCount) || 0), 0);
  const fulfilledCount = wishes.filter(w => w.status === 'fulfilled').length;

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  };
  setText('wish-stat-total', wishes.length);
  setText('wish-stat-prayer', prayerCount);
  setText('wish-stat-admin', adminCount);
  setText('wish-stat-amen', amenTotal);
  setText('wish-stat-fulfilled', fulfilledCount);
}

function triggerWishSplash(category) {
  const stage = document.getElementById('wish-ripple-stage');
  if (!stage) return;

  if (splashTimerId) {
    clearTimeout(splashTimerId);
    splashTimerId = null;
  }
  stage.innerHTML = '';

  const isPrayer = category === 'prayer_school';
  const palette = isPrayer
    ? ['#F59E0B', '#FDE68A', '#4A86F0', '#93C5FD']
    : ['#16A37F', '#6EE7B7', '#4A86F0', '#1D3B8B'];

  for (let i = 0; i < 3; i += 1) {
    const ring = document.createElement('span');
    ring.className = `wish-ripple-ring ${isPrayer ? 'is-prayer' : 'is-admin'}`;
    ring.style.animationDelay = `${i * 180}ms`;
    stage.appendChild(ring);
  }

  for (let i = 0; i < 14; i += 1) {
    const spark = document.createElement('span');
    spark.className = 'wish-sparkle';
    spark.style.left = `${14 + Math.random() * 72}%`;
    spark.style.bottom = `${10 + Math.random() * 28}%`;
    spark.style.background = palette[i % palette.length];
    spark.style.animationDelay = `${Math.random() * 220}ms`;
    spark.style.setProperty('--drift-x', `${(Math.random() - 0.5) * 60}px`);
    stage.appendChild(spark);
  }

  splashTimerId = setTimeout(() => {
    if (stage) stage.innerHTML = '';
    splashTimerId = null;
  }, 1500);
}

function getFilteredSortedWishes() {
  const wishes = getWishes();
  const kw = searchKeyword.trim().toLowerCase();

  const filtered = wishes.filter(wish => {
    if (activeFilter === 'prayer_school' && wish.category !== 'prayer_school') return false;
    if (activeFilter === 'admin_info' && wish.category !== 'admin_info') return false;
    if (activeFilter === 'interview_report' && !isInterviewReport(wish)) return false;
    if (activeFilter === 'fulfilled' && wish.status !== 'fulfilled') return false;

    if (kw) {
      const meta = wish.interviewMeta || {};
      const haystack = [
        wish.author,
        wish.targetSchool,
        wish.infoTopic,
        wish.content,
        meta.interviewDate || '',
        ...(Array.isArray(meta.formats) ? meta.formats : []),
        ...(Array.isArray(meta.languages) ? meta.languages : []),
        meta.tips || ''
      ].join(' ').toLowerCase();
      if (!haystack.includes(kw)) return false;
    }
    return true;
  });

  if (sortMode === 'popular') {
    return [...filtered].sort((a, b) => (Number(b.amenCount) || 0) - (Number(a.amenCount) || 0));
  }
  return filtered;
}

function renderFilterPills() {
  document.querySelectorAll('#wish-filter-group [data-wish-filter]').forEach(btn => {
    const match = btn.dataset.wishFilter === activeFilter;
    btn.classList.toggle('active', match);
    btn.setAttribute('aria-selected', match ? 'true' : 'false');
  });
}

function renderWishesGrid() {
  const grid = document.getElementById('wishes-grid');
  const countBadge = document.getElementById('wish-wall-count');
  if (!grid) return;

  const allWishes = getWishes();
  const list = getFilteredSortedWishes();

  if (countBadge) {
    countBadge.textContent = tr(
      `顯示 ${list.length} / ${allWishes.length} 個願望`,
      `Showing ${list.length} / ${allWishes.length} wishes`
    );
  }

  if (list.length === 0) {
    const emptyMsg = allWishes.length === 0
      ? tr('許願池暫時清澈安靜，快到上方投下你的第一個願望吧！', 'The wishing pool is calm and quiet — toss in your first wish above!')
      : tr('找不到符合目前篩選條件的願望，試試切換分類或清除搜尋關鍵字。', 'No wishes match your filter — try another tab or clear your search.');
    grid.innerHTML = `
      <div class="wish-empty-state">
        <div class="wish-empty-icon" aria-hidden="true">💧</div>
        <p>${escapeHtml(emptyMsg)}</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = list.map(wish => {
    const isPrayer = wish.category === 'prayer_school';
    const isReport = isInterviewReport(wish);
    const isFulfilled = wish.status === 'fulfilled';
    const cardClasses = [
      'wish-card',
      isPrayer ? 'is-prayer' : (isReport ? 'is-report' : 'is-admin'),
      isFulfilled ? 'is-fulfilled' : '',
      pulsingWishId === wish.id ? 'is-pulsing' : ''
    ].filter(Boolean).join(' ');

    const catBadge = isPrayer
      ? `<span class="badge wish-badge-prayer">${escapeHtml(tr('🙏 向天父祈禱', '🙏 Prayer'))}</span>`
      : (isReport
          ? `<span class="badge wish-badge-report">${escapeHtml(tr('📝 面試真題回報', '📝 Interview Report'))}</span>`
          : `<span class="badge wish-badge-admin">${escapeHtml(tr('📮 向爸爸媽媽許願', '📮 Wish to Mom & Dad'))}</span>`);

    const statusBadge = isFulfilled
      ? `<span class="badge badge-mint">${escapeHtml(
          isPrayer
            ? tr('🎉 感恩已應允', '🎉 Answered')
            : (isReport ? tr('✅ 已更新至題目庫', '✅ Added to Q-Bank') : tr('✅ 已加入網站資訊', '✅ Added to Hub'))
        )}</span>`
      : `<span class="badge wish-badge-open">${escapeHtml(
          isPrayer
            ? tr('🕊️ 祈禱交託中', '🕊️ Praying')
            : (isReport ? tr('📬 待爸爸媽媽更新題庫', '📬 Pending Update') : tr('📬 等待爸爸媽媽查看', '📬 Pending Review'))
        )}</span>`;

    const schoolObj = wish.targetSchool
      ? (Array.isArray(getState()?.schools) ? getState().schools.find(s => s.name === wish.targetSchool) : null)
      : null;
    const displaySchoolName = wish.targetSchool
      ? (isEnglish() ? (schoolObj?.englishName || wish.targetSchool) : tText(wish.targetSchool))
      : '';

    const contextPill = isPrayer
      ? `<div class="wish-context-tag">🏫 ${escapeHtml(displaySchoolName || tr('交託天父安排', "In God's hands"))}</div>`
      : (isReport
          ? `<div class="wish-context-tag is-report">🏫 ${escapeHtml(displaySchoolName || tr('目標中學', 'Target School'))}</div>`
          : `<div class="wish-context-tag is-admin">🗂️ ${escapeHtml(tEnum('wishTopic', wish.infoTopic || '其他升中資訊'))}</div>`);

    let reportMetaHtml = '';
    if (isReport && wish.interviewMeta) {
      const meta = wish.interviewMeta;
      const pills = [];
      if (meta.interviewDate) {
        pills.push(`<span class="wish-report-pill is-date">🗓️ ${escapeHtml(tr(`面試日：${meta.interviewDate}`, `Date: ${meta.interviewDate}`))}</span>`);
      }
      (meta.formats || []).forEach(fmt => {
        pills.push(`<span class="wish-report-pill">${escapeHtml(tEnum('interviewFormat', fmt))}</span>`);
      });
      (meta.languages || []).forEach(lang => {
        pills.push(`<span class="wish-report-pill is-lang">🌐 ${escapeHtml(lang)}</span>`);
      });
      const pillsHtml = pills.length ? `<div class="wish-report-pills">${pills.join('')}</div>` : '';
      const tipsHtml = meta.tips
        ? `<div class="wish-report-tips-box"><strong>${escapeHtml(tr('💡 給師弟妹貼士：', '💡 Tips for Juniors: '))}</strong>${escapeHtml(meta.tips).replace(/\n/g, '<br>')}</div>`
        : '';
      reportMetaHtml = `${pillsHtml}${tipsHtml}`;
    }

    const safeContent = escapeHtml(tText(wish.content)).replace(/\n/g, '<br>');
    const amenCount = Math.max(0, Math.floor(Number(wish.amenCount) || 0));
    const amenLabel = isPrayer
      ? tr(`🙏 阿們 / 一起祈禱 (${amenCount})`, `🙏 Amen / Pray (${amenCount})`)
      : (isReport
          ? tr(`🙏 謝謝分享＋1 (${amenCount})`, `🙏 Thanks +1 (${amenCount})`)
          : tr(`👍 同求＋1 (${amenCount})`, `👍 +1 Me Too (${amenCount})`));
    const statusToggleLabel = isFulfilled
      ? tr('↩ 設回進行中', '↩ Reopen')
      : (isPrayer
          ? tr('🎉 標記已應允', '🎉 Mark Answered')
          : (isReport ? tr('✅ 標記已更新題庫', '✅ Mark Added') : tr('✅ 標記已加入', '✅ Mark Added')));

    let adminActions = '';
    if (!isPrayer) {
      const submittedAt = typeof wish.submittedToAdminAt === 'string' ? wish.submittedToAdminAt.trim() : '';
      const isSubmitting = submittingWishIds.has(wish.id);
      let submitBtnHtml = '';
      if (submittedAt) {
        const doneLabel = isReport
          ? tr(`✅ 已通知爸爸媽媽（${submittedAt}）`, `✅ Shared with Mom & Dad (${submittedAt})`)
          : tr(`✅ 已傳給爸爸媽媽（${submittedAt}）`, `✅ Submitted (${submittedAt})`);
        submitBtnHtml = `<button type="button" class="btn btn-sm wish-action-btn wish-submit-admin-btn is-submitted" disabled aria-disabled="true">${escapeHtml(doneLabel)}</button>`;
      } else if (isSubmitting) {
        submitBtnHtml = `<button type="button" class="btn btn-primary btn-sm wish-action-btn wish-submit-admin-btn" disabled aria-disabled="true">${escapeHtml(tr('⏳ 傳送中…', '⏳ Sending…'))}</button>`;
      } else {
        const sendLabel = isReport
          ? tr('📮 通知爸爸媽媽更新題庫', '📮 Share with Mom & Dad')
          : tr('📮 提交許願單', '📮 Submit to Admin');
        submitBtnHtml = `<button type="button" class="btn btn-primary btn-sm wish-action-btn wish-submit-admin-btn" data-action="submit-admin" data-id="${escapeHtml(wish.id)}">${escapeHtml(sendLabel)}</button>`;
      }

      const mailtoUrl = buildMailtoUrl(wish);
      const emailLinkHtml = mailtoUrl
        ? `<a class="btn btn-soft btn-sm wish-action-btn" href="${escapeHtml(mailtoUrl)}" data-action="email-admin">${escapeHtml(tr('✉️ 電郵給爸爸媽媽', '✉️ Email Mom & Dad'))}</a>`
        : '';

      const copyLabel = isReport
        ? tr('📋 複製回報內容', '📋 Copy Report')
        : tr('📋 複製給爸爸媽媽', '📋 Copy for Mom & Dad');

      adminActions = `
        <div class="wish-admin-handoff">
          ${submitBtnHtml}
          <button type="button" class="btn btn-outline btn-sm wish-action-btn" data-action="copy-admin" data-id="${escapeHtml(wish.id)}">${escapeHtml(copyLabel)}</button>
          ${emailLinkHtml}
        </div>
      `;
    }

    const achievementBtnHtml = isReport
      ? (wish.achievementLogged
          ? `<button type="button" class="btn btn-sm wish-ach-btn is-logged" disabled aria-disabled="true">${escapeHtml(tr('🌟 已記進成就牆', '🌟 On Wall'))}</button>`
          : `<button type="button" class="btn btn-accent btn-sm wish-ach-btn" data-action="log-achievement" data-id="${escapeHtml(wish.id)}">${escapeHtml(tr('🌟 記進成就牆', '🌟 Log Win'))}</button>`)
      : '';

    const authorText = wish.author ? tText(wish.author) : tr('匿名同學', 'Anonymous');
    return `
      <article class="${cardClasses}" data-wish-id="${escapeHtml(wish.id)}">
        <div class="wish-card-top">
          <div class="wish-card-badges">
            ${catBadge}
            ${statusBadge}
          </div>
          <button type="button" class="btn btn-danger-ghost btn-sm wish-delete-btn" data-action="delete" data-id="${escapeHtml(wish.id)}" aria-label="${escapeHtml(tr('刪除這個願望', 'Delete wish'))}">🗑️</button>
        </div>

        ${contextPill}
        ${reportMetaHtml}

        <p class="wish-card-content">${safeContent}</p>

        <div class="wish-card-meta">
          <span class="wish-meta-author">✍️ ${escapeHtml(authorText)}</span>
          <span class="wish-meta-date">📅 ${escapeHtml(wish.createdAt || '')}</span>
        </div>

        ${adminActions}

        <div class="wish-card-footer">
          <div class="wish-card-footer-left">
            <button type="button" class="btn btn-sm wish-amen-btn ${isPrayer ? 'is-prayer' : (isReport ? 'is-report' : 'is-admin')}" data-action="amen" data-id="${escapeHtml(wish.id)}">${escapeHtml(amenLabel)}</button>
            ${achievementBtnHtml}
          </div>
          <button type="button" class="btn btn-ghost btn-sm wish-status-btn" data-action="toggle-status" data-id="${escapeHtml(wish.id)}">${escapeHtml(statusToggleLabel)}</button>
        </div>
      </article>
    `;
  }).join('');

  if (pulsingWishId) {
    setTimeout(() => {
      pulsingWishId = null;
    }, 450);
  }
}

function handleFormSubmit(e) {
  e.preventDefault();
  const contentEl = document.getElementById('wish-content');
  const authorEl = document.getElementById('wish-author');
  const schoolSelect = document.getElementById('wish-school-select');
  const schoolCustom = document.getElementById('wish-school-custom');
  const reportSchoolSelect = document.getElementById('wish-report-school-select');
  const reportSchoolCustom = document.getElementById('wish-report-school-custom');
  const reportDateEl = document.getElementById('wish-report-date');
  const reportTipsEl = document.getElementById('wish-report-tips');
  const topicSelect = document.getElementById('wish-topic-select');

  const isReportMode = activeCategory === 'admin_info' && adminSubmode === 'interview_report';
  const content = (contentEl?.value || '').trim().slice(0, 600);
  if (content.length < 2) {
    showToast(isReportMode
      ? tr('請輸入至少 2 個字的面試題目內容。', 'Please enter the interview questions asked.')
      : tr('請輸入至少 2 個字的願望內容。', 'Please enter at least 2 characters for your wish.'));
    contentEl?.focus();
    return;
  }

  let targetSchool = '';
  let infoTopic = '';
  let submode = '';
  let interviewMeta = null;

  if (activeCategory === 'prayer_school') {
    const val = schoolSelect?.value || '__none__';
    if (val === '__custom__') {
      targetSchool = (schoolCustom?.value || '').trim().slice(0, 60);
      if (!targetSchool) {
        showToast(tr('請輸入心儀中學名稱，或改選「交託天父安排」。', 'Please enter a school name or pick "Leave in God\'s hands".'));
        schoolCustom?.focus();
        return;
      }
    } else if (val !== '__none__') {
      targetSchool = val.slice(0, 60);
    }
  } else if (isReportMode) {
    const val = reportSchoolSelect?.value || '';
    if (!val) {
      showToast(tr('請先選擇剛完成面試的中學（或選「自行輸入其他中學」）。', 'Please select the school you interviewed at.'));
      reportSchoolSelect?.focus();
      return;
    }
    if (val === '__custom__') {
      targetSchool = (reportSchoolCustom?.value || '').trim().slice(0, 60);
      if (!targetSchool) {
        showToast(tr('請輸入完成面試的中學名稱。', 'Please enter the school name.'));
        reportSchoolCustom?.focus();
        return;
      }
    } else {
      targetSchool = val.slice(0, 60);
    }
    submode = 'interview_report';
    infoTopic = REPORT_TOPIC_LABEL;

    const formats = Array.from(document.querySelectorAll('#wish-report-format-group input[type="checkbox"]:checked'))
      .map(cb => String(cb.value || '').trim())
      .filter(Boolean)
      .slice(0, 8);
    const languages = Array.from(document.querySelectorAll('#wish-report-lang-group input[type="checkbox"]:checked'))
      .map(cb => String(cb.value || '').trim())
      .filter(Boolean)
      .slice(0, 5);
    const rawDate = (reportDateEl?.value || '').trim();
    const interviewDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getDateOffsetISO(0);
    const tips = (reportTipsEl?.value || '').trim().slice(0, 240);
    interviewMeta = { interviewDate, formats, languages, tips };
  } else {
    infoTopic = (topicSelect?.value || '其他升中資訊').trim().slice(0, 40);
  }

  const defaultAuthor = String(getState()?.settings?.childName || '').trim() || '匿名同學';
  const author = ((authorEl?.value || '').trim() || defaultAuthor).slice(0, 24);

  const newWish = {
    id: generateWishId(),
    category: activeCategory,
    submode,
    author,
    targetSchool,
    infoTopic,
    content,
    amenCount: 1,
    status: 'open',
    createdAt: getDateOffsetISO(0),
    submittedToAdminAt: '',
    interviewMeta,
    achievementLogged: false
  };

  const store = ensureWishingWellState();
  store.wishes.unshift(newWish);
  saveState();

  if (contentEl) contentEl.value = '';
  if (schoolCustom) schoolCustom.value = '';
  if (reportSchoolCustom) reportSchoolCustom.value = '';
  if (reportTipsEl) reportTipsEl.value = '';
  if (isReportMode) {
    document.querySelectorAll('#wish-report-format-group input[type="checkbox"]').forEach(cb => {
      cb.checked = cb.value === '個人面試';
    });
    document.querySelectorAll('#wish-report-lang-group input[type="checkbox"]').forEach(cb => {
      cb.checked = cb.value === '廣東話' || cb.value === '英語';
    });
  }
  updateCharCounter();

  // Ensure the newly created wish / report is immediately visible on the wall
  if (isReportMode && activeFilter !== 'all' && activeFilter !== 'interview_report' && activeFilter !== 'admin_info') {
    activeFilter = 'interview_report';
  } else if (!isReportMode && activeFilter !== 'all' && activeFilter !== activeCategory) {
    activeFilter = activeCategory;
  }
  if (searchKeyword.trim()) {
    searchKeyword = '';
    const searchInput = document.getElementById('wish-search-input');
    if (searchInput) searchInput.value = '';
  }

  pulsingWishId = newWish.id;
  triggerWishSplash(activeCategory);
  render();

  if (activeCategory === 'prayer_school') {
    showToast(tr('🙏 你的升中禱告已投入許願池，願天父賜你平安與力量！', '🙏 Your prayer is in the pool — may God grant you peace and strength!'));
  } else if (isReportMode) {
    showToast(tr('📝 真題回報已記錄！按卡片上的「📮 通知爸爸媽媽更新題庫」即可直傳給爸爸媽媽，亦可順手「🌟 記進成就牆」慶祝！', '📝 Interview report saved! Click "Share with Mom & Dad" on the card and celebrate on your Achievement Wall!'));
  } else {
    showToast(tr('📮 資訊許願已記錄！可點選卡片上的「提交許願單」、「✉️ 電郵」或「📋 複製」通知爸爸媽媽。', '📮 Wish saved! Use Submit, Email, or Copy on the card to share with Mom & Dad.'));
  }
}

async function handleSubmitAdmin(wish) {
  if (!wish || wish.category !== 'admin_info') return;
  if (wish.submittedToAdminAt || submittingWishIds.has(wish.id)) return;
  const isReport = isInterviewReport(wish);

  if (isGoogleFormDirectReady()) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      showToast(tr('目前處於離線狀態，未能傳送至 Google 表單；請稍後重試，或改用「✉️ 電郵給爸爸媽媽」／「📋 複製給爸爸媽媽」。', 'Offline right now — try again later, or use Email / Copy for Mom & Dad.'));
      return;
    }

    submittingWishIds.add(wish.id);
    render();

    const fd = new FormData();
    const payloadMap = {
      infoTopic: wish.infoTopic || (isReport ? REPORT_TOPIC_LABEL : '其他升中資訊'),
      content: buildGoogleFormContent(wish),
      author: wish.author || '匿名同學',
      createdAt: wish.createdAt || getDateOffsetISO(0)
    };
    Object.entries(payloadMap).forEach(([key, value]) => {
      const entryId = String(wishConfig.fields?.[key] || '').trim();
      if (/^entry\.\d+$/.test(entryId)) {
        fd.append(entryId, value);
      }
    });

    try {
      await fetch(safeHttpUrl(wishConfig.formResponseUrl), {
        method: 'POST',
        mode: 'no-cors',
        body: fd
      });
      wish.submittedToAdminAt = getDateOffsetISO(0);
      saveState();
      pulsingWishId = wish.id;
      showToast(isReport
        ? tr('✅ 真題回報已通知爸爸媽媽（已寫入 Google 表單），謝謝你幫助師弟妹！', '✅ Interview report sent to Mom & Dad Google Form — thank you for sharing!')
        : tr('✅ 許願單已傳給爸爸媽媽（已寫入 Google 表單並發送通知）！', '✅ Wish submitted to Mom & Dad Google Form!'));
    } catch (err) {
      console.warn('Google Form background submit failed:', err);
      showToast(tr('傳送失敗，請檢查網絡連線後重試，或改用「✉️ 電郵給爸爸媽媽」／「📋 複製給爸爸媽媽」。', 'Submission failed — check your connection, or use Email / Copy for Mom & Dad.'));
    } finally {
      submittingWishIds.delete(wish.id);
      render();
    }
    return;
  }

  // Fallback when Google Form entry.* IDs are not configured yet
  await copyTextSafe(buildAdminShareText(wish));
  const fallbackUrl = buildFallbackFormUrl(wish);
  if (fallbackUrl) {
    if (fallbackUrl) { window.open(fallbackUrl, '_blank', 'noopener,noreferrer'); }
  }
  const activeForm = buildFallbackFormUrl(wish);
  if (!activeForm) {
    showToast(tr('📋 已複製許願內容！你可先在下方「Google Form 許願表單區」綁定表單連結，或直接按「✉️ 電郵給爸爸媽媽」寄至 jacqhim@gmail.com。', '📋 Wish copied! Set your Google Form URL below, or email jacqhim@gmail.com directly.'));
    return;
  }
  showToast(tr('📋 已複製許願內容並開啟 Google 表單，可直接貼上送出（或按「✉️ 電郵給爸爸媽媽」寄至 jacqhim@gmail.com）！', '📋 Wish copied and Google Form opened — paste to send, or email jacqhim@gmail.com!'));
}

async function handleGridClick(e) {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  if (action === 'email-admin') {
    // Allow native mailto: link opening
    return;
  }

  const wishId = btn.dataset.id;
  if (!wishId) return;

  const store = ensureWishingWellState();
  const idx = store.wishes.findIndex(w => w.id === wishId);
  if (idx === -1) return;
  const wish = store.wishes[idx];

  if (action === 'submit-admin') {
    await handleSubmitAdmin(wish);
    return;
  }

  if (action === 'log-achievement') {
    if (!isInterviewReport(wish) || wish.achievementLogged) return;
    const state = getState();
    if (!Array.isArray(state.achievements)) state.achievements = [];
    const schoolLabel = wish.targetSchool || '目標中學';
    state.achievements.unshift({
      id: `ach-interview-${Date.now()}`,
      date: wish.interviewMeta?.interviewDate || getDateOffsetISO(0),
      tag: '克服緊張完成練習',
      stars: '⭐⭐⭐',
      note: `完成「${schoolLabel}」升中面試，並回報真題幫助老師更新題目庫！`
    });
    wish.achievementLogged = true;
    pulsingWishId = wish.id;
    saveState();
    emit('achievements:changed');
    render();
    showToast(tr('🌟 恭喜完成面試！已貼上「我的進步成就牆」啦！', '🌟 Congrats on finishing your interview! Added to your Achievement Wall!'));
    return;
  }

  if (action === 'amen') {
    wish.amenCount = Math.max(0, Math.floor(Number(wish.amenCount) || 0)) + 1;
    pulsingWishId = wish.id;
    saveState();
    render();
    const isReport = isInterviewReport(wish);
    showToast(wish.category === 'prayer_school'
      ? tr('🙏 阿們！已為這個升中禱告一同祈求。', '🙏 Amen! Praying along with this wish.')
      : (isReport
          ? tr('🙏 謝謝分享＋1！真題好有用。', '🙏 Thanks +1! Super helpful report.')
          : tr('👍 同求＋1！希望爸爸媽媽快點看到這個許願。', '👍 +1 added! Hope Mom & Dad sees it soon.')));
    return;
  }

  if (action === 'toggle-status') {
    wish.status = wish.status === 'fulfilled' ? 'open' : 'fulfilled';
    pulsingWishId = wish.id;
    saveState();
    render();
    const isReport = isInterviewReport(wish);
    if (wish.status === 'fulfilled') {
      showToast(wish.category === 'prayer_school'
        ? tr('🎉 感謝讚美！願望已標記為已應允。', '🎉 Marked as answered!')
        : (isReport
            ? tr('✅ 已標記為已更新至題目庫！', '✅ Marked as added to Q-Bank!')
            : tr('✅ 已標記為爸爸媽媽已實現／加入資訊。', '✅ Marked as added to the hub!')));
    } else {
      showToast(tr('↩ 已將願望設回進行中。', '↩ Wish reopened.'));
    }
    return;
  }

  if (action === 'copy-admin') {
    const text = buildAdminShareText(wish);
    const copied = await copyTextSafe(text);
    if (copied) {
      showToast(isInterviewReport(wish)
        ? tr('📋 已複製面試真題回報，可直接貼上發送給爸爸媽媽！', '📋 Report copied — ready to send to Mom & Dad!')
        : tr('📋 已複製許願內容，可直接貼上發送給爸爸媽媽！', '📋 Wish copied — ready to send to Mom & Dad!'));
    } else {
      showToast(tr('未能自動複製，請手動選取願望內容複製。', 'Could not copy automatically — please select and copy manually.'));
    }
    return;
  }

  if (action === 'delete') {
    if (!confirm(tr('確定要從本機許願池刪除這個願望嗎？', 'Delete this wish from your local pool?'))) return;
    store.wishes.splice(idx, 1);
    saveState();
    render();
    showToast(tr('已從許願池移除該願望。', 'Wish removed.'));
  }
}

function handleTemplateClick(e) {
  const chip = e.target.closest('[data-tpl-idx]');
  if (!chip) return;
  const cat = chip.dataset.tplCat;
  const idx = Number(chip.dataset.tplIdx);
  const textarea = document.getElementById('wish-content');
  if (!textarea) return;

  if (cat === 'prayer_school' && PRAYER_TEMPLATES[idx]) {
    textarea.value = tr(PRAYER_TEMPLATES[idx].text, PRAYER_TEMPLATES[idx].textEn);
  } else if (cat === 'admin_info' && ADMIN_TEMPLATES[idx]) {
    const tpl = ADMIN_TEMPLATES[idx];
    textarea.value = tr(tpl.text, tpl.textEn);
    const topicSelect = document.getElementById('wish-topic-select');
    if (topicSelect && tpl.topic) topicSelect.value = tpl.topic;
  } else if (cat === 'interview_report' && REPORT_TEMPLATES[idx]) {
    const tpl = REPORT_TEMPLATES[idx];
    textarea.value = tr(tpl.text, tpl.textEn);
  }
  updateCharCounter();
  textarea.focus();
}

function init() {
  renderTemplates();
  renderVerse();

  document.getElementById('btn-wish-next-verse')?.addEventListener('click', () => {
    verseIndex = (verseIndex + 1) % VERSES.length;
    renderVerse();
  });

  document.querySelectorAll('[data-wish-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.wishCat === 'admin_info' ? 'admin_info' : 'prayer_school';
      syncCategoryUI();
    });
  });

  document.getElementById('wish-admin-submode-bar')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-admin-submode]');
    if (!btn) return;
    adminSubmode = btn.dataset.adminSubmode === 'interview_report' ? 'interview_report' : 'general';
    syncCategoryUI();
  });

  document.getElementById('wish-school-select')?.addEventListener('change', syncCustomSchoolVisibility);
  document.getElementById('wish-report-school-select')?.addEventListener('change', syncReportCustomSchoolVisibility);
  document.getElementById('wish-content')?.addEventListener('input', updateCharCounter);

  document.getElementById('wish-prayer-templates')?.addEventListener('click', handleTemplateClick);
  document.getElementById('wish-admin-templates')?.addEventListener('click', handleTemplateClick);
  document.getElementById('wish-report-templates')?.addEventListener('click', handleTemplateClick);

  document.getElementById('wish-form')?.addEventListener('submit', handleFormSubmit);

  document.getElementById('wish-filter-group')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-wish-filter]');
    if (!btn) return;
    activeFilter = btn.dataset.wishFilter || 'all';
    renderFilterPills();
    renderWishesGrid();
  });

  document.getElementById('wish-search-input')?.addEventListener('input', e => {
    searchKeyword = e.target.value || '';
    renderWishesGrid();
  });

  document.getElementById('wish-sort-select')?.addEventListener('change', e => {
    sortMode = e.target.value === 'popular' ? 'popular' : 'newest';
    renderWishesGrid();
  });

  document.getElementById('wishes-grid')?.addEventListener('click', handleGridClick);
  bindGoogleFormStation();
}


function renderGoogleFormStation() {
  const input = document.getElementById('wish-google-form-url');
  const noteInput = document.getElementById('wish-google-form-note');
  const openBtn = document.getElementById('btn-open-google-form');
  const clearBtn = document.getElementById('btn-clear-google-form');
  const statusEl = document.getElementById('wish-google-form-status');
  const emailLink = document.getElementById('wish-parent-email-link');

  const st = getState();
  const savedUrl = safeHttpUrl(st?.wishingWell?.googleFormUrl || '');
  const configUrl = safeHttpUrl(wishConfig.formFallbackUrl || wishConfig.formPrefillUrl || '');
  const activeUrl = savedUrl || configUrl;
  const savedNote = typeof st?.wishingWell?.googleFormNote === 'string' ? st.wishingWell.googleFormNote : '';

  if (input && document.activeElement !== input) {
    input.value = savedUrl;
  }
  if (noteInput && document.activeElement !== noteInput) {
    noteInput.value = savedNote;
  }
  if (openBtn) {
    if (activeUrl) {
      openBtn.href = activeUrl;
      openBtn.classList.remove('is-disabled');
      openBtn.setAttribute('aria-disabled', 'false');
    } else {
      openBtn.href = '#';
      openBtn.classList.add('is-disabled');
      openBtn.setAttribute('aria-disabled', 'true');
    }
  }
  if (clearBtn) {
    clearBtn.disabled = !savedUrl && !savedNote;
  }
  if (statusEl) {
    if (savedUrl) {
      statusEl.textContent = tr('✅ 已綁定專屬 Google Form 表單連結，願望卡片上的「提交許願單」會優先開啟此表單。', '✅ Custom Google Form link saved. Wish cards will open this form first.');
    } else if (configUrl) {
      statusEl.textContent = tr(
        `✅ 已載入預設 Google Form 許願表單：${configUrl}（如需改用其他表單，可於上方輸入新連結儲存覆蓋）。`,
        `✅ Active default Google Form: ${configUrl} (paste another URL above to override locally).`
      );
    } else {
      statusEl.textContent = tr('未設定 Google Form 連結。你可以貼上任何 https://forms.gle/... 或 docs.google.com/forms/... 連結並儲存於本機（亦可透過匯出備份保留）。', 'No Google Form URL saved yet. Paste any https://forms.gle/... or docs.google.com/forms/... link to save locally.');
    }
  }
  if (emailLink) {
    const email = String(wishConfig.adminEmail || 'jacqhim@gmail.com').trim();
    emailLink.href = `mailto:${email}?subject=${encodeURIComponent('[go2secondary] 爸爸媽媽許願池通知')}`;
  }
}

function bindGoogleFormStation() {
  const form = document.getElementById('wish-google-form-config');
  const clearBtn = document.getElementById('btn-clear-google-form');
  const openBtn = document.getElementById('btn-open-google-form');

  form?.addEventListener('submit', e => {
    e.preventDefault();
    const rawUrl = (document.getElementById('wish-google-form-url')?.value || '').trim();
    const note = (document.getElementById('wish-google-form-note')?.value || '').trim().slice(0, 300);
    if (rawUrl && !safeHttpUrl(rawUrl)) {
      showToast(tr('請輸入有效的 http:// 或 https:// Google Form 連結。', 'Please enter a valid http:// or https:// Google Form URL.'));
      return;
    }
    const st = getState();
    if (!st.wishingWell || typeof st.wishingWell !== 'object') {
      st.wishingWell = { wishes: [], googleFormUrl: '', googleFormNote: '' };
    }
    st.wishingWell.googleFormUrl = rawUrl;
    st.wishingWell.googleFormNote = note;
    saveState();
    renderGoogleFormStation();
    showToast(rawUrl
      ? tr('💾 已儲存 Google Form 許願表單連結！', '💾 Google Form link saved!')
      : tr('💾 已更新 Google Form 備註。', '💾 Google Form note updated.'));
  });

  clearBtn?.addEventListener('click', () => {
    const st = getState();
    if (!st.wishingWell) return;
    st.wishingWell.googleFormUrl = '';
    st.wishingWell.googleFormNote = '';
    saveState();
    const urlInput = document.getElementById('wish-google-form-url');
    const noteInput = document.getElementById('wish-google-form-note');
    if (urlInput) urlInput.value = '';
    if (noteInput) noteInput.value = '';
    renderGoogleFormStation();
    showToast(tr('已清除本機儲存的 Google Form 連結。', 'Cleared saved Google Form link.'));
  });

  openBtn?.addEventListener('click', e => {
    if (openBtn.getAttribute('aria-disabled') === 'true') {
      e.preventDefault();
      showToast(tr('請先在上方貼上並儲存 Google Form 連結！', 'Please paste and save a Google Form URL first!'));
    }
  });
}

function render() {
  renderTemplates();
  renderVerse();
  populateSchoolSelect();
  populateReportSchoolSelect();
  syncAuthorPlaceholder();
  syncCategoryUI();
  updateCharCounter();
  updateStats();
  renderFilterPills();
  renderWishesGrid();
  renderGoogleFormStation();
}

function onActivate(params) {
  if (params && params.category === 'admin_info') {
    activeCategory = 'admin_info';
  }
  if (params && params.adminSubmode === 'interview_report') {
    adminSubmode = 'interview_report';
  }
  render();

  if (params && typeof params.schoolName === 'string' && params.schoolName.trim()) {
    const targetName = params.schoolName.trim();
    const select = document.getElementById('wish-report-school-select');
    const customInput = document.getElementById('wish-report-school-custom');
    if (select) {
      const exists = Array.from(select.options).some(opt => opt.value === targetName);
      if (exists) {
        select.value = targetName;
        if (customInput) customInput.value = '';
      } else {
        select.value = '__custom__';
        if (customInput) customInput.value = targetName;
      }
      syncReportCustomSchoolVisibility();
    }
    const dateInput = document.getElementById('wish-report-date');
    if (dateInput && !dateInput.value) {
      dateInput.value = getDateOffsetISO(0);
    }
    document.querySelector('.wish-composer-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => {
      document.getElementById('wish-content')?.focus();
    }, 150);
    showToast(tr(`📝 已帶入「${targetName}」，記下面試真題通知爸爸媽媽吧！`, `📝 Pre-filled "${targetName}" — share your interview questions to update the bank!`));
  }
}

function onDeactivate() {
  if (splashTimerId) {
    clearTimeout(splashTimerId);
    splashTimerId = null;
  }
  const stage = document.getElementById('wish-ripple-stage');
  if (stage) stage.innerHTML = '';
}

export const wishingWellTab = {
  id: 'wishing-well',
  load,
  init,
  render,
  onActivate,
  onDeactivate
};
