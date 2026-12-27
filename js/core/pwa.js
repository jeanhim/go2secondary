/* ==========================================================================
   Core PWA Module — Service Worker Registration & Install Prompt Banner
   ========================================================================== */

import { tr } from './i18n.js';
import { on } from './events.js';

const DISMISS_KEY = 'go2secondary_pwa_dismissed_v1';

let deferredPrompt = null;
let installMode = ''; // '' | 'prompt' | 'ios'

function isStandaloneMode() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator?.standalone === true
  );
}

function isDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function setDismissed() {
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

function isIosSafari() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  // Exclude third-party iOS browsers that do not show Safari's Share -> Add to Home Screen flow
  const isOtherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  return !isOtherBrowser && /Safari/i.test(ua);
}

export function renderInstallBanner() {
  const banner = document.getElementById('pwa-install-banner');
  const textEl = document.getElementById('pwa-install-text');
  const installBtn = document.getElementById('btn-pwa-install');
  if (!banner || !textEl || !installBtn) return;

  if (isStandaloneMode() || isDismissed() || !installMode) {
    banner.classList.add('hidden');
    return;
  }

  if (installMode === 'prompt') {
    textEl.textContent = tr(
      '📲 加到手機主畫面，像 App 一樣點開即用，面試場外離線也能查閱小抄！',
      '📲 Add to your Home Screen for one-tap app access and offline cheat-sheet viewing!'
    );
    installBtn.textContent = tr('📲 安裝到主畫面', '📲 Install App');
    installBtn.classList.remove('hidden');
  } else {
    textEl.textContent = tr(
      '📲 iPhone／iPad 安裝教學：點底部「分享 ⎋」→「加入主畫面」，面試場外離線也能開！',
      '📲 iPhone/iPad: tap Share ⎋ → “Add to Home Screen” for offline access outside interviews!'
    );
    installBtn.classList.add('hidden');
  }

  banner.classList.remove('hidden');
}

function registerServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const proto = window.location.protocol;
  const host = window.location.hostname;
  const allowed = proto === 'https:' || host === 'localhost' || host === '127.0.0.1';
  if (!allowed) return;

  const doRegister = () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(err => {
      console.info('Service Worker registration skipped:', err?.message || err);
    });
  };

  if (document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }
}

export function setupPwa() {
  registerServiceWorker();

  if (isIosSafari() && !isStandaloneMode() && !isDismissed()) {
    installMode = 'ios';
    renderInstallBanner();
  }

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
    if (!isStandaloneMode() && !isDismissed()) {
      installMode = 'prompt';
      renderInstallBanner();
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installMode = '';
    setDismissed();
    renderInstallBanner();
  });

  document.getElementById('btn-pwa-install')?.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    try {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDismissed();
      }
    } catch {
      // Ignore prompt errors
    } finally {
      deferredPrompt = null;
      installMode = '';
      renderInstallBanner();
    }
  });

  document.getElementById('btn-dismiss-pwa')?.addEventListener('click', () => {
    setDismissed();
    installMode = '';
    renderInstallBanner();
  });

  on('locale:changed', renderInstallBanner);
  on('views:rendered', renderInstallBanner);
}
