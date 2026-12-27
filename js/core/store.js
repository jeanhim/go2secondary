/* ==========================================================================
   Core Store — Persistent localStorage State, Seed Datasets & Global Summaries
   ========================================================================== */

import { getDateOffsetISO, fetchJsonSafe } from './utils.js';
import {
  DEFAULT_INTRO_TEMPLATES,
  DEFAULT_HIGHLIGHTS,
  DEFAULT_MILESTONES,
  DEFAULT_CHECKLIST,
  DEFAULT_WISHES,
  FALLBACK_DATA
} from './fallback-data.js';
import { showToast } from './ui-primitives.js';
import { initLocaleFromCache, normalizeLocale, setLocaleState, tr } from './i18n.js';

export const STORAGE_KEY = 'go2secondary_state_v1';
export const SCHOOLS_SEED_VERSION = 1;
export const BOOKS_SEED_VERSION = 2;
const SCHOOLS_SEED_V3_IDS = new Set();

let seedData = null;
let state = null;

export function getState() {
  return state;
}

export function getSeedData() {
  return seedData;
}

export function createDefaultState(loadedSeed) {
  return {
    version: 1,
    schoolsSeedVersion: 1,
    booksSeedVersion: BOOKS_SEED_VERSION,
    settings: {
      pinEnabled: false, // Unlocked by default on first open per confirmed user plan
      pin: '2026',
      childName: '',
      primarySchool: '',
      locale: 'zh-Hant',
      lastBackupAt: '',
      firstActivityAt: '',
      backupReminderDismissedAt: ''
    },
    dashboard: {
      targetEvent: '下一場模擬 / 正式升中面試',
      targetDate: getDateOffsetISO(30),
      milestones: structuredClone(DEFAULT_MILESTONES),
      checklist: structuredClone(DEFAULT_CHECKLIST),
      dailyQa: {
        completedByDate: {},
        loggedAchievementDates: []
      },
      teacherNote: {
        author: '班主任／輔導老師',
        message: '記住保持真誠微笑、放慢語速，把你最真實的成長故事自然分享出來就已經很棒！',
        updatedAt: ''
      },
      sprintCheckedIds: []
    },
    practicedQuestionIds: [],
    practicedReadingIds: [],
    practiceRubrics: [],
    selfIntro: {
      zh1: DEFAULT_INTRO_TEMPLATES.zh1,
      zh2: DEFAULT_INTRO_TEMPLATES.zh2,
      en1: DEFAULT_INTRO_TEMPLATES.en1,
      en2: DEFAULT_INTRO_TEMPLATES.en2,
      highlights: structuredClone(DEFAULT_HIGHLIGHTS),
      checkedModules: [],
      portfolio: [
        { id: 'pf-cover', checked: false, note: '' },
        { id: 'pf-academic', checked: false, note: '' },
        { id: 'pf-service', checked: false, note: '' },
        { id: 'pf-awards', checked: false, note: '' },
        { id: 'pf-community', checked: false, note: '' }
      ]
    },
    schools: structuredClone(loadedSeed.schools.schools || []),
    prep: {
      readNewsIds: [],
      topicNotes: {},
      customTopics: [],
      books: structuredClone(loadedSeed.prep.books || []),
      readingProfile: {
        favoriteTypes: '',
        readingHabits: ''
      }
    },
    customQuotes: [],
    encouragementCollection: {
      favoriteIds: [],
      seenIds: [],
      snapshots: {}
    },
    achievements: [
      {
        id: 'ach-welcome',
        date: getDateOffsetISO(0),
        tag: '克服緊張完成練習',
        stars: '⭐⭐⭐',
        note: '正式啟動《升中面試親子協作平台》，和爸爸媽媽一起踏出第一步！'
      }
    ],
    wishingWell: {
      googleFormUrl: '',
      googleFormNote: '',
      wishes: DEFAULT_WISHES.map(w => ({
        ...w,
        createdAt: getDateOffsetISO(0)
      }))
    },
    studentJourney: {
      onboardingDone: false,
      mascotId: 'pair',
      motto: '每天進步一點點，用微笑迎接新挑戰！',
      theme: 'classic-blue',
      xp: 0,
      checkIns: {},
      shieldUsedDates: [],
      unlockedBadges: [],
      cardCollapsedDate: ''
    }
  };
}

