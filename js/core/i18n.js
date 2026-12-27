/* ==========================================================================
   Core i18n Engine — One-Click 繁 (zh-Hant) / 簡 (zh-Hans) / ENG (en)
   Zero-dependency, non-destructive render-time localization.
   ========================================================================== */

import { toSimplified } from './zh-convert.js';
import { EN_META, EN_DOM_TEXT, EN_ENUMS, EN_SEED_TEXT, translateSchoolTypeEn } from './i18n-en.js';

export const SUPPORTED_LOCALES = ['zh-Hant', 'zh-Hans', 'en'];
export const LOCALE_STORAGE_KEY = 'go2secondary_locale';

const CJK_RE = /[\u4e00-\u9fff]/;
const TRANSLATABLE_ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];

let currentLocale = 'zh-Hant';
let capturedStaticNodes = null;
let origDocTitle = '';
let origMetaDesc = '';

export function normalizeLocale(val) {
  if (val === 'zh-Hans' || val === 'zh-CN' || val === 'zh-SG') return 'zh-Hans';
  if (val === 'en' || val === 'en-US' || val === 'en-GB' || val === 'en-HK') return 'en';
  return 'zh-Hant';
}

export function getLocale() {
  return currentLocale;
}

export function isEnglish() {
  return currentLocale === 'en';
}

export function isSimplified() {
  return currentLocale === 'zh-Hans';
}

export function initLocaleFromCache() {
  try {
    const cached = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (cached) {
      setLocaleState(cached, { persist: false });
      return currentLocale;
    }
  } catch {
    // Ignore storage access issues
  }
  document.documentElement.lang = currentLocale;
  return currentLocale;
}

export function setLocaleState(locale, { persist = true } = {}) {
  currentLocale = normalizeLocale(locale);
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = currentLocale;
  }
  if (persist) {
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, currentLocale);
    } catch {
      // Ignore storage access issues
    }
  }
  return currentLocale;
}

/**
 * Inline 3-locale string selector for dynamic JS UI & toasts.
 * zh-Hant returns原文, zh-Hans converts via toSimplified(), en returns English string.
 */
export function tr(zhHant, en) {
  if (currentLocale === 'en') return en ?? zhHant ?? '';
  if (currentLocale === 'zh-Hans') return toSimplified(zhHant ?? '');
  return zhHant ?? '';
}

/**
 * Localize dataset / seed text strings non-destructively.
 * - zh-Hant: original text
 * - zh-Hans: Simplified conversion
 * - en: curated EN_SEED_TEXT match if available, otherwise original text
 */
export function tText(text) {
  if (text == null || text === '') return '';
  const str = String(text);
  if (currentLocale === 'zh-Hans') return toSimplified(str);
  if (currentLocale === 'en') return EN_SEED_TEXT[str] ?? EN_DOM_TEXT[str] ?? str;
  return str;
}

/**
 * Localize canonical enum values (never mutating underlying <option value> / filter keys).
 */
export function tEnum(group, value) {
  if (value == null || value === '') return '';
  const str = String(value);
  if (currentLocale === 'en') return EN_ENUMS[group]?.[str] ?? EN_DOM_TEXT[str] ?? str;
  if (currentLocale === 'zh-Hans') return toSimplified(str);
  return str;
}

export function tSchoolType(typeStr) {
  if (!typeStr) return '';
  if (currentLocale === 'en') return translateSchoolTypeEn(typeStr);
  if (currentLocale === 'zh-Hans') return toSimplified(String(typeStr));
  return String(typeStr);
}

/**
 * Capture pristine static DOM text nodes and translatable attributes ONCE
 * before tab modules populate dynamic lists, so switching back to zh-Hant is lossless
 * and user-entered textarea/input values or dynamic cards are never clobbered.
 */
export function captureStaticDom() {
  if (capturedStaticNodes || typeof document === 'undefined') return;

  origDocTitle = document.title;
  const metaDesc = document.querySelector('meta[name="description"]');
  origMetaDesc = metaDesc ? metaDesc.getAttribute('content') || '' : '';

  const entries = [];
  const body = document.body;
  if (body) {
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent) continue;
      const tag = parent.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA') continue;
      // Leave the language switcher buttons' own text untouched
      if (parent.closest('.lang-switcher')) continue;
      const orig = node.nodeValue || '';
      if (CJK_RE.test(orig) || orig.trim() === '。') {
        entries.push({ type: 'text', node, orig });
      }
    }

    body.querySelectorAll('*').forEach(el => {
      TRANSLATABLE_ATTRS.forEach(attr => {
        const val = el.getAttribute(attr);
        if (val && CJK_RE.test(val)) {
          entries.push({ type: 'attr', el, attr, orig: val });
        }
      });
    });
  }

  capturedStaticNodes = entries;
}

function translateStaticPiece(orig) {
  if (currentLocale === 'zh-Hant') return orig;
  if (currentLocale === 'zh-Hans') return toSimplified(orig);
  // English: preserve leading/trailing whitespace around exact trimmed match
  const lead = orig.match(/^\s*/)?.[0] || '';
  const trail = orig.match(/\s*$/)?.[0] || '';
  const trimmed = orig.trim();
  if (trimmed === '。') return `${lead}.${trail}`;
  const mapped = EN_DOM_TEXT[trimmed];
  return mapped !== undefined ? `${lead}${mapped}${trail}` : orig;
}

export function syncLangSwitcherUI() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('.lang-btn[data-locale]').forEach(btn => {
    const active = btn.dataset.locale === currentLocale;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

export function applyDomI18n() {
  if (typeof document === 'undefined') return;
  captureStaticDom();

  document.documentElement.lang = currentLocale;

  if (origDocTitle) {
    document.title = currentLocale === 'en'
      ? EN_META.title
      : currentLocale === 'zh-Hans'
        ? toSimplified(origDocTitle)
        : origDocTitle;
  }

  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc && origMetaDesc) {
    metaDesc.setAttribute(
      'content',
      currentLocale === 'en'
        ? EN_META.description
        : currentLocale === 'zh-Hans'
          ? toSimplified(origMetaDesc)
          : origMetaDesc
    );
  }

  for (const entry of capturedStaticNodes || []) {
    if (entry.type === 'text') {
      entry.node.nodeValue = translateStaticPiece(entry.orig);
    } else if (entry.type === 'attr') {
      entry.el.setAttribute(entry.attr, translateStaticPiece(entry.orig));
    }
  }

  syncLangSwitcherUI();
}
