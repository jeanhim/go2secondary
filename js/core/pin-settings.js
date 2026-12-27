/* ==========================================================================
   Core PIN Lock Gate & Settings Modal
   ========================================================================== */

import { getState, saveState, updateGreetingHeader } from './store.js';
import { openModal, closeModal, showToast, renderAllViews } from './ui.js';
import { tr } from './i18n.js';

let pinInputBuffer = '';

function updatePinDots() {
  const dots = document.querySelectorAll('#pin-dots .pin-dot');
  dots.forEach((dot, idx) => {
    dot.classList.toggle('filled', idx < pinInputBuffer.length);
  });
}

export function showPinOverlay() {
  const state = getState();
  pinInputBuffer = '';
  updatePinDots();
  const errEl = document.getElementById('pin-error-msg');
  if (errEl) errEl.textContent = '';
  const hintEl = document.getElementById('pin-default-hint');
  if (hintEl) {
    hintEl.classList.toggle('hidden', state.settings.pin !== '2026');
  }
  openModal('pin-overlay');
}

function handlePinDigit(digit) {
  const state = getState();
  if (pinInputBuffer.length >= 4) return;
  pinInputBuffer += digit;
  updatePinDots();

  if (pinInputBuffer.length === 4) {
    if (pinInputBuffer === state.settings.pin) {
      closeModal('pin-overlay');
      pinInputBuffer = '';
      updatePinDots();
      showToast(tr('🔓 已成功解鎖，繼續加油！', '🔓 Unlocked! Keep up the great work!'));
    } else {
      const card = document.querySelector('#pin-overlay .pin-card');
      const errEl = document.getElementById('pin-error-msg');
      if (errEl) errEl.textContent = tr('密碼不正確，請再試一次', 'Incorrect PIN. Please try again.');
      if (card) {
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
      }
      setTimeout(() => {
        pinInputBuffer = '';
        updatePinDots();
      }, 320);
    }
  }
}

export function setupPinAndSettings() {
  document.querySelectorAll('.pin-key[data-digit]').forEach(btn => {
    btn.addEventListener('click', () => handlePinDigit(btn.dataset.digit));
  });

  document.querySelectorAll('.pin-key[data-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.action === 'clear') {
        pinInputBuffer = '';
      } else if (btn.dataset.action === 'backspace') {
        pinInputBuffer = pinInputBuffer.slice(0, -1);
      }
      const errEl = document.getElementById('pin-error-msg');
      if (errEl) errEl.textContent = '';
      updatePinDots();
    });
  });

  document.addEventListener('keydown', e => {
    const overlay = document.getElementById('pin-overlay');
    if (!overlay || overlay.classList.contains('hidden')) return;
    if (/^\d$/.test(e.key)) {
      handlePinDigit(e.key);
    } else if (e.key === 'Backspace') {
      pinInputBuffer = pinInputBuffer.slice(0, -1);
      updatePinDots();
    }
  });

  document.getElementById('btn-quick-lock')?.addEventListener('click', () => {
    showPinOverlay();
  });

  document.getElementById('btn-open-settings')?.addEventListener('click', () => {
    const state = getState();
    document.getElementById('setting-child-name').value = state.settings.childName || '';
    const schoolInput = document.getElementById('setting-primary-school');
    if (schoolInput) schoolInput.value = state.settings.primarySchool || '';
    document.getElementById('setting-pin-enabled').checked = state.settings.pinEnabled;
    document.getElementById('setting-new-pin').value = '';
    document.getElementById('setting-current-pin-hint').textContent = state.settings.pin === '2026'
      ? tr('2026（預設）', '2026 (default)')
      : tr('已自訂 4 位密碼', 'Custom 4-digit PIN set');
    openModal('settings-modal');
  });

  document.getElementById('btn-lock-now')?.addEventListener('click', () => {
    closeModal('settings-modal');
    showPinOverlay();
  });

  document.getElementById('settings-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const state = getState();
    const childName = document.getElementById('setting-child-name').value.trim();
    const primarySchool = document.getElementById('setting-primary-school')?.value.trim() || '';
    const pinEnabled = document.getElementById('setting-pin-enabled').checked;
    const newPin = document.getElementById('setting-new-pin').value.trim();

    if (newPin && !/^\d{4}$/.test(newPin)) {
      showToast(tr('請輸入剛好 4 位數字作為新密碼。', 'Please enter exactly 4 digits for the new PIN.'));
      return;
    }

    state.settings.childName = childName;
    state.settings.primarySchool = primarySchool;
    state.settings.pinEnabled = pinEnabled;
    if (newPin) {
      state.settings.pin = newPin;
    }
    saveState();
    updateGreetingHeader();
    renderAllViews();
    closeModal('settings-modal');
    showToast(tr('⚙️ 設定已儲存！', '⚙️ Settings saved!'));
  });
}
