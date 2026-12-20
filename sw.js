const CACHE_VERSION = 'godhuli-v7'; // Bump version to force refresh
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const ASSET_CACHE = `${CACHE_VERSION}-assets`;

// Put all page HTML and CSS into precache so they are available immediately after install
const SHELL_FILES = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon_192.png',
  './icons/icon_512.png',

  // Snake
  './SnakeSelectionPage/SnakeSelectionIndex.html',
  './SnakeSelectionPage/SnakeSelectionStyle.css',
  './SnakeGamePage/PlaySnakeWithBotPage/PlaySnakeWithBotIndex.html',
  './SnakeGamePage/PlaySnakeWithFriendPage/PlaySnakeWithFriendIndex.html',
  './SnakeGamePage/PlaySnakeOnlinePage/PlaySnakeOnlineIndex.html',
  './SnakeGamePage/PlaySnakeOnlinePage/PlaySnakeOnlineStyle.css',
  './SnakeGamePage/PlaySnakeWithBotPage/PlaySnakeWithBotStyle.css',
  './SnakeGamePage/PlaySnakeWithFriendPage/PlaySnakeWithFriendStyle.css',
  
  // Ludo
  './LudoSelectionPage/LudoSelectionIndex.html',
  './LudoSelectionPage/LudoSelectionStyle.css',
  './LudoGamePage/PlayLudoWithBotPage/PlayLudoWithBotIndex.html',
  './LudoGamePage/PlayLudoWithFriendPage/PlayLudoWithFriendIndex.html',
  './LudoGamePage/PlayLudoOnlinePage/PlayLudoOnlineIndex.html',
  './LudoGamePage/PlayLudoOnlinePage/PlayLudoOnlineStyle.css',
  './LudoGamePage/PlayLudoWithBotPage/PlayLudoWithBotStyle.css',
  './LudoGamePage/PlayLudoWithFriendPage/PlayLudoWithFriendStyle.css',
  
];

// Install Event
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.all(
        SHELL_FILES.map((url) =>
          cache.add(new Request(url, { cache: 'reload' }))
            .catch((err) => console.warn('[SW] Could not cache:', url, err))
        )
      );
      await self.skipWaiting();
    })()
  );
});

// Activate Event
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          // Delete all old caches that are not the current shell/asset cache (no prefix restriction)
          .filter((key) => key !== SHELL_CACHE && key !== ASSET_CACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

// Fetch Event
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigation / HTML: Network First, fallback to cache
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match('./index.html'))
        )
    );
    return;
  }

  // Assets (CSS/JS/images): Cache First, then network, and cache the result
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(ASSET_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          // If a CSS/JS request fails, return an empty 404 instead of an unhandled rejection
          return new Response('', { status: 404 });
        });
    })
  );
});