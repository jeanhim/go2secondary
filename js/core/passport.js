/* ==========================================================================
   Core Student Passport, Daily Check-In, Moods, XP, Ranks, Shields & Badges
   ========================================================================== */

import { getState, saveState, updateGreetingHeader } from './store.js';
import { openModal, closeModal, showToast } from './ui.js';
import { escapeHtml, getHKDateISO, shiftDateISO } from './utils.js';
import { tr, tText } from './i18n.js';
import { emit, on } from './events.js';

export const MASCOTS = [
  {
    id: 'pair',
    src: './assets/mascots/gengar-cheer-pair.webp',
    labelZh: '耿鬼好拍檔',
    labelEn: 'Gengar Squad'
  },
  {
    id: 'boy-wave',
    src: './assets/mascots/gengar-peace.webp',
    labelZh: '自信比耶耿鬼',
    labelEn: 'Peace Gengar'
  },
  {
    id: 'girl-wave',
    src: './assets/mascots/gengar-pompom.webp',
    labelZh: '啦啦打氣耿鬼',
    labelEn: 'Cheer Gengar'
  },
  {
    id: 'girl-jump',
    src: './assets/mascots/gengar-jump.webp',
    labelZh: '活力跳躍耿鬼',
    labelEn: 'Jump Gengar'
  },
  {
    id: 'boy-book',
    src: './assets/mascots/gengar-book.webp',
    labelZh: '閱讀書迷耿鬼',
    labelEn: 'Book Gengar'
  },
  {
    id: 'girl-pencil',
    src: './assets/mascots/gengar-pencil.webp',
    labelZh: '創意筆記耿鬼',
    labelEn: 'Note Gengar'
  },
  {
    id: 'boy-mic',
    src: './assets/mascots/gengar-mic.webp',
    labelZh: '閃耀咪神耿鬼',
    labelEn: 'Speaker Gengar'
  },
  {
    id: 'girl-pray',
    src: './assets/mascots/gengar-pray.webp',
    labelZh: '星光祈願耿鬼',
    labelEn: 'Wish Gengar'
  }
];

export const THEMES = [
  { id: 'classic-blue', swatch: '#6D4AFF', labelZh: '暗影紫暮', labelEn: 'Shadow Violet' },
  { id: 'mint-forest', swatch: '#3CE3B5', labelZh: '幽靈薄荷', labelEn: 'Ectoplasm Mint' },
  { id: 'peach-sun', swatch: '#E82C58', labelZh: '紅寶石暮光', labelEn: 'Ruby Twilight' },
  { id: 'starry-lavender', swatch: '#FFD166', labelZh: '月光金星', labelEn: 'Moonlight Gold' }
];

export const MOODS = [
  {
    id: 'confident',
    emoji: '😊',
    labelZh: '信心滿滿',
    labelEn: 'Confident',
    replyZh: '太棒了！帶著這份明亮自信，今天可以小試一項模擬挑戰，把強項發揮得更耀眼。',
    replyEn: 'Awesome! Carry that bright confidence into a quick mock challenge today and shine!'
  },
  {
    id: 'calm',
    emoji: '😌',
    labelZh: '平靜踏實',
    labelEn: 'Calm',
    replyZh: '心靜下來最容易進步！今天按自己的舒服節奏完成 3 件小事就已經很優秀。',
    replyEn: 'A calm heart learns fastest! Follow your own steady pace for 3 tiny wins today.'
  },
  {
    id: 'nervous',
    emoji: '😅',
    labelZh: '有點緊張',
    labelEn: 'Nervous',
    replyZh: '有點緊張代表你很認真對待呢。今天把第 3 任務改成輕鬆減壓，先深呼吸或抽張打氣卡吧！',
    replyEn: 'Feeling nervous just means you care! Today’s 3rd task is gentle self-care — breathe or draw a boost card.'
  },
  {
    id: 'tired',
    emoji: '😴',
    labelZh: '有點累了',
    labelEn: 'Tired',
    replyZh: '小六生活真的很忙碌，辛苦了！今天放輕腳步，小練 1 題再去放鬆區充充電就足夠。',
    replyEn: 'P6 can be busy — well done for showing up! Keep it super light and recharge in the Relax Zone today.'
  },
  {
    id: 'sprint',
    emoji: '🔥',
    labelZh: '準備衝刺',
    labelEn: 'Fired Up',
    replyZh: '能量滿滿！先做好 1 題開口熱身，再去實戰練習中心計時挑戰自己一次吧！',
    replyEn: 'Full of energy! Warm up with 1 quick question, then test yourself in the Practice Center!'
  }
];

