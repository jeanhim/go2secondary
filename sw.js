/* ==========================================================================
   go2secondary — Service Worker (Offline App Shell + Fresh Network-First)
   ========================================================================== */

const CACHE_NAME = 'go2secondary-shell-v1';
const RUNTIME_CACHE = 'go2secondary-runtime-v1';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './css/core/base.css',
  './css/core/modals-footer.css',
  './css/core/print.css',
  './css/core/responsive.css',
  './css/tabs/dashboard.css',
  './css/tabs/practice.css',
  './css/tabs/prep.css',
  './css/tabs/profile.css',
  './css/tabs/relax.css',
  './css/tabs/schools.css',
  './css/tabs/skills.css',
  './css/tabs/wishing-well.css',
  './js/app.js',
  './js/core/backup.js',
  './js/core/events.js',
  './js/core/fallback-data.js',
  './js/core/i18n-en.js',
  './js/core/i18n.js',
  './js/core/passport.js',
  './js/core/pin-settings.js',
  './js/core/pwa.js',
  './js/core/store.js',
  './js/core/ui.js',
  './js/core/ui-primitives.js',
  './js/core/utils.js',
  './js/core/zh-convert.js',
  './js/tabs/dashboard.js',
  './js/tabs/practice.js',
  './js/tabs/prep.js',
  './js/tabs/prep-news-fallback.js',
  './js/tabs/prep-news-service.js',
  './js/tabs/profile.js',
  './js/tabs/relax.js',
  './js/tabs/schools.js',
  './js/tabs/skills.js',
  './js/tabs/wishing-well.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/mascots/gengar-basketball.webp',
  './assets/mascots/gengar-book.webp',
  './assets/mascots/gengar-cheer-pair.webp',
  './assets/mascots/gengar-fistpump.webp',
  './assets/mascots/gengar-interview.webp',
  './assets/mascots/gengar-jump.webp',
  './assets/mascots/gengar-magic.webp',
  './assets/mascots/gengar-mic.webp',
  './assets/mascots/gengar-palette.webp',
  './assets/mascots/gengar-peace.webp',
  './assets/mascots/gengar-pencil.webp',
  './assets/mascots/gengar-pompom.webp',
  './assets/mascots/gengar-pray.webp',
  './assets/mascots/gengar-relax.webp',
  './assets/mascots/gengar-sprint.webp',
  './assets/mascots/gengar-trophy.webp',
  './assets/encouragements/enc-01.webp',
  './assets/encouragements/enc-02.webp',
  './assets/encouragements/enc-03.webp',
  './assets/encouragements/enc-04.webp',
  './assets/encouragements/enc-05.webp',
  './assets/encouragements/enc-06.webp',
  './assets/encouragements/enc-07.webp',
  './assets/encouragements/enc-08.webp',
  './assets/encouragements/enc-09.webp',
  './assets/encouragements/enc-10.webp',
  './assets/encouragements/enc-11.webp',
  './assets/encouragements/enc-12.webp',
  './assets/encouragements/gacha-cover.webp',
  './data/questions.json',
  './data/schools.json',
  './data/reading-picture.json',
  './data/daily-teacher-qa.json',
  './data/encouragements.json',
  './data/prep.json',
  './data/wishing-well-config.json'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.allSettled(
        PRECACHE_URLS.map(url =>
          fetch(url, { cache: 'reload' }).then(res => {
            if (res && res.ok) return cache.put(url, res);
            return null;
          })
        )
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(k => k !== CACHE_NAME && k !== RUNTIME_CACHE)
          .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

function isNetworkFirstRequest(request, url) {
  if (request.mode === 'navigate') return true;
  const p = url.pathname;
  if (p.endsWith('.html') || p.endsWith('.js') || p.endsWith('.css') || p.endsWith('manifest.webmanifest')) {
    return true;
  }
  if (p.includes('/data/daily-news.json') || p.includes('/data/news-archive/')) {
    return true;
  }
  return false;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (isNetworkFirstRequest(request, url)) {
    event.respondWith(
      fetch(request)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(RUNTIME_CACHE).then(cache => cache.put(request, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(request).then(cached => {
            if (cached) return cached;
            if (request.mode === 'navigate') {
              return caches.match('./index.html');
            }
            return new Response('', { status: 503, statusText: 'Offline' });
          })
        )
    );
    return;
  }

  // Cache-First with background refresh for images & static JSON datasets
  event.respondWith(
    caches.match(request).then(cached => {
      const networkFetch = fetch(request)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(RUNTIME_CACHE).then(cache => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => cached || new Response('', { status: 503, statusText: 'Offline' }));
      return cached || networkFetch;
    })
  );
});
