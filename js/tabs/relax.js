/* ==========================================================================
   Tab 7 — Encouragement Gacha, Comic Cards, Collection Vault,
           4-7-8 Breathing & Achievement Wall (Agent 07)
   ========================================================================== */

import { getState, getSeedData, saveState } from '../core/store.js';
import { escapeHtml, getDateOffsetISO } from '../core/utils.js';
import { showToast } from '../core/ui.js';
import { on } from '../core/events.js';
import { tr, tText, tEnum } from '../core/i18n.js';
import { recordDailyActivity } from '../core/passport.js';

const DEFAULT_GACHA_ILLUSTRATION = 'assets/encouragements/gacha-cover.webp';
const DEFAULT_GACHA_ALT = '能量扭蛋機等待抽出家長打氣卡';
const DEFAULT_WELCOME_TAG = '家人的祝福';
const DEFAULT_WELCOME_AUTHOR = '來自：班主任';
const DEFAULT_WELCOME_MESSAGE = '按下面的按鈕，抽出爸媽為你準備的專屬打氣話語吧！';

const ILLUSTRATION_ALT_MAP = {
  'assets/encouragements/gacha-cover.webp': '藍白金色校園能量扭蛋機與開心的小六學生',
  'assets/encouragements/enc-01.webp': '小六學生真誠自信地說話並散發金色星光，爸媽微笑聆聽點頭',
  'assets/encouragements/enc-02.webp': '學生沿著彩虹階梯一步步長高，將發光的勇氣星幣投入笑臉存錢筒',
  'assets/encouragements/enc-03.webp': '精神飽滿的小六女生推門進入面試室，燦爛微笑向兩位爸媽打招呼',
  'assets/encouragements/enc-04.webp': '冷靜有禮的學生輕托下巴微笑思考，頭頂亮起靈感燈泡',
  'assets/encouragements/enc-05.webp': '學生坐姿端正，真誠望著爸媽並微笑回應，彼此之間閃耀溫暖星光',
  'assets/encouragements/enc-06.webp': '小六女生開心地抱著故事書、畫筆與足球，眼中閃耀純真光芒與愛心星星',
  'assets/encouragements/enc-07.webp': '寧靜月夜下，床邊放著一杯暖水，學生安心熟睡並充飽元氣能量',
  'assets/encouragements/enc-08.webp': '女生開心地用另一塊彩色拼圖補上彩虹橋空缺，展現靈活表達能力',
  'assets/encouragements/enc-09.webp': '自信的女生手勢清楚地介紹藍、綠、金三個順序排列的星星雲朵重點',
  'assets/encouragements/enc-10.webp': '學生戴著耳機手握咪高峰重聽錄音，開心地比出大拇指稱讚自己進步',
  'assets/encouragements/enc-11.webp': '四位小六同學圍坐討論桌，女生專心聆聽並微笑邀請害羞同學發言',
  'assets/encouragements/enc-12.webp': '小六女生真誠分享故事，身後浮現立體故事書展現助人、閱讀與攀登小場景',
  'assets/encouragements/enc-13.webp': '小六女生坐在面試室門外候場椅閉眼微笑深呼吸，清風與葉子撫平緊張心跳',
  'assets/encouragements/enc-14.webp': '雙眼發亮的小六女生手持放大鏡探索地球儀，四周飄著星球、綠葉、書本與小機械人',
  'assets/encouragements/enc-15.webp': '小六女生笑著把皺巴巴的紙團化成閃亮笑臉星星，爸媽微笑鼓掌鼓勵',
  'assets/encouragements/enc-16.webp': '親切的外籍爸媽豎起大拇指鼓勵，小六男生開朗自信地開口講英文並飄起音符',
  'assets/encouragements/enc-17.webp': '整齊準備好藍色文件夾與水樽的小六男生，微笑踏入晨光中的中學校門',
  'assets/encouragements/enc-18.webp': '有禮貌的小六男生雙手遞交文件夾給微笑爸媽，旁邊推好的木椅閃耀金光',
  'assets/encouragements/enc-19.webp': '小六男生開心地在雙手之間將紫色小烏雲轉化為燦爛微笑的金色太陽',
  'assets/encouragements/enc-20.webp': '小六男生站上溫暖聚光燈舞台，身旁環繞書本、音符、調色盤、足球與助人愛心',
  'assets/encouragements/enc-21.webp': '小六女生專注微笑望向眼前發光的金色題目卡，背後小灰雲漸漸飄散',
  'assets/encouragements/enc-22.webp': '小六女生抬頭挺胸踏上閃耀星光的金色步道與舞台，迎接屬於自己的高光時刻',
  'assets/encouragements/enc-23.webp': '背著書包的小六男生站在陽光山坡遠眺中學大道，手捧散發金色星光的成長寶箱',
  'assets/encouragements/enc-24.webp': '親切的校長與師長們在溫暖校門前揮手送祝福，兩位小六同學開心迎接藍天與彩帶氣球'
};