export const RANKS = [
  { level: 1, minXp: 0, icon: '🌱', titleZh: '探索小芽', titleEn: 'Sprout Explorer' },
  { level: 2, minXp: 60, icon: '😊', titleZh: '微笑冒險家', titleEn: 'Smiling Adventurer' },
  { level: 3, minXp: 150, icon: '🦁', titleZh: '勇氣練習生', titleEn: 'Brave Trainee' },
  { level: 4, minXp: 280, icon: '🎤', titleZh: '閃耀咪神耿鬼', titleEn: 'Confident Speaker' },
  { level: 5, minXp: 450, icon: '🌟', titleZh: '全能挑戰者', titleEn: 'All-Round Challenger' },
  { level: 6, minXp: 680, icon: '🎓', titleZh: '閃耀準中學生', titleEn: 'Shining Future S1 Star' }
];

const MONTHLY_SHIELD_LIMIT = 2;
const DEFAULT_MOTTO = '每天進步一點點，用微笑迎接新挑戰！';

export const BADGES = [
  {
    id: 'first-checkin',
    icon: '🌤️',
    titleZh: '初次報到',
    titleEn: 'First Check-In',
    descZh: '完成第 1 次每日心情簽到',
    descEn: 'Complete your first daily mood check-in',
    check: (_, m) => m.totalDays >= 1
  },
  {
    id: 'streak-3',
    icon: '🔥',
    titleZh: '連續 3 天',
    titleEn: '3-Day Streak',
    descZh: '累積連續 3 天打卡（含休息日保護）',
    descEn: 'Reach a 3-day gentle streak (shields count!)',
    check: (_, m) => m.currentStreak >= 3
  },
  {
    id: 'streak-7',
    icon: '🏆',
    titleZh: '連續 7 天',
    titleEn: '7-Day Streak',
    descZh: '累積連續 7 天打卡，超有毅力！',
    descEn: 'Reach a 7-day gentle streak — amazing grit!',
    check: (_, m) => m.currentStreak >= 7
  },
  {
    id: 'mood-explorer',
    icon: '🌈',
    titleZh: '情緒覺察小達人',
    titleEn: 'Mood Explorer',
    descZh: '記錄過 3 種不同心情狀態',
    descEn: 'Log 3 different daily moods',
    check: (s) => {
      const moods = new Set(
        Object.values(s.studentJourney?.checkIns || {}).map(e => e?.mood).filter(Boolean)
      );
      return moods.size >= 3;
    }
  },
  {
    id: 'perfect-day',
    icon: '💎',
    titleZh: '全能滿貫日',
    titleEn: 'Perfect Day',
    descZh: '單日完成全部 3 件今日微任務',
    descEn: 'Complete all 3 daily micro-missions in one day',
    check: (s) => Object.values(s.studentJourney?.checkIns || {}).some(e => e?.bonusClaimed)
  },
  {
    id: 'daily-qa-fan',
    icon: '👩‍🏫',
    titleZh: '每日一提達人',
    titleEn: 'Daily Q&A Fan',
    descZh: '完成至少 3 次「每日一提」練習',
    descEn: 'Complete at least 3 Daily Teacher Q&A prompts',
    check: (s) => {
      const map = s.dashboard?.dailyQa?.completedByDate || {};
      const count = Object.values(map).reduce((sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0), 0);
      return count >= 3;
    }
  },
  {
    id: 'qbank-scholar',
    icon: '📚',
    titleZh: '題庫小博士',
    titleEn: 'Q-Bank Scholar',
    descZh: '在面試題庫標記練習 5 題或以上',
    descEn: 'Mark 5+ Q-bank questions as practised',
    check: (s) => (s.practicedQuestionIds || []).length >= 5
  },
  {
    id: 'reading-star',
    icon: '📖',
    titleZh: '朗讀之星',
    titleEn: 'Reading Star',
    descZh: '完成至少 2 篇朗讀或看圖說話練習',
    descEn: 'Practise 2+ reading passages or picture prompts',
    check: (s) => (s.practicedReadingIds || []).length >= 2
  },
  {
    id: 'news-owl',
    icon: '📰',
    titleZh: '時事通小記者',
    titleEn: 'News Owl',
    descZh: '在預備區標記已讀 3 則或以上時事',
    descEn: 'Read and check off 3+ news stories',
    check: (s) => (s.prep?.readNewsIds || []).length >= 3
  },
  {
    id: 'brave-mock',
    icon: '🎙️',
    titleZh: '勇氣模擬官',
    titleEn: 'Brave Challenger',
    descZh: '完成 1 次模擬評分量表或記錄 2 項成就',
    descEn: 'Save 1 mock rubric or record 2+ wins',
    check: (s) => (s.practiceRubrics || []).length >= 1 || (s.achievements || []).length >= 2
  }
];