export function mergeWithDefaults(parsed, defaults) {
  const merged = structuredClone(defaults);
  if (!parsed || typeof parsed !== 'object') return merged;

  if (parsed.settings && typeof parsed.settings === 'object') {
    merged.settings.pinEnabled = Boolean(parsed.settings.pinEnabled);
    if (/^\d{4}$/.test(String(parsed.settings.pin || ''))) {
      merged.settings.pin = String(parsed.settings.pin);
    }
    if (typeof parsed.settings.childName === 'string') {
      merged.settings.childName = parsed.settings.childName;
    }
    if (typeof parsed.settings.primarySchool === 'string') {
      merged.settings.primarySchool = parsed.settings.primarySchool;
    }
    if (typeof parsed.settings.locale === 'string') {
      merged.settings.locale = normalizeLocale(parsed.settings.locale);
    }
    ['lastBackupAt', 'firstActivityAt', 'backupReminderDismissedAt'].forEach(key => {
      if (typeof parsed.settings[key] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.settings[key].trim())) {
        merged.settings[key] = parsed.settings[key].trim();
      }
    });
  }

  if (parsed.dashboard && typeof parsed.dashboard === 'object') {
    if (typeof parsed.dashboard.targetEvent === 'string' && parsed.dashboard.targetEvent.trim()) {
      merged.dashboard.targetEvent = parsed.dashboard.targetEvent;
    }
    if (typeof parsed.dashboard.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.dashboard.targetDate)) {
      merged.dashboard.targetDate = parsed.dashboard.targetDate;
    }
    if (Array.isArray(parsed.dashboard.milestones)) {
      merged.dashboard.milestones = parsed.dashboard.milestones;
    }
    if (Array.isArray(parsed.dashboard.checklist)) {
      merged.dashboard.checklist = parsed.dashboard.checklist;
    }
    if (parsed.dashboard.dailyQa && typeof parsed.dashboard.dailyQa === 'object') {
      const rawByDate = parsed.dashboard.dailyQa.completedByDate;
      if (rawByDate && typeof rawByDate === 'object' && !Array.isArray(rawByDate)) {
        const cleanByDate = {};
        Object.entries(rawByDate).forEach(([dateKey, ids]) => {
          if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && Array.isArray(ids)) {
            const uniqueIds = [...new Set(ids.filter(id => typeof id === 'string' && id.trim()))];
            if (uniqueIds.length > 0) {
              cleanByDate[dateKey] = uniqueIds;
            }
          }
        });
        merged.dashboard.dailyQa.completedByDate = cleanByDate;
      }
      if (Array.isArray(parsed.dashboard.dailyQa.loggedAchievementDates)) {
        merged.dashboard.dailyQa.loggedAchievementDates = [
          ...new Set(
            parsed.dashboard.dailyQa.loggedAchievementDates.filter(
              d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
            )
          )
        ];
      }
    }
    if (parsed.dashboard.teacherNote && typeof parsed.dashboard.teacherNote === 'object') {
      const tn = parsed.dashboard.teacherNote;
      if (typeof tn.author === 'string') {
        merged.dashboard.teacherNote.author = tn.author.trim().slice(0, 30) || merged.dashboard.teacherNote.author;
      }
      if (typeof tn.message === 'string' && tn.message.trim()) {
        merged.dashboard.teacherNote.message = tn.message.trim().slice(0, 240);
      }
      if (typeof tn.updatedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(tn.updatedAt.trim())) {
        merged.dashboard.teacherNote.updatedAt = tn.updatedAt.trim();
      }
    }
    if (Array.isArray(parsed.dashboard.sprintCheckedIds)) {
      const validSprintIds = new Set(['sp-7', 'sp-6', 'sp-5', 'sp-4', 'sp-3', 'sp-2', 'sp-1', 'sp-0']);
      merged.dashboard.sprintCheckedIds = [
        ...new Set(parsed.dashboard.sprintCheckedIds.filter(id => typeof id === 'string' && validSprintIds.has(id)))
      ];
    }
  }

  if (Array.isArray(parsed.practicedQuestionIds)) {
    merged.practicedQuestionIds = parsed.practicedQuestionIds;
  }

  if (Array.isArray(parsed.practicedReadingIds)) {
    merged.practicedReadingIds = [
      ...new Set(
        parsed.practicedReadingIds
          .filter(id => typeof id === 'string' && id.trim())
          .map(id => id.trim())
      )
    ];
  }

  if (parsed.selfIntro && typeof parsed.selfIntro === 'object') {
    ['zh1', 'zh2', 'en1', 'en2'].forEach(k => {
      if (typeof parsed.selfIntro[k] === 'string') {
        merged.selfIntro[k] = parsed.selfIntro[k];
      }
    });
    if (Array.isArray(parsed.selfIntro.highlights) && parsed.selfIntro.highlights.length > 0) {
      merged.selfIntro.highlights = parsed.selfIntro.highlights;
    }
    if (Array.isArray(parsed.selfIntro.checkedModules)) {
      const validKeys = new Set(['basic', 'learning', 'traits', 'goals']);
      merged.selfIntro.checkedModules = [...new Set(
        parsed.selfIntro.checkedModules.filter(k => typeof k === 'string' && validKeys.has(k))
      )];
    }
    if (Array.isArray(parsed.selfIntro.portfolio)) {
      const byId = new Map();
      parsed.selfIntro.portfolio.forEach(item => {
        if (item && typeof item === 'object' && typeof item.id === 'string') {
          byId.set(item.id.trim(), item);
        }
      });
      merged.selfIntro.portfolio = defaults.selfIntro.portfolio.map(defItem => {
        const saved = byId.get(defItem.id);
        if (!saved) return { ...defItem };
        return {
          id: defItem.id,
          checked: Boolean(saved.checked),
          note: typeof saved.note === 'string' ? saved.note.trim().slice(0, 120) : ''
        };
      });
    }
  }

  const prevSeedVersion = Number.isInteger(parsed.schoolsSeedVersion) ? parsed.schoolsSeedVersion : 1;
  if (Array.isArray(parsed.schools)) {
    merged.schools = parsed.schools;
    if (prevSeedVersion < 3 && Array.isArray(defaults.schools)) {
      const existingIds = new Set(merged.schools.map(s => String(s?.id || '').trim()).filter(Boolean));
      const existingNames = new Set(merged.schools.map(s => String(s?.name || '').trim()).filter(Boolean));
      const candidates = prevSeedVersion < 2
        ? defaults.schools
        : defaults.schools.filter(s => SCHOOLS_SEED_V3_IDS.has(String(s?.id || '').trim()));
      candidates.forEach(seedSch => {
        const seedId = String(seedSch?.id || '').trim();
        const seedName = String(seedSch?.name || '').trim();
        if ((!seedId || !existingIds.has(seedId)) && (!seedName || !existingNames.has(seedName))) {
          merged.schools.push(structuredClone(seedSch));
          if (seedId) existingIds.add(seedId);
          if (seedName) existingNames.add(seedName);
        }
      });
    }
    // Backfill newly introduced hard admission fields without overwriting user edits
    if (Array.isArray(defaults.schools)) {
      const seedById = new Map();
      const seedByName = new Map();
      defaults.schools.forEach(s => {
        if (s?.id) seedById.set(String(s.id).trim(), s);
        if (s?.name) seedByName.set(String(s.name).trim(), s);
      });
      const validPriorities = new Set(['dp1', 'dp2', 'wishlist', '']);
      merged.schools = merged.schools.map(s => {
        if (!s || typeof s !== 'object') return s;
        const seedMatch = seedById.get(String(s.id || '').trim()) || seedByName.get(String(s.name || '').trim());
        const next = { ...s };
        next.priority = validPriorities.has(next.priority) ? next.priority : '';
        if (seedMatch) {
          if (prevSeedVersion < 5) {
            ['websiteUrl', 'admissionWeights', 'tuitionNote'].forEach(key => {
              if (typeof seedMatch[key] === 'string' && seedMatch[key].trim()) {
                next[key] = seedMatch[key];
              }
            });
            if (seedMatch.id === 'sch-qc' && typeof next.interviewNotes === 'string' && next.interviewNotes.includes('面試表現佔45%')) {
              next.interviewNotes = seedMatch.interviewNotes;
            }
          }
          ['websiteUrl', 'transport', 'admissionWeights', 'tuitionNote'].forEach(key => {
            if (typeof next[key] !== 'string' || !next[key].trim()) {
              next[key] = typeof seedMatch[key] === 'string' ? seedMatch[key] : '';
            }
          });
        } else {
          ['websiteUrl', 'transport', 'admissionWeights', 'tuitionNote'].forEach(key => {
            if (typeof next[key] !== 'string') next[key] = '';
          });
        }
        return next;
      });
    }
    merged.schoolsSeedVersion = Math.max(prevSeedVersion, SCHOOLS_SEED_VERSION);
  } else {
    merged.schoolsSeedVersion = SCHOOLS_SEED_VERSION;
  }

  const prevBooksSeedVersion = Number.isInteger(parsed.booksSeedVersion) ? parsed.booksSeedVersion : 1;
  if (parsed.prep && typeof parsed.prep === 'object') {
    if (Array.isArray(parsed.prep.readNewsIds)) {
      merged.prep.readNewsIds = parsed.prep.readNewsIds;
    }
    if (parsed.prep.topicNotes && typeof parsed.prep.topicNotes === 'object') {
      merged.prep.topicNotes = parsed.prep.topicNotes;
    }
    if (Array.isArray(parsed.prep.customTopics)) {
      merged.prep.customTopics = parsed.prep.customTopics;
    }
    if (Array.isArray(parsed.prep.books)) {
      merged.prep.books = parsed.prep.books;
      if (prevBooksSeedVersion < BOOKS_SEED_VERSION && Array.isArray(defaults.prep?.books)) {
        const existingBookIds = new Set(merged.prep.books.map(b => String(b?.id || '').trim()).filter(Boolean));
        const existingBookTitles = new Set(merged.prep.books.map(b => String(b?.title || '').trim()).filter(Boolean));
        defaults.prep.books.forEach(seedBook => {
          const seedId = String(seedBook?.id || '').trim();
          const seedTitle = String(seedBook?.title || '').trim();
          if ((!seedId || !existingBookIds.has(seedId)) && (!seedTitle || !existingBookTitles.has(seedTitle))) {
            merged.prep.books.push(structuredClone(seedBook));
            if (seedId) existingBookIds.add(seedId);
            if (seedTitle) existingBookTitles.add(seedTitle);
          }
        });
      }
    }
    if (parsed.prep.readingProfile && typeof parsed.prep.readingProfile === 'object') {
      if (typeof parsed.prep.readingProfile.favoriteTypes === 'string') {
        merged.prep.readingProfile.favoriteTypes = parsed.prep.readingProfile.favoriteTypes;
      }
      if (typeof parsed.prep.readingProfile.readingHabits === 'string') {
        merged.prep.readingProfile.readingHabits = parsed.prep.readingProfile.readingHabits;
      }
    }
  }
  merged.booksSeedVersion = Math.max(prevBooksSeedVersion, BOOKS_SEED_VERSION);

  if (Array.isArray(parsed.customQuotes)) {
    merged.customQuotes = parsed.customQuotes;
  }

  if (parsed.encouragementCollection && typeof parsed.encouragementCollection === 'object') {
    const rawCol = parsed.encouragementCollection;
    const cleanIdList = arr => (Array.isArray(arr)
      ? [...new Set(arr.filter(id => typeof id === 'string' && id.trim()).map(id => id.trim()))]
      : []);
    const favIds = cleanIdList(rawCol.favoriteIds);
    const seenIds = cleanIdList(rawCol.seenIds);
    favIds.forEach(id => {
      if (!seenIds.includes(id)) seenIds.push(id);
    });
    const cleanSnapshots = {};
    if (rawCol.snapshots && typeof rawCol.snapshots === 'object' && !Array.isArray(rawCol.snapshots)) {
      Object.entries(rawCol.snapshots).forEach(([key, val]) => {
        const cleanKey = typeof key === 'string' ? key.trim() : '';
        if (!cleanKey || !val || typeof val !== 'object' || Array.isArray(val)) return;
        const message = typeof val.message === 'string' ? val.message : '';
        if (!message.trim()) return;
        cleanSnapshots[cleanKey] = {
          id: typeof val.id === 'string' && val.id.trim() ? val.id.trim() : cleanKey,
          author: typeof val.author === 'string' ? val.author : '老師',
          tag: typeof val.tag === 'string' ? val.tag : '老師的打氣',
          message,
          illustration: typeof val.illustration === 'string' ? val.illustration : '',
          illustrationAlt: typeof val.illustrationAlt === 'string' ? val.illustrationAlt : ''
        };
      });
    }
    merged.encouragementCollection = {
      favoriteIds: favIds,
      seenIds,
      snapshots: cleanSnapshots
    };
  }

  if (Array.isArray(parsed.achievements)) {
    merged.achievements = parsed.achievements;
  }

  if (parsed.wishingWell && typeof parsed.wishingWell === 'object') {
    if (typeof parsed.wishingWell.googleFormUrl === 'string') {
      merged.wishingWell.googleFormUrl = parsed.wishingWell.googleFormUrl.trim().slice(0, 500);
    }
    if (typeof parsed.wishingWell.googleFormNote === 'string') {
      merged.wishingWell.googleFormNote = parsed.wishingWell.googleFormNote.trim().slice(0, 300);
    }
  }
  if (parsed.wishingWell && typeof parsed.wishingWell === 'object' && Array.isArray(parsed.wishingWell.wishes)) {
    const cleanWishes = [];
    parsed.wishingWell.wishes.forEach((item, idx) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return;
      const content = typeof item.content === 'string' ? item.content.trim().slice(0, 600) : '';
      if (!content) return;
      const id = typeof item.id === 'string' && item.id.trim()
        ? item.id.trim()
        : `wish-migrated-${Date.now()}-${idx}`;
      const category = item.category === 'admin_info' ? 'admin_info' : 'prayer_school';
      const submode = category === 'admin_info' && item.submode === 'interview_report'
        ? 'interview_report'
        : '';
      const author = typeof item.author === 'string' && item.author.trim()
        ? item.author.trim().slice(0, 24)
        : '匿名同學';
      const targetSchool = typeof item.targetSchool === 'string'
        ? item.targetSchool.trim().slice(0, 60)
        : '';
      const infoTopic = typeof item.infoTopic === 'string'
        ? item.infoTopic.trim().slice(0, 40)
        : '';
      const amenCount = Math.max(0, Math.floor(Number(item.amenCount) || 0));
      const status = item.status === 'fulfilled' ? 'fulfilled' : 'open';
      const createdAt = typeof item.createdAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.createdAt)
        ? item.createdAt
        : getDateOffsetISO(0);
      const submittedToAdminAt = typeof item.submittedToAdminAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.submittedToAdminAt)
        ? item.submittedToAdminAt
        : '';
      let interviewMeta = null;
      if (submode === 'interview_report' && item.interviewMeta && typeof item.interviewMeta === 'object' && !Array.isArray(item.interviewMeta)) {
        const rawMeta = item.interviewMeta;
        const cleanStrArray = (arr, maxLen, maxItems) => (Array.isArray(arr)
          ? [...new Set(arr.filter(v => typeof v === 'string' && v.trim()).map(v => v.trim().slice(0, maxLen)))].slice(0, maxItems)
          : []);
        interviewMeta = {
          interviewDate: typeof rawMeta.interviewDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawMeta.interviewDate)
            ? rawMeta.interviewDate
            : '',
          formats: cleanStrArray(rawMeta.formats, 24, 8),
          languages: cleanStrArray(rawMeta.languages, 16, 5),
          tips: typeof rawMeta.tips === 'string' ? rawMeta.tips.trim().slice(0, 240) : ''
        };
      }
      const achievementLogged = Boolean(item.achievementLogged);
      cleanWishes.push({
        id,
        category,
        submode,
        author,
        targetSchool,
        infoTopic,
        content,
        amenCount,
        status,
        createdAt,
        submittedToAdminAt,
        interviewMeta,
        achievementLogged
      });
    });
    merged.wishingWell = { wishes: cleanWishes };
  }

  if (Array.isArray(parsed.practiceRubrics)) {
    const dims = ['posture', 'voice', 'structure', 'sincerity', 'timing'];
    const validEvaluators = new Set(['self', 'teacher', 'parent']);
    const clampStar = v => Math.max(1, Math.min(5, Math.round(Number(v) || 4)));
    merged.practiceRubrics = parsed.practiceRubrics
      .filter(r => r && typeof r === 'object' && !Array.isArray(r))
      .slice(0, 50)
      .map((r, idx) => {
        const scores = {};
        let total = 0;
        dims.forEach(d => {
          const val = clampStar(r.scores?.[d]);
          scores[d] = val;
          total += val;
        });
        return {
          id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `rub-${Date.now()}-${idx}`,
          date: typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : getDateOffsetISO(0),
          evaluator: validEvaluators.has(r.evaluator) ? r.evaluator : 'self',
          context: typeof r.context === 'string' ? r.context.trim().slice(0, 80) : '',
          scores,
          total,
          note: typeof r.note === 'string' ? r.note.trim().slice(0, 200) : '',
          syncedToWall: Boolean(r.syncedToWall)
        };
      });
  }

  const VALID_MASCOTS = new Set(['pair', 'boy-wave', 'girl-wave', 'girl-jump']);
  const VALID_THEMES = new Set(['classic-blue', 'mint-forest', 'peach-sun', 'starry-lavender']);
  const VALID_MOODS = new Set(['confident', 'calm', 'nervous', 'tired', 'sprint']);
  const VALID_ACTIVITIES = new Set(['daily-qa', 'qbank', 'reading', 'news', 'gacha', 'breath', 'practice']);
  const VALID_BADGES = new Set([
    'first-checkin',
    'streak-3',
    'streak-7',
    'mood-explorer',
    'perfect-day',
    'daily-qa-fan',
    'qbank-scholar',
    'reading-star',
    'news-owl',
    'brave-mock'
  ]);
  const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  if (parsed.studentJourney && typeof parsed.studentJourney === 'object') {
    const sj = parsed.studentJourney;
    merged.studentJourney.onboardingDone = Boolean(sj.onboardingDone);
    if (typeof sj.mascotId === 'string' && VALID_MASCOTS.has(sj.mascotId)) {
      merged.studentJourney.mascotId = sj.mascotId;
    }
    if (typeof sj.motto === 'string' && sj.motto.trim()) {
      merged.studentJourney.motto = sj.motto.trim().slice(0, 60);
    }
    if (typeof sj.theme === 'string' && VALID_THEMES.has(sj.theme)) {
      merged.studentJourney.theme = sj.theme;
    }
    if (Number.isFinite(Number(sj.xp)) && Number(sj.xp) >= 0) {
      merged.studentJourney.xp = Math.floor(Number(sj.xp));
    }
    if (sj.checkIns && typeof sj.checkIns === 'object' && !Array.isArray(sj.checkIns)) {
      const cleanCheckIns = {};
      const dateKeys = Object.keys(sj.checkIns)
        .filter(d => ISO_DATE_RE.test(d))
        .sort()
        .slice(-120);
      dateKeys.forEach(dateKey => {
        const raw = sj.checkIns[dateKey];
        if (!raw || typeof raw !== 'object') return;
        const mood = typeof raw.mood === 'string' && VALID_MOODS.has(raw.mood) ? raw.mood : '';
        const activities = Array.isArray(raw.activities)
          ? [...new Set(raw.activities.filter(a => typeof a === 'string' && VALID_ACTIVITIES.has(a)))]
          : [];
        cleanCheckIns[dateKey] = {
          mood,
          activities,
          xpMoodAwarded: Boolean(raw.xpMoodAwarded),
          xpPracticeAwarded: Boolean(raw.xpPracticeAwarded),
          xpBalanceAwarded: Boolean(raw.xpBalanceAwarded),
          bonusClaimed: Boolean(raw.bonusClaimed)
        };
      });
      merged.studentJourney.checkIns = cleanCheckIns;
    }
    if (Array.isArray(sj.shieldUsedDates)) {
      merged.studentJourney.shieldUsedDates = [
        ...new Set(sj.shieldUsedDates.filter(d => typeof d === 'string' && ISO_DATE_RE.test(d)))
      ].sort().slice(-120);
    }
    if (Array.isArray(sj.unlockedBadges)) {
      merged.studentJourney.unlockedBadges = [
        ...new Set(sj.unlockedBadges.filter(id => typeof id === 'string' && VALID_BADGES.has(id)))
      ];
    }
    if (typeof sj.cardCollapsedDate === 'string' && ISO_DATE_RE.test(sj.cardCollapsedDate)) {
      merged.studentJourney.cardCollapsedDate = sj.cardCollapsedDate;
    }
  } else if (merged.settings.childName.trim()) {
    // Returning users who already filled their name skip the first-time onboarding card
    merged.studentJourney.onboardingDone = true;
  }

  return merged;
}

