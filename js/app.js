/* ==========================================================================
   go2secondary — 升中面試親子協作平台 Orchestrator Entry (ES Modules)
   ========================================================================== */

import { loadInitialCoreData, getState } from './core/store.js';
import { registerTabs, renderAllViews, setupGlobalEvents } from './core/ui.js';
import { setupPinAndSettings, showPinOverlay } from './core/pin-settings.js';
import { setupBackupFooter, renderBackupReminder } from './core/backup.js';
import { on } from './core/events.js';
import { setupPassport } from './core/passport.js';
import { setupPwa } from './core/pwa.js';
import { initLocaleFromCache, applyDomI18n } from './core/i18n.js';

import { dashboardTab } from './tabs/dashboard.js';
import { skillsTab } from './tabs/skills.js';
import { profileTab } from './tabs/profile.js';
import { schoolsTab } from './tabs/schools.js';
import { prepTab } from './tabs/prep.js';
import { practiceTab } from './tabs/practice.js';
import { relaxTab } from './tabs/relax.js';
import { wishingWellTab } from './tabs/wishing-well.js';

const TAB_MODULES = [
  dashboardTab,
  skillsTab,
  profileTab,
  schoolsTab,
  prepTab,
  practiceTab,
  relaxTab,
  wishingWellTab
];

async function bootstrap() {
  initLocaleFromCache();
  applyDomI18n();

  registerTabs(TAB_MODULES);
  await loadInitialCoreData();
  await Promise.all(TAB_MODULES.map(tab => tab.load?.()));

  setupGlobalEvents();
  setupPinAndSettings();
  setupPassport();
  setupPwa();
  TAB_MODULES.forEach(tab => tab.init?.());
  setupBackupFooter();
  on('views:rendered', renderBackupReminder);
  on('passport:changed', renderBackupReminder);
  renderAllViews();

  if (getState().settings.pinEnabled) {
    showPinOverlay();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