const BADGE_MAP = new Map(BADGES.map(b => [b.id, b]));
const MASCOT_MAP = new Map(MASCOTS.map(m => [m.id, m]));
const MOOD_MAP = new Map(MOODS.map(m => [m.id, m]));
const THEME_MAP = new Map(THEMES.map(t => [t.id, t]));

export function getMascotById(id) {
  return MASCOT_MAP.get(id) || MASCOTS[0];
}

export function getMoodById(id) {
  return MOOD_MAP.get(id) || null;
}

export function getThemeById(id) {
  return THEME_MAP.get(id) || THEMES[0];
}

export function ensureJourneyState(state = getState()) {
  if (!state) return null;
  if (!state.studentJourney || typeof state.studentJourney !== 'object') {
    state.studentJourney = {
      onboardingDone: Boolean(state.settings?.childName?.trim()),
      mascotId: 'pair',
      motto: DEFAULT_MOTTO,
      theme: 'classic-blue',
      xp: 0,
      checkIns: {},
      shieldUsedDates: [],
      unlockedBadges: [],
      cardCollapsedDate: ''
    };
  }
  const sj = state.studentJourney;
  if (!MASCOT_MAP.has(sj.mascotId)) sj.mascotId = 'pair';
  if (!THEME_MAP.has(sj.theme)) sj.theme = 'classic-blue';
  if (typeof sj.motto !== 'string' || !sj.motto.trim()) sj.motto = DEFAULT_MOTTO;
  if (!Number.isFinite(sj.xp) || sj.xp < 0) sj.xp = 0;
  if (!sj.checkIns || typeof sj.checkIns !== 'object') sj.checkIns = {};
  if (!Array.isArray(sj.shieldUsedDates)) sj.shieldUsedDates = [];
  if (!Array.isArray(sj.unlockedBadges)) sj.unlockedBadges = [];
  if (typeof sj.cardCollapsedDate !== 'string') sj.cardCollapsedDate = '';
  return sj;
}

function ensureDayEntry(sj, dateISO) {
  if (!sj.checkIns[dateISO] || typeof sj.checkIns[dateISO] !== 'object') {
    sj.checkIns[dateISO] = {
      mood: '',
      activities: [],
      xpMoodAwarded: false,
      xpPracticeAwarded: false,
      xpBalanceAwarded: false,
      bonusClaimed: false
    };
  }
  const entry = sj.checkIns[dateISO];
  if (!Array.isArray(entry.activities)) entry.activities = [];
  return entry;
}

export function applyTheme(themeId) {
  const resolved = getThemeById(themeId).id;
  if (typeof document === 'undefined') return;
  if (resolved === 'classic-blue') {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = resolved;
  }
}

export function getRankInfo(xpInput = 0) {
  const xp = Math.max(0, Math.floor(Number(xpInput) || 0));
  let current = RANKS[0];
  let next = RANKS[1] || null;
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].minXp) {
      current = RANKS[i];
      next = RANKS[i + 1] || null;
    }
  }
  const currentFloor = current.minXp;
  const nextThreshold = next ? next.minXp : current.minXp;
  const progressPct = next
    ? Math.min(100, Math.max(0, Math.round(((xp - currentFloor) / (nextThreshold - currentFloor)) * 100)))
    : 100;
  const xpToNext = next ? Math.max(0, nextThreshold - xp) : 0;
  return {
    level: current.level,
    icon: current.icon,
    titleZh: current.titleZh,
    titleEn: current.titleEn,
    xp,
    currentFloor,
    nextThreshold,
    progressPct,
    xpToNext,
    isMax: !next
  };
}

function getShieldCountForMonth(shieldDates, yearMonth) {
  return shieldDates.filter(d => d.startsWith(yearMonth)).length;
}