let currentQuoteId = null;
let collectionView = 'favorites';

// Breathing variables
let breathRunning = false;
let breathTimeoutIds = [];
let breathCountdownId = null;
let breathCycles = 0;

function getSeedQuotes() {
  const seedData = getSeedData();
  return seedData?.encouragements?.quotes || [];
}

function getAllQuotes() {
  const state = getState();
  const base = getSeedQuotes();
  const custom = state?.customQuotes || [];
  return [...base, ...custom];
}

function ensureCollection(state) {
  if (!state.encouragementCollection || typeof state.encouragementCollection !== 'object') {
    state.encouragementCollection = { favoriteIds: [], seenIds: [], snapshots: {} };
  }
  const col = state.encouragementCollection;
  if (!Array.isArray(col.favoriteIds)) col.favoriteIds = [];
  if (!Array.isArray(col.seenIds)) col.seenIds = [];
  if (!col.snapshots || typeof col.snapshots !== 'object' || Array.isArray(col.snapshots)) {
    col.snapshots = {};
  }
  return col;
}

function normalizeIllustrationPath(src) {
  const raw = typeof src === 'string' ? src.trim() : '';
  return raw || DEFAULT_GACHA_ILLUSTRATION;
}

function toImgSrc(relativeOrPath) {
  const path = normalizeIllustrationPath(relativeOrPath);
  if (/^(https?:|data:|\.\/|\/)/.test(path)) return path;
  return `./${path}`;
}

function makeQuoteSnapshot(quote) {
  const illustration = normalizeIllustrationPath(quote.illustration);
  return {
    id: quote.id,
    author: quote.author || '爸媽',
    tag: quote.tag || '爸媽的打氣',
    message: quote.message || '',
    illustration,
    illustrationAlt: quote.illustrationAlt || ILLUSTRATION_ALT_MAP[illustration] || DEFAULT_GACHA_ALT
  };
}

function resolveQuoteById(id) {
  if (!id) return null;
  const live = getAllQuotes().find(q => q.id === id);
  if (live) return makeQuoteSnapshot(live);
  const state = getState();
  const col = ensureCollection(state);
  const snap = col.snapshots[id];
  if (snap && typeof snap === 'object' && snap.message) {
    return makeQuoteSnapshot(snap);
  }
  return null;
}

function setIllustrationImage(imgEl, src, alt) {
  if (!imgEl) return;
  const safeSrc = toImgSrc(src);
  const fallbackSrc = toImgSrc(DEFAULT_GACHA_ILLUSTRATION);
  imgEl.dataset.fallbackApplied = '';
  imgEl.onerror = () => {
    if (imgEl.dataset.fallbackApplied === '1') return;
    imgEl.dataset.fallbackApplied = '1';
    imgEl.src = fallbackSrc;
  };
  imgEl.src = safeSrc;
  imgEl.alt = alt || DEFAULT_GACHA_ALT;
}