export function loadStateFromStorage() {
  const defaults = createDefaultState(seedData);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const merged = mergeWithDefaults(parsed, defaults);
    const prevSchoolsVer = Number.isInteger(parsed?.schoolsSeedVersion) ? parsed.schoolsSeedVersion : 1;
    const prevBooksVer = Number.isInteger(parsed?.booksSeedVersion) ? parsed.booksSeedVersion : 1;
    if (prevSchoolsVer < SCHOOLS_SEED_VERSION || prevBooksVer < BOOKS_SEED_VERSION) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      } catch (writeErr) {
        console.warn('Could not persist migrated state:', writeErr);
      }
    }
    return merged;
  } catch (err) {
    console.warn('Could not parse localStorage state, falling back to defaults:', err);
    return defaults;
  }
}

export function updateSidebarSummary() {
  if (!state) return;
  const qEl = document.getElementById('sidebar-practiced-count');
  const sEl = document.getElementById('sidebar-schools-count');
  const wEl = document.getElementById('sidebar-wins-count');
  if (qEl) qEl.textContent = String(state.practicedQuestionIds.length);
  if (sEl) sEl.textContent = String(state.schools.length);
  if (wEl) wEl.textContent = String(state.achievements.length);
}

export function updateGreetingHeader() {
  if (!state) return;
  const el = document.getElementById('greeting-subtitle');
  if (!el) return;
  const name = (state.settings.childName || '').trim();
  const school = (state.settings.primarySchool || '').trim();
  const schoolSuffix = school ? `（${school}）` : '';
  const schoolSuffixEn = school ? ` (${school})` : '';
  if (name) {
    el.textContent = tr(
      `${name}${schoolSuffix}加油！陪伴你走過小六每一步，自信迎接中學新旅程`,
      `Go ${name}${schoolSuffixEn}! Every P6 step builds confidence for secondary school.`
    );
  } else if (school) {
    el.textContent = tr(
      `陪伴${school}小六每一步成長，用微笑與自信迎接中學新旅程`,
      `Walking beside every P6 step at ${school} — smile and welcome secondary school!`
    );
  } else {
    el.textContent = tr(
      '陪伴小六每一步成長，用微笑與自信迎接中學新旅程',
      'Walking beside every P6 step — smile and welcome secondary school with confidence'
    );
  }
}