export function computeStreakMetrics(state = getState(), todayHK = getHKDateISO(), { allowAutoShield = false } = {}) {
  const sj = ensureJourneyState(state);
  const checkIns = sj.checkIns || {};
  const shieldSet = new Set(sj.shieldUsedDates || []);

  const hasMood = dateKey => Boolean(checkIns[dateKey]?.mood);
  const allCheckedDates = Object.keys(checkIns).filter(hasMood).sort();
  const totalDays = allCheckedDates.length;

  // Auto-shield: only grant when student actively checks in today and missed exactly 1 day (yesterday)
  let autoShieldedDate = '';
  if (allowAutoShield && hasMood(todayHK)) {
    const yesterday = shiftDateISO(todayHK, -1);
    const twoDaysAgo = shiftDateISO(todayHK, -2);
    const ym = yesterday.slice(0, 7);
    if (!hasMood(yesterday) && !shieldSet.has(yesterday) && (hasMood(twoDaysAgo) || shieldSet.has(twoDaysAgo))) {
      if (getShieldCountForMonth([...shieldSet], ym) < MONTHLY_SHIELD_LIMIT) {
        shieldSet.add(yesterday);
        sj.shieldUsedDates = [...shieldSet].sort().slice(-120);
        autoShieldedDate = yesterday;
      }
    }
  }

  let currentStreak = 0;
  let cursor = hasMood(todayHK) ? todayHK : shiftDateISO(todayHK, -1);
  for (let i = 0; i < 365; i++) {
    if (hasMood(cursor) || shieldSet.has(cursor)) {
      currentStreak += 1;
      cursor = shiftDateISO(cursor, -1);
    } else {
      break;
    }
  }

  const thisMonth = todayHK.slice(0, 7);
  const shieldsUsedThisMonth = getShieldCountForMonth(sj.shieldUsedDates || [], thisMonth);
  const shieldsRemaining = Math.max(0, MONTHLY_SHIELD_LIMIT - shieldsUsedThisMonth);

  const last14Days = [];
  for (let offset = -13; offset <= 0; offset++) {
    const d = shiftDateISO(todayHK, offset);
    const entry = checkIns[d];
    const moodObj = entry?.mood ? getMoodById(entry.mood) : null;
    const isShield = !moodObj && shieldSet.has(d);
    last14Days.push({
      date: d,
      dayNum: Number(d.slice(8, 10)),
      status: moodObj ? 'checked' : isShield ? 'shield' : 'empty',
      moodEmoji: moodObj ? moodObj.emoji : isShield ? '🛡️' : '',
      isToday: d === todayHK
    });
  }

  return {
    totalDays,
    currentStreak,
    shieldsUsedThisMonth,
    shieldsRemaining,
    autoShieldedDate,
    last14Days
  };
}

export function getDailyMissions(state = getState(), todayHK = getHKDateISO()) {
  const sj = ensureJourneyState(state);
  const entry = sj.checkIns[todayHK] || null;
  const activities = new Set(entry?.activities || []);
  const moodId = entry?.mood || '';

  const dailyQaDoneToday = Array.isArray(state.dashboard?.dailyQa?.completedByDate?.[todayHK])
    && state.dashboard.dailyQa.completedByDate[todayHK].length > 0;

  const checkinDone = Boolean(moodId);
  const practiceDone = activities.has('daily-qa') || activities.has('qbank') || activities.has('reading') || dailyQaDoneToday;

  let balanceMission;
  if (moodId === 'nervous' || moodId === 'tired') {
    balanceMission = {
      id: 'balance',
      icon: '🌿',
      titleZh: '溫柔減壓充電',
      titleEn: 'Gentle Recharge',
      descZh: '去放鬆區做 1 回合 4-7-8 呼吸或抽 1 張爸媽打氣卡',
      descEn: 'Complete 1 round of 4-7-8 breathing or draw a boost card',
      targetTab: 'relax',
      xp: 10,
      done: activities.has('breath') || activities.has('gacha')
    };
  } else if (moodId === 'calm') {
    balanceMission = {
      id: 'balance',
      icon: '📰',
      titleZh: '平靜探索充電',
      titleEn: 'Calm Discovery',
      descZh: '閱讀 1 則每日時事並標記已讀，或抽 1 張打氣卡',
      descEn: 'Mark 1 daily news story as read or draw a boost card',
      targetTab: 'prep',
      xp: 10,
      done: activities.has('news') || activities.has('gacha')
    };
  } else {
    balanceMission = {
      id: 'balance',
      icon: '🎙️',
      titleZh: '實戰或時事加分',
      titleEn: 'Practice or News Boost',
      descZh: '在實戰區儲存 1 次評分／成就，或閱讀 1 則時事',
      descEn: 'Save 1 mock rubric/win or mark 1 news story as read',
      targetTab: 'practice',
      xp: 10,
      done: activities.has('practice') || activities.has('news')
    };
  }

  return [
    {
      id: 'checkin',
      icon: '😊',
      titleZh: '每日報到與心情',
      titleEn: 'Daily Mood Check-In',
      descZh: '點選上方 1 種今日心情，讓夥伴陪你開始',
      descEn: 'Pick your mood above so your buddy can cheer you on',
      targetTab: null,
      xp: 10,
      done: checkinDone
    },
    {
      id: 'practice',
      icon: '🗣️',
      titleZh: '開口小熱身',
      titleEn: 'Quick Speaking Warm-Up',
      descZh: '完成「每日一提」、1 題題庫或 1 篇朗讀／看圖練習',
      descEn: 'Complete Daily Q&A, 1 Q-bank item, or 1 reading/picture prompt',
      targetTab: 'skills',
      targetScroll: 'daily-teacher-qa-card',
      xp: 10,
      done: practiceDone
    },
    balanceMission
  ];
}

