/* ==========================================================================
   Tab 5 — Thrice-Daily News & Monthly Archive Loader Service (Agent 05)
   ========================================================================== */

import { shiftDateISO, fetchJsonSafe } from '../core/utils.js';
import { FALLBACK_DAILY_NEWS } from './prep-news-fallback.js';

export const DAILY_UPDATE_SLOTS = ['00:00', '08:00', '16:00'];

let dailyNewsData = null;
let lastKnownHKActiveEditionId = '';
const dailyNewsArchiveCache = new Map();
const loadedArchivedEditions = new Map();

export function makeClientEditionId(date, slot) {
  return `${date}-${String(slot || '00:00').replace(':', '')}`;
}

export function makeClientReleaseAtHKT(date, slot) {
  return `${date}T${slot || '00:00'}:00+08:00`;
}

export function getHKTimeInfo(now = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  const parts = {};
  formatter.formatToParts(now).forEach(p => {
    if (p.type !== 'literal') parts[p.type] = p.value;
  });
  const hour = Number(parts.hour) % 24;
  const minute = Number(parts.minute) || 0;
  const second = Number(parts.second) || 0;
  const todayHK = `${parts.year}-${parts.month}-${parts.day}`;

  const activeSlot = hour < 8 ? '00:00' : hour < 16 ? '08:00' : '16:00';
  const activeEditionId = makeClientEditionId(todayHK, activeSlot);
  const activeReleaseAtHKT = makeClientReleaseAtHKT(todayHK, activeSlot);

  const nextSlot = hour < 8 ? '08:00' : hour < 16 ? '16:00' : '00:00';
  const isNextSlotTomorrow = hour >= 16;
  const nextSlotDate = isNextSlotTomorrow ? shiftDateISO(todayHK, 1) : todayHK;
  const nextReleaseEpoch = new Date(`${nextSlotDate}T${nextSlot}:00+08:00`).getTime();
  const msUntilNextSlot = Math.max(0, nextReleaseEpoch - now.getTime());
  const totalMinutes = Math.max(1, Math.ceil(msUntilNextSlot / 60000));
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const countdownText = hrs > 0 ? `${hrs} 小時 ${mins} 分鐘` : `${mins} 分鐘`;

  return {
    todayHK,
    hour,
    minute,
    second,
    activeSlot,
    activeEditionId,
    activeReleaseAtHKT,
    nextSlot,
    nextSlotDate,
    isNextSlotTomorrow,
    msUntilNextSlot,
    countdownText
  };
}

export function normalizeClientEdition(ed) {
  if (!ed || !ed.date) return null;
  const slot = ed.slot || ed.releaseTimeHKT || '06:00';
  const id = ed.id || makeClientEditionId(ed.date, slot);
  const releaseAtHKT = ed.releaseAtHKT || makeClientReleaseAtHKT(ed.date, slot);
  const rawRegions = ed.regions && typeof ed.regions === 'object' ? ed.regions : {};
  return {
    ...ed,
    id,
    date: ed.date,
    slot,
    releaseTimeHKT: slot,
    releaseAtHKT,
    regions: {
      hk: Array.isArray(rawRegions.hk) ? rawRegions.hk : [],
      china: Array.isArray(rawRegions.china) ? rawRegions.china : [],
      world: Array.isArray(rawRegions.world) ? rawRegions.world : [],
      ai: Array.isArray(rawRegions.ai) ? rawRegions.ai : []
    }
  };
}

export function getReleasedHotEditions(hkInfo = getHKTimeInfo()) {
  const raw = (dailyNewsData && Array.isArray(dailyNewsData.editions)) ? dailyNewsData.editions : [];
  const sorted = raw
    .map(normalizeClientEdition)
    .filter(Boolean)
    .sort((a, b) => String(b.releaseAtHKT).localeCompare(String(a.releaseAtHKT)));
  const released = sorted.filter(ed => ed.releaseAtHKT <= hkInfo.activeReleaseAtHKT);
  return released.length > 0 ? released : sorted;
}