export function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    updateSidebarSummary();
  } catch (err) {
    console.error('Failed to save to localStorage:', err);
    showToast(tr(
      '本機儲存空間已滿或受限，請使用下方「匯出備份」保留資料。',
      'Local storage is full or restricted. Use "Export Data" below to keep a backup.'
    ));
  }
}

export function replaceState(parsedData) {
  state = mergeWithDefaults(parsedData, createDefaultState(seedData));
  setLocaleState(state.settings.locale);
  saveState();
}

export function resetState() {
  localStorage.removeItem(STORAGE_KEY);
  state = createDefaultState(seedData);
  setLocaleState(state.settings.locale);
  saveState();
}

export async function loadInitialCoreData() {
  try {
    const [questions, schools, prep, encouragements] = await Promise.all([
      fetchJsonSafe('./data/questions.json'),
      fetchJsonSafe('./data/schools.json'),
      fetchJsonSafe('./data/prep.json'),
      fetchJsonSafe('./data/encouragements.json')
    ]);
    seedData = { questions, schools, prep, encouragements };
  } catch (err) {
    console.info('Fetch failed (likely file:// mode), activating built-in seed data.', err);
    seedData = structuredClone(FALLBACK_DATA);
    const banner = document.getElementById('offline-fallback-banner');
    if (banner) banner.classList.remove('hidden');
  }

  state = loadStateFromStorage();
  // If user previously switched locale via cache before state had it saved, honour cache
  const hasSavedLocale = (() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return Boolean(parsed?.settings?.locale);
    } catch {
      return false;
    }
  })();
  if (!hasSavedLocale) {
    state.settings.locale = initLocaleFromCache();
  } else {
    setLocaleState(state.settings.locale);
  }
}
