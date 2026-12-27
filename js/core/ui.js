/* ==========================================================================
   Core UI Shell — Tab Registry, Navigation, Modals & Global Events
   ========================================================================== */

import { getState, saveState, updateGreetingHeader, updateSidebarSummary } from './store.js';
import { showToast, openModal, closeModal } from './ui-primitives.js';
import { applyDomI18n, normalizeLocale, setLocaleState, tr } from './i18n.js';
import { emit } from './events.js';

export { showToast, openModal, closeModal };

const TAB_TITLES = {
  dashboard: ['總覽與日程', 'Overview & Timeline'],
  skills: ['面試技巧與題庫', 'Skills & Q-Bank'],
  profile: ['我的個人檔案', 'My Profile & Intro'],
  schools: ['目標中學資訊區', 'Target Schools'],
  prep: ['預備區：時事與好書', 'Prep: News & Books'],
  practice: ['實戰練習中心', 'Practice Center'],
  relax: ['親子鼓勵與放鬆區', 'Boost & Relax'],
  'wishing-well': ['許願池', 'Wishing Pool']
};

const MORE_TABS = new Set(['profile', 'schools', 'relax', 'wishing-well']);

const tabRegistry = new Map();
let activeTab = 'dashboard';

export function registerTabs(tabs) {
  tabRegistry.clear();
  tabs.forEach(tab => {
    if (tab && tab.id) {
      tabRegistry.set(tab.id, tab);
    }
  });
}

export function getActiveTab() {
  return activeTab;
}

function syncMobileDrawerCountdown() {
  const src = document.getElementById('topbar-countdown-text');
  const dest = document.getElementById('mobile-drawer-countdown-text');
  if (src && dest && src.textContent) {
    dest.textContent = src.textContent;
  }
}

export function updateMobileChrome(tabName = activeTab) {
  const titleEl = document.getElementById('mobile-topbar-title');
  if (titleEl) {
    const pair = TAB_TITLES[tabName] || TAB_TITLES.dashboard;
    titleEl.textContent = tr(pair[0], pair[1]);
  }

  const moreBtn = document.getElementById('btn-mobile-more');
  if (moreBtn) {
    const inMore = MORE_TABS.has(tabName);
    moreBtn.classList.toggle('active', inMore);
    moreBtn.classList.toggle('has-active-tab', inMore);
  }

  document.querySelectorAll('.mobile-app-tile[data-tab]').forEach(tile => {
    const match = tile.dataset.tab === tabName;
    tile.classList.toggle('active', match);
    tile.setAttribute('aria-current', match ? 'page' : 'false');
  });

  syncMobileDrawerCountdown();
}

export function openMobileMoreSheet() {
  const sheet = document.getElementById('mobile-more-sheet');
  const moreBtn = document.getElementById('btn-mobile-more');
  if (!sheet) return;
  syncMobileDrawerCountdown();
  sheet.classList.remove('hidden');
  if (moreBtn) moreBtn.setAttribute('aria-expanded', 'true');
  document.body.classList.add('mobile-sheet-open');
}

export function closeMobileMoreSheet() {
  const sheet = document.getElementById('mobile-more-sheet');
  const moreBtn = document.getElementById('btn-mobile-more');
  if (!sheet || sheet.classList.contains('hidden')) return;
  sheet.classList.add('hidden');
  if (moreBtn) moreBtn.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('mobile-sheet-open');
}

export function changeLocale(locale) {
  const next = normalizeLocale(locale);
  const state = getState();
  setLocaleState(next);
  if (state && state.settings) {
    state.settings.locale = next;
    saveState();
  }
  renderAllViews();
  emit('locale:changed', next);
}

export function switchTab(tabName, params) {
  if (!tabName) return;
  closeMobileMoreSheet();

  if (activeTab && activeTab !== tabName) {
    tabRegistry.get(activeTab)?.onDeactivate?.();
  }

  const changed = activeTab !== tabName;
  activeTab = tabName;
  document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
    const match = btn.dataset.tab === tabName;
    btn.classList.toggle('active', match);
    btn.setAttribute('aria-selected', match ? 'true' : 'false');
  });

  document.querySelectorAll('.tab-panel').forEach(panel => {
    const match = panel.id === `tab-${tabName}`;
    panel.classList.toggle('hidden', !match);
    panel.classList.toggle('active', match);
  });

  updateMobileChrome(tabName);
  tabRegistry.get(tabName)?.onActivate?.(params);

  if (changed && typeof window !== 'undefined' && window.innerWidth <= 1023) {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

export function renderAllViews() {
  applyDomI18n();
  updateGreetingHeader();
  updateSidebarSummary();
  emit('views:rendered');
  tabRegistry.forEach(tab => {
    tab.render?.();
  });
  updateMobileChrome(activeTab);
}

export function setupGlobalEvents() {
  document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.querySelectorAll('.mobile-app-tile[data-tab]').forEach(tile => {
    tile.addEventListener('click', () => switchTab(tile.dataset.tab));
  });

  document.querySelectorAll('[data-jump]').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.jump));
  });

  document.querySelectorAll('.lang-btn[data-locale]').forEach(btn => {
    btn.addEventListener('click', () => changeLocale(btn.dataset.locale));
  });

  document.getElementById('topbar-countdown-pill')?.addEventListener('click', () => switchTab('dashboard'));

  document.getElementById('btn-mobile-more')?.addEventListener('click', () => {
    const sheet = document.getElementById('mobile-more-sheet');
    if (sheet && !sheet.classList.contains('hidden')) {
      closeMobileMoreSheet();
    } else {
      openMobileMoreSheet();
    }
  });

  document.getElementById('btn-close-mobile-more')?.addEventListener('click', closeMobileMoreSheet);

  const moreSheet = document.getElementById('mobile-more-sheet');
  moreSheet?.addEventListener('click', e => {
    if (e.target === moreSheet) {
      closeMobileMoreSheet();
    }
  });

  document.getElementById('btn-mobile-drawer-countdown')?.addEventListener('click', () => {
    closeMobileMoreSheet();
    switchTab('dashboard');
  });

  document.getElementById('btn-mobile-drawer-lock')?.addEventListener('click', () => {
    closeMobileMoreSheet();
    document.getElementById('btn-quick-lock')?.click();
  });

  document.getElementById('btn-mobile-drawer-settings')?.addEventListener('click', () => {
    closeMobileMoreSheet();
    document.getElementById('btn-open-settings')?.click();
  });

  function closeModalAndNotify(modalId) {
    if (!modalId || modalId === 'pin-overlay') return;
    closeModal(modalId);
    emit('modal:closed', modalId);
  }

  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => closeModalAndNotify(btn.dataset.closeModal));
  });

  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
      if (e.target === overlay && overlay.id !== 'pin-overlay') {
        closeModalAndNotify(overlay.id);
      }
    });
  });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const sheet = document.getElementById('mobile-more-sheet');
    if (sheet && !sheet.classList.contains('hidden')) {
      e.preventDefault();
      closeMobileMoreSheet();
      return;
    }
    const openOverlays = [...document.querySelectorAll('.modal-overlay:not(.hidden)')]
      .filter(el => el.id !== 'pin-overlay');
    if (openOverlays.length === 0) return;
    e.preventDefault();
    const topmost = openOverlays[openOverlays.length - 1];
    closeModalAndNotify(topmost.id);
  });

  document.getElementById('btn-dismiss-offline')?.addEventListener('click', () => {
    document.getElementById('offline-fallback-banner')?.classList.add('hidden');
  });
}