function evaluateBadges(state, todayHK) {
  const sj = ensureJourneyState(state);
  const metrics = computeStreakMetrics(state, todayHK);
  const unlockedSet = new Set(sj.unlockedBadges);
  const newlyUnlocked = [];
  BADGES.forEach(badge => {
    if (!unlockedSet.has(badge.id) && badge.check(state, metrics)) {
      unlockedSet.add(badge.id);
      sj.xp += 25;
      newlyUnlocked.push(badge);
    }
  });
  sj.unlockedBadges = [...unlockedSet];
  return newlyUnlocked;
}

function reconcileMissionRewards(state, todayHK) {
  const sj = ensureJourneyState(state);
  const entry = ensureDayEntry(sj, todayHK);
  const prevLevel = getRankInfo(sj.xp).level;
  const missions = getDailyMissions(state, todayHK);
  let xpGained = 0;
  let bonusJustEarned = false;

  const mCheckin = missions.find(m => m.id === 'checkin');
  const mPractice = missions.find(m => m.id === 'practice');
  const mBalance = missions.find(m => m.id === 'balance');

  if (mCheckin?.done && !entry.xpMoodAwarded) {
    entry.xpMoodAwarded = true;
    sj.xp += 10;
    xpGained += 10;
  }
  if (mPractice?.done && !entry.xpPracticeAwarded) {
    entry.xpPracticeAwarded = true;
    sj.xp += 10;
    xpGained += 10;
  }
  if (mBalance?.done && !entry.xpBalanceAwarded) {
    entry.xpBalanceAwarded = true;
    sj.xp += 10;
    xpGained += 10;
  }

  const allDone = missions.every(m => m.done);
  if (allDone && !entry.bonusClaimed) {
    entry.bonusClaimed = true;
    sj.xp += 20;
    xpGained += 20;
    bonusJustEarned = true;
  }

  const newlyUnlocked = evaluateBadges(state, todayHK);
  if (newlyUnlocked.length > 0) {
    xpGained += newlyUnlocked.length * 25;
  }

  const newRank = getRankInfo(sj.xp);
  const leveledUp = newRank.level > prevLevel;
  return { xpGained, bonusJustEarned, newlyUnlocked, leveledUp, newRank };
}

export function checkInMood(moodId) {
  const mood = getMoodById(moodId);
  const state = getState();
  if (!mood || !state) return null;
  const sj = ensureJourneyState(state);
  const todayHK = getHKDateISO();
  const entry = ensureDayEntry(sj, todayHK);
  entry.mood = mood.id;

  const streakInfo = computeStreakMetrics(state, todayHK, { allowAutoShield: true });
  const rewards = reconcileMissionRewards(state, todayHK);
  saveState();
  emit('passport:changed', { trigger: 'mood', ...rewards, streakInfo });

  const parts = [];
  if (rewards.xpGained > 0) {
    parts.push(tr(`✨ 簽到成功！+${rewards.xpGained} 勇氣星點`, `✨ Checked in! +${rewards.xpGained} XP`));
  } else {
    parts.push(tr(`${mood.emoji} 已切換今日心情為「${mood.labelZh}」`, `${mood.emoji} Mood updated to ${mood.labelEn}`));
  }
  if (streakInfo.autoShieldedDate) {
    parts.push(tr('🛡️ 已自動使用休息日保護券維持連勝！', '🛡️ A Rest Shield gently protected your streak!'));
  }
  if (rewards.newlyUnlocked.length > 0) {
    const names = rewards.newlyUnlocked.map(b => `${b.icon} ${tr(b.titleZh, b.titleEn)}`).join('、');
    parts.push(tr(`解鎖徽章：${names}`, `Unlocked badge: ${names}`));
  }
  if (rewards.leveledUp) {
    parts.push(tr(`🎉 升級為 Lv.${rewards.newRank.level} ${rewards.newRank.titleZh}！`, `🎉 Leveled up to Lv.${rewards.newRank.level} ${rewards.newRank.titleEn}!`));
  }
  showToast(parts.join(' · '));
  return { mood, ...rewards, streakInfo };
}

