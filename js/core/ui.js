/* ==========================================================================
   Core UI Shell — Tab Registry, Navigation, Modals & Global Events
   ========================================================================== */

import { updateGreetingHeader, updateSidebarSummary } from './store.js';
import { showToast, openModal, closeModal } from './ui-primitives.js';

export { showToast, openModal, closeModal };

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

export function switchTab(tabName, params) {
  if (!tabName) return;
  if (activeTab && activeTab !== tabName) {
    tabRegistry.get(activeTab)?.onDeactivate?.();
  }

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

  tabRegistry.get(tabName)?.onActivate?.(params);
}

export function renderAllViews() {
  updateGreetingHeader();
  updateSidebarSummary();
  tabRegistry.forEach(tab => {
    tab.render?.();
  });
}

export function setupGlobalEvents() {
  document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.querySelectorAll('[data-jump]').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.jump));
  });

  document.getElementById('topbar-countdown-pill')?.addEventListener('click', () => switchTab('dashboard'));

  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
      if (e.target === overlay && overlay.id !== 'pin-overlay') {
        overlay.classList.add('hidden');
      }
    });
  });

  document.getElementById('btn-dismiss-offline')?.addEventListener('click', () => {
    document.getElementById('offline-fallback-banner')?.classList.add('hidden');
  });
}