function triggerConfetti() {
  const layer = document.getElementById('confetti-layer');
  if (!layer) return;
  layer.innerHTML = '';
  const colors = ['#4A86F0', '#1D3B8B', '#D92638', '#F59E0B', '#16A37F'];
  for (let i = 0; i < 24; i++) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.left = `${45 + (Math.random() * 14 - 7)}%`;
    piece.style.top = `${45 + (Math.random() * 14 - 7)}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.setProperty('--tx', `${Math.round((Math.random() - 0.5) * 280)}px`);
    piece.style.setProperty('--ty', `${Math.round((Math.random() - 0.65) * 180)}px`);
    layer.appendChild(piece);
  }
  setTimeout(() => { layer.innerHTML = ''; }, 1250);
}

function recordSeenQuote(quote) {
  const state = getState();
  const col = ensureCollection(state);
  const snap = makeQuoteSnapshot(quote);
  col.snapshots[snap.id] = snap;
  col.seenIds = [snap.id, ...col.seenIds.filter(id => id !== snap.id)];
  saveState();
}

export function updateFavoriteButtonState() {
  const btn = document.getElementById('btn-favorite-gacha');
  if (!btn) return;
  if (!currentQuoteId || !resolveQuoteById(currentQuoteId)) {
    btn.disabled = true;
    btn.classList.remove('is-favorited');
    btn.setAttribute('aria-pressed', 'false');
    btn.textContent = tr('☆ 收藏這張卡', '☆ Save Card');
    return;
  }
  const state = getState();
  const col = ensureCollection(state);
  const isFav = col.favoriteIds.includes(currentQuoteId);
  btn.disabled = false;
  btn.classList.toggle('is-favorited', isFav);
  btn.setAttribute('aria-pressed', isFav ? 'true' : 'false');
  btn.textContent = isFav ? tr('⭐ 已收藏', '⭐ Saved') : tr('☆ 收藏這張卡', '☆ Save Card');
}

export function resetStageToWelcome() {
  currentQuoteId = null;
  setIllustrationImage(
    document.getElementById('gacha-illustration'),
    DEFAULT_GACHA_ILLUSTRATION,
    tr(DEFAULT_GACHA_ALT, 'Boost capsule waiting to draw a teacher card')
  );
  const tagEl = document.getElementById('gacha-tag');
  const authorEl = document.getElementById('gacha-author');
  const msgEl = document.getElementById('gacha-message');
  if (tagEl) tagEl.textContent = tr(DEFAULT_WELCOME_TAG, "Teacher's Blessing");
  if (authorEl) authorEl.textContent = tr(DEFAULT_WELCOME_AUTHOR, 'From: Class Teacher');
  if (msgEl) msgEl.textContent = tr(DEFAULT_WELCOME_MESSAGE, 'Tap the button below to draw a special encouragement note from your teachers!');
  updateFavoriteButtonState();
}

export function displayQuoteInStage(quote, { animate = true, confetti = false, recordSeen = true } = {}) {
  if (!quote) return;
  const snap = makeQuoteSnapshot(quote);
  currentQuoteId = snap.id;

  setIllustrationImage(
    document.getElementById('gacha-illustration'),
    snap.illustration,
    tText(snap.illustrationAlt)
  );
  const tagEl = document.getElementById('gacha-tag');
  const authorEl = document.getElementById('gacha-author');
  const msgEl = document.getElementById('gacha-message');
  if (tagEl) tagEl.textContent = tText(snap.tag);
  if (authorEl) authorEl.textContent = tr(`來自：${tText(snap.author)}`, `From: ${tText(snap.author)}`);
  if (msgEl) msgEl.textContent = tText(snap.message);

  const card = document.getElementById('gacha-card-display');
  if (card && animate) {
    card.classList.remove('pop-in');
    void card.offsetWidth;
    card.classList.add('pop-in');
  }

  if (confetti) {
    triggerConfetti();
  }

  if (recordSeen) {
    recordSeenQuote(snap);
  }

  updateFavoriteButtonState();
  renderQuoteCollection();
}

export function drawEncouragementCard() {
  const quotes = getAllQuotes();
  if (!quotes.length) return;
  const pool = quotes.length > 1 ? quotes.filter(q => q.id !== currentQuoteId) : quotes;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  displayQuoteInStage(picked, { animate: true, confetti: true, recordSeen: true });
  recordDailyActivity('gacha');
}

export function toggleFavoriteQuote(quoteId) {
  const quote = resolveQuoteById(quoteId);
  if (!quote) return;

  const state = getState();
  const col = ensureCollection(state);
  const existsIdx = col.favoriteIds.indexOf(quoteId);

  if (existsIdx >= 0) {
    col.favoriteIds.splice(existsIdx, 1);
    saveState();
    showToast(tr('已從打氣卡收藏簿移除', 'Removed from your saved cards.'));
  } else {
    col.snapshots[quoteId] = quote;
    col.favoriteIds = [quoteId, ...col.favoriteIds.filter(id => id !== quoteId)];
    if (!col.seenIds.includes(quoteId)) {
      col.seenIds.unshift(quoteId);
    }
    saveState();
    showToast(tr('⭐ 已收藏這張家長打氣卡！', '⭐ Saved to your collection!'));
  }

  updateFavoriteButtonState();
  renderQuoteCollection();
}

function setCollectionView(nextView) {
  collectionView = nextView === 'seen' ? 'seen' : 'favorites';
  const group = document.getElementById('collection-filter-group');
  if (group) {
    group.querySelectorAll('[data-collection-view]').forEach(btn => {
      const isActive = btn.dataset.collectionView === collectionView;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
  }
  renderQuoteCollection();
}

export function renderQuoteCollection() {
  const state = getState();
  const col = ensureCollection(state);
  const seedQuotes = getSeedQuotes();
  const seedIdSet = new Set(seedQuotes.map(q => q.id));

  const validFavItems = col.favoriteIds.map(id => resolveQuoteById(id)).filter(Boolean);
  const validSeenItems = col.seenIds.map(id => resolveQuoteById(id)).filter(Boolean);
  const seenSeedCount = col.seenIds.filter(id => seedIdSet.has(id)).length;

  const favCountEl = document.getElementById('collection-fav-count');
  const inlineFavCountEl = document.getElementById('gacha-fav-inline-count');
  const seenCountEl = document.getElementById('collection-seen-count');
  const badgeEl = document.getElementById('collection-progress-badge');
  const gridEl = document.getElementById('saved-quotes-grid');

  if (favCountEl) favCountEl.textContent = String(validFavItems.length);
  if (inlineFavCountEl) inlineFavCountEl.textContent = String(validFavItems.length);
  if (seenCountEl) seenCountEl.textContent = String(validSeenItems.length);
  if (badgeEl) {
    badgeEl.textContent = tr(
      `已收藏 ${validFavItems.length} 張 · 曾經遇見 ${seenSeedCount} / ${seedQuotes.length} 張`,
      `Saved ${validFavItems.length} · Discovered ${seenSeedCount} / ${seedQuotes.length}`
    );
  }

  const group = document.getElementById('collection-filter-group');
  if (group) {
    group.querySelectorAll('[data-collection-view]').forEach(btn => {
      const isActive = btn.dataset.collectionView === collectionView;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
  }

  if (!gridEl) return;
  gridEl.innerHTML = '';

  const items = collectionView === 'seen' ? validSeenItems : validFavItems;
  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'saved-quote-empty';
    if (collectionView === 'favorites' && validSeenItems.length > 0) {
      empty.innerHTML = `
        <p>${tr(
          `你還未收藏任何打氣卡！剛才曾經顯示過 <strong>${validSeenItems.length}</strong> 張卡，隨時可以去「曾經顯示」補收藏喔。`,
          `No favourites saved yet! You’ve seen <strong>${validSeenItems.length}</strong> card(s) — visit "Seen" to save your favourites.`
        )}</p>
        <button type="button" class="btn btn-soft btn-sm" id="btn-empty-to-seen">${escapeHtml(tr('🕒 查看曾經顯示的卡片', '🕒 View Seen Cards'))}</button>
      `;
      empty.querySelector('#btn-empty-to-seen')?.addEventListener('click', () => {
        setCollectionView('seen');
      });
    } else if (collectionView === 'seen') {
      empty.innerHTML = `
        <p>${escapeHtml(tr('暫時未有抽卡紀錄，按一下上方扭蛋機抽出第一張專屬打氣卡吧！', 'No cards drawn yet — tap the Boost Capsule above to draw your first card!'))}</p>
        <button type="button" class="btn btn-accent btn-sm" id="btn-empty-draw-seen">${escapeHtml(tr('✨ 抽第一張打氣卡', '✨ Draw First Card'))}</button>
      `;
      empty.querySelector('#btn-empty-draw-seen')?.addEventListener('click', () => {
        drawEncouragementCard();
        document.getElementById('gacha-card-display')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    } else {
      empty.innerHTML = `
        <p>${escapeHtml(tr('收藏簿暫時空空的～抽出喜歡的家長打氣卡後，按「☆ 收藏這張卡」就能永遠留在這裡重溫！', 'Your collection is empty — draw a card you love and tap "☆ Save Card" to keep it here!'))}</p>
        <button type="button" class="btn btn-accent btn-sm" id="btn-empty-draw-fav">${escapeHtml(tr('✨ 立即抽一張打氣卡', '✨ Draw a Card Now'))}</button>
      `;
      empty.querySelector('#btn-empty-draw-fav')?.addEventListener('click', () => {
        drawEncouragementCard();
        document.getElementById('gacha-card-display')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
    gridEl.appendChild(empty);
    return;
  }

  items.forEach(item => {
    const isFav = col.favoriteIds.includes(item.id);
    const card = document.createElement('article');
    card.className = 'saved-quote-card';
    card.innerHTML = `
      <div class="saved-quote-media">
        <img
          class="saved-quote-img"
          src="${escapeHtml(toImgSrc(item.illustration))}"
          alt="${escapeHtml(tText(item.illustrationAlt))}"
          loading="lazy"
          decoding="async"
        >
      </div>
      <div class="saved-quote-body">
        <div class="saved-quote-meta">
          <span class="badge badge-amber">${escapeHtml(tText(item.tag))}</span>
          <span class="saved-quote-author">${escapeHtml(tText(item.author))}</span>
        </div>
        <p class="saved-quote-message">${escapeHtml(tText(item.message))}</p>
        <div class="saved-quote-actions">
          <button
            type="button"
            class="btn btn-sm ${isFav ? 'btn-fav-active' : 'btn-outline'}"
            data-action="toggle-fav"
            aria-pressed="${isFav ? 'true' : 'false'}"
          >${escapeHtml(isFav ? tr('⭐ 已收藏', '⭐ Saved') : tr('☆ 收藏', '☆ Save'))}</button>
          <button
            type="button"
            class="btn btn-soft btn-sm"
            data-action="replay"
          >${escapeHtml(tr('🎁 放回上方重溫', '🎁 View on Stage'))}</button>
        </div>
      </div>
    `;

    const imgEl = card.querySelector('.saved-quote-img');
    if (imgEl) {
      imgEl.onerror = () => {
        if (imgEl.dataset.fallbackApplied === '1') return;
        imgEl.dataset.fallbackApplied = '1';
        imgEl.src = toImgSrc(DEFAULT_GACHA_ILLUSTRATION);
      };
    }

    card.querySelector('[data-action="toggle-fav"]')?.addEventListener('click', () => {
      toggleFavoriteQuote(item.id);
    });
    card.querySelector('[data-action="replay"]')?.addEventListener('click', () => {
      displayQuoteInStage(item, { animate: true, confetti: false, recordSeen: false });
      document.getElementById('gacha-card-display')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    gridEl.appendChild(card);
  });
}

export function renderCustomQuotes() {
  const state = getState();
  const countEl = document.getElementById('custom-quotes-count');
  const listEl = document.getElementById('custom-quotes-list');
  if (!listEl) return;

  if (countEl) countEl.textContent = String(state.customQuotes.length);
  listEl.innerHTML = '';

  if (state.customQuotes.length === 0) {
    listEl.innerHTML = `<p class="helper-text">${escapeHtml(tr('暫未新增自訂卡片，爸媽可以隨時寫張新打氣卡給同學抽！', 'No custom cards yet — teachers can add a warm encouragement card anytime!'))}</p>`;
    return;
  }

  state.customQuotes.forEach((q, idx) => {
    const row = document.createElement('div');
    row.className = 'custom-quote-item';
    row.innerHTML = `
      <div>
        <strong>${escapeHtml(q.author)}</strong> · <span class="badge badge-amber">${escapeHtml(q.tag || tr('加油', 'Boost'))}</span>
        <div style="margin-top:4px;">${escapeHtml(q.message)}</div>
      </div>
      <button type="button" class="btn btn-danger-ghost btn-sm" aria-label="${escapeHtml(tr('刪除打氣卡', 'Delete card'))}">✕</button>
    `;
    row.querySelector('.btn-danger-ghost').addEventListener('click', () => {
      const removed = state.customQuotes[idx];
      if (removed) {
        const col = ensureCollection(state);
        if (col.favoriteIds.includes(removed.id) || col.seenIds.includes(removed.id)) {
          col.snapshots[removed.id] = makeQuoteSnapshot(removed);
        }
      }
      state.customQuotes.splice(idx, 1);
      saveState();
      renderCustomQuotes();
      updateFavoriteButtonState();
      renderQuoteCollection();
    });
    listEl.appendChild(row);
  });
}

// 4-7-8 Breathing State Machine
function clearBreathingTimers() {
  breathTimeoutIds.forEach(id => clearTimeout(id));
  breathTimeoutIds = [];
  if (breathCountdownId) {
    clearInterval(breathCountdownId);
    breathCountdownId = null;
  }
}

export function stopBreathing() {
  breathRunning = false;
  clearBreathingTimers();
  const circle = document.getElementById('breath-circle');
  const phaseEl = document.getElementById('breath-phase-label');
  const countEl = document.getElementById('breath-countdown');
  const btn = document.getElementById('btn-breath-toggle');
  if (circle) circle.className = 'breath-circle';
  if (phaseEl) phaseEl.textContent = tr('準備開始', 'Ready');
  if (countEl) countEl.textContent = '4-7-8';
  if (btn) btn.textContent = tr('🌬️ 開始深呼吸引導', '🌬️ Start Breathing');
}

function runBreathPhase(label, seconds, className) {
  const circle = document.getElementById('breath-circle');
  const phaseEl = document.getElementById('breath-phase-label');
  const countEl = document.getElementById('breath-countdown');
  if (!circle || !phaseEl || !countEl) return;

  circle.className = `breath-circle ${className}`;
  phaseEl.textContent = label;
  let left = seconds;
  countEl.textContent = `${left}s`;

  if (breathCountdownId) clearInterval(breathCountdownId);
  breathCountdownId = setInterval(() => {
    left -= 1;
    if (left > 0) {
      countEl.textContent = `${left}s`;
    }
  }, 1000);
}

function runBreathCycle() {
  if (!breathRunning) return;
  clearBreathingTimers();

  runBreathPhase(tr('慢慢用鼻吸氣', 'Inhale slowly'), 4, 'phase-inhale');

  breathTimeoutIds.push(setTimeout(() => {
    if (!breathRunning) return;
    runBreathPhase(tr('輕輕閉氣', 'Hold gently'), 7, 'phase-hold');
  }, 4000));

  breathTimeoutIds.push(setTimeout(() => {
    if (!breathRunning) return;
    runBreathPhase(tr('用口緩緩呼氣', 'Exhale softly'), 8, 'phase-exhale');
  }, 11000));

  breathTimeoutIds.push(setTimeout(() => {
    if (!breathRunning) return;
    breathCycles += 1;
    document.getElementById('breath-cycle-count').textContent = tr(
      `已完成 ${breathCycles} 個循環`,
      `${breathCycles} cycle(s) completed`
    );
    recordDailyActivity('breath');
    runBreathCycle();
  }, 19000));
}

export function renderRelaxTips() {
  const seedData = getSeedData();
  const container = document.getElementById('relax-tips-list');
  if (!container) return;
  container.innerHTML = (seedData.encouragements.relaxTips || []).map(t => `
    <div class="relax-tip-card">
      <h4>🌿 ${escapeHtml(tText(t.title))}</h4>
      <p>${escapeHtml(tText(t.detail))}</p>
    </div>
  `).join('');
}

export function renderAchievements() {
  const state = getState();
  const wall = document.getElementById('achievements-wall');
  const badge = document.getElementById('achievements-count-badge');
  if (!wall) return;

  badge.textContent = tr(`已累積 ${state.achievements.length} 個進步`, `${state.achievements.length} wins logged`);
  wall.innerHTML = '';

  if (state.achievements.length === 0) {
    wall.innerHTML = `<div class="empty-state">${escapeHtml(tr('尚未記錄成就，每次練習完就在上面記下一個小進步吧！', 'No wins logged yet — record a small step after your next practice!'))}</div>`;
    return;
  }

  state.achievements.forEach((ach, idx) => {
    const card = document.createElement('article');
    card.className = 'achievement-item';
    card.innerHTML = `
      <div class="achievement-top">
        <span class="badge badge-mint">${escapeHtml(tEnum('achievementTag', ach.tag))}</span>
        <span class="achievement-date">${escapeHtml(ach.date)}</span>
      </div>
      <p class="achievement-note">${escapeHtml(tText(ach.note))}</p>
      <div class="achievement-bottom">
        <span>${escapeHtml(ach.stars || '⭐⭐⭐')}</span>
        <button type="button" class="btn btn-danger-ghost btn-sm" aria-label="${escapeHtml(tr('刪除紀錄', 'Delete win'))}">${escapeHtml(tr('刪除', 'Delete'))}</button>
      </div>
    `;
    card.querySelector('.btn-danger-ghost').addEventListener('click', () => {
      state.achievements.splice(idx, 1);
      saveState();
      renderAchievements();
    });
    wall.appendChild(card);
  });
}

export function setupRelaxZone() {
  on('achievements:changed', renderAchievements);

  document.getElementById('btn-draw-gacha')?.addEventListener('click', drawEncouragementCard);

  document.getElementById('btn-favorite-gacha')?.addEventListener('click', () => {
    if (!currentQuoteId) return;
    toggleFavoriteQuote(currentQuoteId);
  });

  document.getElementById('btn-jump-collection')?.addEventListener('click', () => {
    document.getElementById('saved-quotes-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  document.getElementById('collection-filter-group')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-collection-view]');
    if (!btn) return;
    setCollectionView(btn.dataset.collectionView);
  });

  const quoteForm = document.getElementById('add-quote-form');
  document.getElementById('btn-toggle-add-quote')?.addEventListener('click', () => {
    quoteForm?.classList.toggle('hidden');
  });
  document.getElementById('btn-cancel-quote')?.addEventListener('click', () => {
    quoteForm?.classList.add('hidden');
  });

  quoteForm?.addEventListener('submit', e => {
    e.preventDefault();
    const state = getState();
    const author = document.getElementById('quote-author').value.trim();
    const tag = document.getElementById('quote-tag').value.trim() || tr('爸媽的話', "Teacher's Note");
    const message = document.getElementById('quote-message').value.trim();
    const illustration = normalizeIllustrationPath(document.getElementById('quote-illustration')?.value);
    if (!author || !message) return;

    const newQuote = {
      id: `enc-custom-${Date.now()}`,
      author,
      tag,
      message,
      illustration,
      illustrationAlt: ILLUSTRATION_ALT_MAP[illustration] || DEFAULT_GACHA_ALT
    };
    state.customQuotes.unshift(newQuote);
    saveState();
    renderCustomQuotes();
    quoteForm.reset();
    quoteForm.classList.add('hidden');

    displayQuoteInStage(newQuote, { animate: true, confetti: true, recordSeen: true });
    showToast(tr('💛 家長打氣卡已放入扭蛋機！', '💛 Custom card added to the Boost Capsule!'));
  });

  document.getElementById('btn-breath-toggle')?.addEventListener('click', () => {
    if (breathRunning) {
      stopBreathing();
    } else {
      breathRunning = true;
      document.getElementById('btn-breath-toggle').textContent = tr('⏹️ 停止呼吸引導', '⏹️ Stop Breathing');
      runBreathCycle();
    }
  });

  const achDateInput = document.getElementById('ach-date');
  if (achDateInput) achDateInput.value = getDateOffsetISO(0);

  document.getElementById('achievement-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const state = getState();
    const date = document.getElementById('ach-date').value || getDateOffsetISO(0);
    const tag = document.getElementById('ach-tag').value;
    const stars = document.getElementById('ach-stars').value;
    const note = document.getElementById('ach-note').value.trim();
    if (!note) return;

    state.achievements.unshift({
      id: `ach-${Date.now()}`,
      date,
      tag,
      stars,
      note
    });
    document.getElementById('ach-note').value = '';
    saveState();
    renderAchievements();
    showToast(tr('🏆 已貼上進步成就牆！', '🏆 Posted to your Win Wall!'));
  });
}

export const relaxTab = {
  id: 'relax',
  init: setupRelaxZone,
  render() {
    const active = currentQuoteId ? resolveQuoteById(currentQuoteId) : null;
    if (!active) {
      resetStageToWelcome();
    } else {
      displayQuoteInStage(active, { animate: false, confetti: false, recordSeen: false });
    }
    const cycleEl = document.getElementById('breath-cycle-count');
    if (cycleEl) {
      cycleEl.textContent = tr(`已完成 ${breathCycles} 個循環`, `${breathCycles} cycle(s) completed`);
    }
    if (!breathRunning) {
      const phaseEl = document.getElementById('breath-phase-label');
      const btn = document.getElementById('btn-breath-toggle');
      if (phaseEl) phaseEl.textContent = tr('準備開始', 'Ready');
      if (btn) btn.textContent = tr('🌬️ 開始深呼吸引導', '🌬️ Start Breathing');
    }
    renderCustomQuotes();
    renderQuoteCollection();
    renderRelaxTips();
    renderAchievements();
  },
  onDeactivate() {
    if (breathRunning) {
      stopBreathing();
    }
  }
};
