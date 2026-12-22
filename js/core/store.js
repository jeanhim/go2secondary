/* ==========================================================================
   Core Store — Persistent localStorage State, Seed Datasets & Global Summaries
   ========================================================================== */

import { getDateOffsetISO, fetchJsonSafe } from './utils.js';
import {
  DEFAULT_INTRO_TEMPLATES,
  DEFAULT_HIGHLIGHTS,
  DEFAULT_MILESTONES,
  DEFAULT_CHECKLIST,
  FALLBACK_DATA
} from './fallback-data.js';
import { showToast } from './ui-primitives.js';

export const STORAGE_KEY = 'go2secondary_state_v1';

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
    settings: {
      pinEnabled: false, // Unlocked by default on first open per confirmed user plan
      pin: '2026',
      childName: '',
      primarySchool: ''
    },
    dashboard: {
      targetEvent: '下一場模擬 / 正式升中面試',
      targetDate: getDateOffsetISO(30),
      milestones: structuredClone(DEFAULT_MILESTONES),
      checklist: structuredClone(DEFAULT_CHECKLIST),
      dailyQa: {
        completedByDate: {},
        loggedAchievementDates: []
      }
    },
    practicedQuestionIds: [],
    selfIntro: {
      zh1: DEFAULT_INTRO_TEMPLATES.zh1,
      zh2: DEFAULT_INTRO_TEMPLATES.zh2,
      en1: DEFAULT_INTRO_TEMPLATES.en1,
      en2: DEFAULT_INTRO_TEMPLATES.en2,
      highlights: structuredClone(DEFAULT_HIGHLIGHTS),
      checkedModules: []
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
    achievements: [
      {
        id: 'ach-welcome',
        date: getDateOffsetISO(0),
        tag: '克服緊張完成練習',
        stars: '⭐⭐⭐',
        note: '正式啟動《升中面試親子協作平台》，和爸爸媽媽一起踏出第一步！'
      }
    ]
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
  }

  if (Array.isArray(parsed.practicedQuestionIds)) {
    merged.practicedQuestionIds = parsed.practicedQuestionIds;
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
  }

  if (Array.isArray(parsed.schools)) {
    merged.schools = parsed.schools;
  }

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

  if (Array.isArray(parsed.customQuotes)) {
    merged.customQuotes = parsed.customQuotes;
  }

  if (Array.isArray(parsed.achievements)) {
    merged.achievements = parsed.achievements;
  }

  return merged;
}

export function loadStateFromStorage() {
  const defaults = createDefaultState(seedData);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return mergeWithDefaults(parsed, defaults);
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
  if (name) {
    el.textContent = `${name}${schoolSuffix}加油！陪伴你走過小六每一步，自信迎接中學新旅程`;
  } else if (school) {
    el.textContent = `陪伴${school}小六每一步成長，用微笑與自信迎接中學新旅程`;
  } else {
    el.textContent = '陪伴小六每一步成長，用微笑與自信迎接中學新旅程';
  }
}

export function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    updateSidebarSummary();
  } catch (err) {
    console.error('Failed to save to localStorage:', err);
    showToast('本機儲存空間已滿或受限，請使用下方「匯出備份」保留資料。');
  }
}

export function replaceState(parsedData) {
  state = mergeWithDefaults(parsedData, createDefaultState(seedData));
  saveState();
}

export function resetState() {
  localStorage.removeItem(STORAGE_KEY);
  state = createDefaultState(seedData);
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
}
