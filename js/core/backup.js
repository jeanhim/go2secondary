/* ==========================================================================
   Core Backup Footer — Export / Import JSON & Reset Local Data
   ========================================================================== */

import { getState, saveState, replaceState, resetState } from './store.js';
import { getDateOffsetISO, getHKDateISO } from './utils.js';
import { renderAllViews, showToast } from './ui.js';
import { tr } from './i18n.js';

function hasPersonalEdits(state) {
  if (!state) return false;
  if (String(state.settings?.childName || '').trim()) return true;
  if (Array.isArray(state.practicedQuestionIds) && state.practicedQuestionIds.length > 0) return true;
  if (Array.isArray(state.practicedReadingIds) && state.practicedReadingIds.length > 0) return true;
  if (Array.isArray(state.practiceRubrics) && state.practiceRubrics.length > 0) return true;
  if (Array.isArray(state.achievements) && state.achievements.length > 1) return true;
  if (Array.isArray(state.schools) && state.schools.some(s => s && s.priority)) return true;
  if (state.studentJourney?.checkIns && Object.keys(state.studentJourney.checkIns).length > 0) return true;
  if (Array.isArray(state.selfIntro?.checkedModules) && state.selfIntro.checkedModules.length > 0) return true;
  if (Array.isArray(state.selfIntro?.portfolio) && state.selfIntro.portfolio.some(p => p && (p.checked || String(p.note || '').trim()))) return true;
  if (String(state.dashboard?.teacherNote?.updatedAt || '').trim()) return true;
  return false;
}

function daysBetweenISO(fromISO, toISO) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromISO || '') || !/^\d{4}-\d{2}-\d{2}$/.test(toISO || '')) return 0;
  return Math.floor((Date.parse(`${toISO}T00:00:00Z`) - Date.parse(`${fromISO}T00:00:00Z`)) / 86400000);
}

export function renderBackupReminder() {
  const pill = document.getElementById('backup-reminder-pill');
  const textEl = document.getElementById('backup-reminder-text');
  if (!pill) return;

  const state = getState();
  if (!state || !state.settings || !hasPersonalEdits(state)) {
    pill.classList.add('hidden');
    return;
  }

  const today = getHKDateISO();
  if (!state.settings.firstActivityAt) {
    state.settings.firstActivityAt = today;
    saveState();
  }

  const refDate = state.settings.lastBackupAt || state.settings.firstActivityAt;
  const days = daysBetweenISO(refDate, today);
  const shouldShow = days >= 14 && state.settings.backupReminderDismissedAt !== today;
  pill.classList.toggle('hidden', !shouldShow);

  if (shouldShow && textEl) {
    textEl.textContent = state.settings.lastBackupAt
      ? tr(
          `💾 距離上次匯出備份已過 ${days} 天，建議下載一份 JSON 檔案安心保存！`,
          `💾 It has been ${days} days since your last backup — export a JSON file to keep your notes safe!`
        )
      : tr(
          '💾 你已累積不少升中練習紀錄，建議匯出一份 JSON 備份檔案安心保存！',
          '💾 You’ve built up great interview notes — export a JSON backup to keep them safe!'
        );
  }
}

export function setupBackupFooter() {
  document.getElementById('btn-export-data')?.addEventListener('click', () => {
    const state = getState();
    const today = getHKDateISO();
    if (state?.settings) {
      state.settings.lastBackupAt = today;
      state.settings.backupReminderDismissedAt = '';
      if (!state.settings.firstActivityAt) {
        state.settings.firstActivityAt = today;
      }
      saveState();
    }
    const payload = {
      app: 'go2secondary',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: getState()
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `go2secondary-backup-${getDateOffsetISO(0)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    renderBackupReminder();
    showToast(tr('📤 已匯出 JSON 備份檔案！', '📤 JSON backup exported!'));
  });

  document.getElementById('btn-backup-reminder-export')?.addEventListener('click', () => {
    document.getElementById('btn-export-data')?.click();
  });

  document.getElementById('btn-backup-reminder-dismiss')?.addEventListener('click', () => {
    const state = getState();
    if (state?.settings) {
      state.settings.backupReminderDismissedAt = getHKDateISO();
      saveState();
    }
    renderBackupReminder();
  });

  const fileInput = document.getElementById('import-file-input');
  document.getElementById('btn-import-data')?.addEventListener('click', () => {
    fileInput?.click();
  });

  fileInput?.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || (parsed.app !== 'go2secondary' && parsed.app !== 'go2secondary') || !parsed.data) {
        throw new Error('Invalid backup format');
      }
      if (!confirm(tr('確定要匯入這個備份檔案嗎？目前瀏覽器內的個人編輯將會被備份內容覆蓋。', 'Import this backup file? Current local edits in this browser will be overwritten.'))) {
        fileInput.value = '';
        return;
      }
      replaceState(parsed.data);
      const nextState = getState();
      if (nextState?.settings) {
        nextState.settings.lastBackupAt = getHKDateISO();
        nextState.settings.backupReminderDismissedAt = '';
        saveState();
      }
      renderAllViews();
      showToast(tr('📥 成功還原備份資料！', '📥 Backup restored successfully!'));
    } catch (err) {
      console.error('Import error:', err);
      showToast(tr('匯入失敗：請確認選擇的是有效的 go2secondary 備份 .json 檔案。', 'Import failed: please select a valid go2secondary .json backup file.'));
    } finally {
      fileInput.value = '';
    }
  });

  document.getElementById('btn-reset-all-data')?.addEventListener('click', () => {
    if (!confirm(tr('確定要重設本機所有資料回到初始預設狀態嗎？建議先匯出備份！', 'Reset all local data back to default? Consider exporting a backup first!'))) return;
    resetState();
    renderAllViews();
    showToast(tr('🔄 已重設本機資料至初始狀態', '🔄 Local data reset to default.'));
  });
}