export function recordDailyActivity(activityType) {
  const state = getState();
  if (!state || !activityType) return null;
  const sj = ensureJourneyState(state);
  const todayHK = getHKDateISO();
  const entry = ensureDayEntry(sj, todayHK);

  if (!entry.activities.includes(activityType)) {
    entry.activities.push(activityType);
  }
  const rewards = reconcileMissionRewards(state, todayHK);
  saveState();
  emit('passport:changed', { trigger: 'activity', activityType, ...rewards });

  if (rewards.xpGained > 0 || rewards.bonusJustEarned || rewards.newlyUnlocked.length > 0 || rewards.leveledUp) {
    const parts = [];
    if (rewards.bonusJustEarned) {
      parts.push(tr(`🎊 今日 3 件微任務全達成！（+${rewards.xpGained} XP）`, `🎊 All 3 daily missions complete! (+${rewards.xpGained} XP)`));
    } else if (rewards.xpGained > 0) {
      parts.push(tr(`⭐ 今日微任務達標！+${rewards.xpGained} 勇氣星點`, `⭐ Daily mission progress! +${rewards.xpGained} XP`));
    }
    if (rewards.newlyUnlocked.length > 0) {
      const names = rewards.newlyUnlocked.map(b => `${b.icon} ${tr(b.titleZh, b.titleEn)}`).join('、');
      parts.push(tr(`解鎖徽章：${names}`, `Badge unlocked: ${names}`));
    }
    if (rewards.leveledUp) {
      parts.push(tr(`🎉 升級為 Lv.${rewards.newRank.level} ${rewards.newRank.titleZh}！`, `🎉 Lv.${rewards.newRank.level} ${rewards.newRank.titleEn}!`));
    }
    showToast(parts.join(' · '));
  }
  return rewards;
}

export function savePassportProfile({ childName, mascotId, motto, theme, onboardingDone }) {
  const state = getState();
  if (!state) return;
  const sj = ensureJourneyState(state);
  if (typeof childName === 'string') {
    state.settings.childName = childName.trim().slice(0, 20);
  }
  if (MASCOT_MAP.has(mascotId)) {
    sj.mascotId = mascotId;
  }
  if (typeof motto === 'string') {
    sj.motto = motto.trim().slice(0, 60) || DEFAULT_MOTTO;
  }
  if (THEME_MAP.has(theme)) {
    sj.theme = theme;
  }
  if (typeof onboardingDone === 'boolean') {
    sj.onboardingDone = onboardingDone;
  }
  applyTheme(sj.theme);
  saveState();
  updateGreetingHeader();
  emit('passport:changed', { trigger: 'profile' });
}

let passportEditOpen = false;

export function renderPassportChrome() {
  const state = getState();
  if (!state) return;
  const sj = ensureJourneyState(state);
  applyTheme(sj.theme);

  const mascot = getMascotById(sj.mascotId);
  const rank = getRankInfo(sj.xp);
  const displayName = (state.settings?.childName || '').trim() || tr('小六冒險家', 'P6 Explorer');

  const imgEl = document.getElementById('sidebar-mascot-img');
  if (imgEl) {
    imgEl.src = mascot.src;
    imgEl.alt = tr(mascot.labelZh, mascot.labelEn);
  }
  const nameEl = document.getElementById('sidebar-passport-name');
  if (nameEl) nameEl.textContent = displayName;
  const rankEl = document.getElementById('sidebar-passport-rank');
  if (rankEl) rankEl.textContent = `${rank.icon} Lv.${rank.level} ${tr(rank.titleZh, rank.titleEn)}`;
  const xpFill = document.getElementById('sidebar-xp-fill');
  if (xpFill) xpFill.style.width = `${rank.progressPct}%`;
  const xpLabel = document.getElementById('sidebar-xp-label');
  if (xpLabel) {
    xpLabel.textContent = rank.isMax
      ? `${rank.xp} XP · MAX`
      : `${rank.xp} / ${rank.nextThreshold} XP`;
  }
  const topLabel = document.getElementById('topbar-passport-label');
  if (topLabel) topLabel.textContent = `${rank.icon} Lv.${rank.level}`;

  const modal = document.getElementById('passport-modal');
  if (modal && !modal.classList.contains('hidden')) {
    renderPassportModal();
  }
}

