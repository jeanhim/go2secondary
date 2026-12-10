/* ==========================================================================
   go2secondary — 升中面試親子協作平台 Orchestrator Entry (ES Modules)
   ========================================================================== */

import { loadInitialCoreData, getState } from './core/store.js';
import { registerTabs, renderAllViews, setupGlobalEvents } from './core/ui.js';
import { setupPinAndSettings, showPinOverlay } from './core/pin-settings.js';
import { setupBackupFooter } from './core/backup.js';

import { dashboardTab } from './tabs/dashboard.js';
import { skillsTab } from './tabs/skills.js';
import { profileTab } from './tabs/profile.js';
import { schoolsTab } from './tabs/schools.js';
import { prepTab } from './tabs/prep.js';
import { practiceTab } from './tabs/practice.js';
import { relaxTab } from './tabs/relax.js';

const TAB_MODULES = [
  dashboardTab,
  skillsTab,
  profileTab,
  schoolsTab,
  prepTab,
  practiceTab,
  relaxTab
];

async function bootstrap() {
  registerTabs(TAB_MODULES);
  await loadInitialCoreData();
  await Promise.all(TAB_MODULES.map(tab => tab.load?.()));

  setupGlobalEvents();
  setupPinAndSettings();
  TAB_MODULES.forEach(tab => tab.init?.());
  setupBackupFooter();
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