export function getReleasedArchiveIndex(hkInfo = getHKTimeInfo()) {
  const hotIds = new Set(getReleasedHotEditions(hkInfo).map(ed => ed.id));
  const raw = (dailyNewsData && Array.isArray(dailyNewsData.archiveIndex)) ? dailyNewsData.archiveIndex : [];
  return raw
    .filter(entry => entry && entry.date && entry.file)
    .map(entry => {
      const slot = entry.slot || entry.releaseTimeHKT || '00:00';
      const id = entry.id || makeClientEditionId(entry.date, slot);
      const releaseAtHKT = entry.releaseAtHKT || makeClientReleaseAtHKT(entry.date, slot);
      return { ...entry, id, slot, releaseTimeHKT: slot, releaseAtHKT };
    })
    .filter(entry => !hotIds.has(entry.id) && entry.releaseAtHKT <= hkInfo.activeReleaseAtHKT)
    .sort((a, b) => String(b.releaseAtHKT).localeCompare(String(a.releaseAtHKT)));
}

export async function ensureEditionLoaded(editionId) {
  if (!editionId) return null;
  const hotMatch = getReleasedHotEditions().find(ed => ed.id === editionId);
  if (hotMatch) return hotMatch;
  if (loadedArchivedEditions.has(editionId)) {
    return loadedArchivedEditions.get(editionId);
  }

  const rawIndex = (dailyNewsData && Array.isArray(dailyNewsData.archiveIndex)) ? dailyNewsData.archiveIndex : [];
  const entry = rawIndex.find(item => item && item.id === editionId);
  if (!entry || !entry.file) return null;

  let archiveEds = dailyNewsArchiveCache.get(entry.file);
  if (!archiveEds) {
    try {
      const payload = await fetchJsonSafe(`./${entry.file}?v=${encodeURIComponent(entry.id)}`);
      const list = payload && Array.isArray(payload.editions)
        ? payload.editions.map(normalizeClientEdition).filter(Boolean)
        : [];
      archiveEds = list;
      dailyNewsArchiveCache.set(entry.file, archiveEds);
      archiveEds.forEach(ed => {
        if (ed && ed.id) loadedArchivedEditions.set(ed.id, ed);
      });
    } catch (err) {
      console.warn('Could not load monthly news archive:', entry.file, err);
      return null;
    }
  }
  return loadedArchivedEditions.get(editionId) || archiveEds.find(ed => ed.id === editionId) || null;
}

export async function loadDailyNewsData({ bustCache = false } = {}) {
  const hkInfo = getHKTimeInfo();
  const cacheSuffix = bustCache
    ? `?v=${Date.now()}`
    : `?v=${encodeURIComponent(hkInfo.activeEditionId)}-${hkInfo.minute}`;
  if (bustCache) {
    dailyNewsArchiveCache.clear();
    loadedArchivedEditions.clear();
  }
  try {
    const data = await fetchJsonSafe(`./data/daily-news.json${cacheSuffix}`);
    if (!data || !Array.isArray(data.editions) || data.editions.length === 0) {
      throw new Error('Invalid daily-news.json payload');
    }
    dailyNewsData = data;
  } catch (err) {
    console.warn('Could not load data/daily-news.json, using built-in daily news fallback:', err);
    const fallback = structuredClone(FALLBACK_DAILY_NEWS);
    if (fallback.editions?.[0]) {
      fallback.editions[0].date = hkInfo.todayHK;
      fallback.editions[0].slot = hkInfo.activeSlot;
      fallback.editions[0].releaseTimeHKT = hkInfo.activeSlot;
      fallback.editions[0].id = hkInfo.activeEditionId;
      fallback.editions[0].releaseAtHKT = hkInfo.activeReleaseAtHKT;
    }
    dailyNewsData = fallback;
  }

  lastKnownHKActiveEditionId = hkInfo.activeEditionId;
  return {
    hkInfo,
    releasedHot: getReleasedHotEditions(hkInfo),
    releasedArch: getReleasedArchiveIndex(hkInfo)
  };
}

export function getLoadedArchivedEdition(editionId) {
  return loadedArchivedEditions.get(editionId);
}

export function getLoadedArchivedEditions() {
  return loadedArchivedEditions;
}

export function hasLoadedArchivedEdition(editionId) {
  return loadedArchivedEditions.has(editionId);
}

export function getLastKnownHKActiveEditionId() {
  return lastKnownHKActiveEditionId;
}