export function renderPassportModal() {
  const state = getState();
  if (!state) return;
  const sj = ensureJourneyState(state);
  const todayHK = getHKDateISO();
  const mascot = getMascotById(sj.mascotId);
  const rank = getRankInfo(sj.xp);
  const streak = computeStreakMetrics(state, todayHK);
  const displayName = (state.settings?.childName || '').trim() || tr('小六冒險家', 'P6 Explorer');

  const heroMascot = document.getElementById('passport-hero-mascot');
  if (heroMascot) {
    heroMascot.src = mascot.src;
    heroMascot.alt = tr(mascot.labelZh, mascot.labelEn);
  }
  const heroName = document.getElementById('passport-hero-name');
  if (heroName) heroName.textContent = displayName;
  const heroRank = document.getElementById('passport-hero-rank');
  if (heroRank) heroRank.textContent = `${rank.icon} Lv.${rank.level} ${tr(rank.titleZh, rank.titleEn)}`;
  const heroMotto = document.getElementById('passport-hero-motto');
  if (heroMotto) heroMotto.textContent = `「${tText(sj.motto || DEFAULT_MOTTO)}」`;
  const heroXpFill = document.getElementById('passport-hero-xp-fill');
  if (heroXpFill) heroXpFill.style.width = `${rank.progressPct}%`;
  const heroXpText = document.getElementById('passport-hero-xp-text');
  if (heroXpText) {
    heroXpText.textContent = rank.isMax
      ? tr(`✨ 總計 ${rank.xp} 勇氣星點（已達最高稱號！）`, `✨ ${rank.xp} XP (Max rank reached!)`)
      : tr(`勇氣星點 ${rank.xp} / ${rank.nextThreshold} XP（再 ${rank.xpToNext} XP 升級）`, `${rank.xp} / ${rank.nextThreshold} XP (${rank.xpToNext} to next level)`);
  }

  const statTotal = document.getElementById('passport-stat-total');
  if (statTotal) statTotal.textContent = tr(`${streak.totalDays} 天`, `${streak.totalDays}d`);
  const statStreak = document.getElementById('passport-stat-streak');
  if (statStreak) statStreak.textContent = tr(`${streak.currentStreak} 天`, `${streak.currentStreak}d`);
  const statShields = document.getElementById('passport-stat-shields');
  if (statShields) statShields.textContent = tr(`${streak.shieldsRemaining} / 2 張`, `${streak.shieldsRemaining} / 2`);

  // 14-day dot calendar
  const calEl = document.getElementById('passport-calendar-grid');
  if (calEl) {
    calEl.innerHTML = streak.last14Days.map(day => {
      const label = day.status === 'checked'
        ? tr(`${day.date} 已簽到`, `${day.date} Checked in`)
        : day.status === 'shield'
          ? tr(`${day.date} 休息日保護`, `${day.date} Rest Shield`)
          : tr(`${day.date} 未簽到`, `${day.date} No check-in`);
      return `
        <div class="passport-day-dot is-${day.status}${day.isToday ? ' is-today' : ''}" title="${escapeHtml(label)}">
          <span class="passport-day-emoji" aria-hidden="true">${day.moodEmoji || '·'}</span>
          <span class="passport-day-num">${day.dayNum}</span>
        </div>
      `;
    }).join('');
  }

  // 10 badges wall
  const unlockedSet = new Set(sj.unlockedBadges || []);
  const badgeCountEl = document.getElementById('passport-badges-count');
  if (badgeCountEl) {
    badgeCountEl.textContent = tr(`${unlockedSet.size} / ${BADGES.length} 枚`, `${unlockedSet.size} / ${BADGES.length}`);
  }
  const badgesEl = document.getElementById('passport-badges-grid');
  if (badgesEl) {
    badgesEl.innerHTML = BADGES.map(b => {
      const unlocked = unlockedSet.has(b.id);
      return `
        <div class="passport-badge-card${unlocked ? ' is-unlocked' : ' is-locked'}">
          <div class="passport-badge-icon" aria-hidden="true">${b.icon}</div>
          <div class="passport-badge-copy">
            <div class="passport-badge-title">${escapeHtml(tr(b.titleZh, b.titleEn))}</div>
            <div class="passport-badge-desc">${escapeHtml(tr(b.descZh, b.descEn))}</div>
          </div>
          <span class="badge ${unlocked ? 'badge-mint' : 'badge-sky'} passport-badge-status">${escapeHtml(unlocked ? tr('已解鎖', 'Unlocked') : '+25 XP')}</span>
        </div>
      `;
    }).join('');
  }

  // Sync edit form visibility and pickers
  const editPanel = document.getElementById('passport-edit-form');
  if (editPanel) {
    editPanel.classList.toggle('hidden', !passportEditOpen);
  }
}

function hydratePassportEditForm() {
  const state = getState();
  const sj = ensureJourneyState(state);
  const nameInput = document.getElementById('passport-edit-name');
  const mottoInput = document.getElementById('passport-edit-motto');
  if (nameInput) nameInput.value = state.settings?.childName || '';
  if (mottoInput) mottoInput.value = sj.motto || DEFAULT_MOTTO;

  const mascotWrap = document.getElementById('passport-edit-mascots');
  if (mascotWrap) {
    mascotWrap.innerHTML = MASCOTS.map(m => `
      <button type="button" class="mascot-pick-btn${sj.mascotId === m.id ? ' active' : ''}" data-mascot-id="${m.id}" aria-pressed="${sj.mascotId === m.id}">
        <img src="${m.src}" alt="${escapeHtml(tr(m.labelZh, m.labelEn))}">
        <span>${escapeHtml(tr(m.labelZh, m.labelEn))}</span>
      </button>
    `).join('');
    mascotWrap.querySelectorAll('.mascot-pick-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        mascotWrap.querySelectorAll('.mascot-pick-btn').forEach(b => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
      });
    });
  }

  const themeWrap = document.getElementById('passport-edit-themes');
  if (themeWrap) {
    themeWrap.innerHTML = THEMES.map(t => `
      <button type="button" class="theme-pick-btn${sj.theme === t.id ? ' active' : ''}" data-theme-id="${t.id}" aria-pressed="${sj.theme === t.id}">
        <span class="theme-swatch" style="background:${t.swatch};" aria-hidden="true"></span>
        <span>${escapeHtml(tr(t.labelZh, t.labelEn))}</span>
      </button>
    `).join('');
    themeWrap.querySelectorAll('.theme-pick-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        themeWrap.querySelectorAll('.theme-pick-btn').forEach(b => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        applyTheme(btn.dataset.themeId);
      });
    });
  }
}

export function openPassportModal(openEdit = false) {
  passportEditOpen = Boolean(openEdit);
  hydratePassportEditForm();
  renderPassportModal();
  openModal('passport-modal');
}

export function setupPassport() {
  const sj = ensureJourneyState(getState());
  if (sj) applyTheme(sj.theme);

  document.getElementById('btn-open-passport-sidebar')?.addEventListener('click', () => openPassportModal(false));
  document.getElementById('btn-open-passport-topbar')?.addEventListener('click', () => openPassportModal(false));

  document.getElementById('btn-toggle-passport-edit')?.addEventListener('click', () => {
    passportEditOpen = !passportEditOpen;
    if (passportEditOpen) hydratePassportEditForm();
    document.getElementById('passport-edit-form')?.classList.toggle('hidden', !passportEditOpen);
  });

  document.getElementById('btn-cancel-passport-edit')?.addEventListener('click', () => {
    passportEditOpen = false;
    const curSj = ensureJourneyState(getState());
    if (curSj) applyTheme(curSj.theme);
    document.getElementById('passport-edit-form')?.classList.add('hidden');
  });

  document.getElementById('passport-edit-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const childName = document.getElementById('passport-edit-name')?.value || '';
    const motto = document.getElementById('passport-edit-motto')?.value || '';
    const mascotId = document.querySelector('#passport-edit-mascots .mascot-pick-btn.active')?.dataset.mascotId || 'pair';
    const theme = document.querySelector('#passport-edit-themes .theme-pick-btn.active')?.dataset.themeId || 'classic-blue';

    savePassportProfile({ childName, mascotId, motto, theme, onboardingDone: true });
    passportEditOpen = false;
    renderPassportModal();
    showToast(tr('🏅 已更新我的升中護照！', '🏅 S1 Passport updated!'));
  });

  // Restore saved theme if user closes modal without saving after previewing a swatch
  document.querySelectorAll('[data-close-modal="passport-modal"]').forEach(btn => {
    btn.addEventListener('click', () => {
      passportEditOpen = false;
      const curSj = ensureJourneyState(getState());
      if (curSj) applyTheme(curSj.theme);
    });
  });

  document.getElementById('passport-modal')?.addEventListener('click', e => {
    if (e.target.id === 'passport-modal') {
      passportEditOpen = false;
      const curSj = ensureJourneyState(getState());
      if (curSj) applyTheme(curSj.theme);
    }
  });

  on('modal:closed', modalId => {
    if (modalId === 'passport-modal') {
      passportEditOpen = false;
      const curSj = ensureJourneyState(getState());
      if (curSj) applyTheme(curSj.theme);
    }
  });
  on('views:rendered', renderPassportChrome);
  on('passport:changed', renderPassportChrome);
  renderPassportChrome();
}

export { BADGE_MAP };
