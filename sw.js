const CACHE_VERSION = 'godhuli-v16'; // Bumped to force caching of all newly added assets
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const ASSET_CACHE = `${CACHE_VERSION}-assets`;

// Core HTML, CSS, JS, Images, and Audio required for full offline play
const SHELL_FILES = [
  './',
  './index.html',
  './manifest.json',
  './style.css',
  './Message-1.js',

  // Icons & Boards
  './icons/icon_192.png',
  './icons/icon_512.png',
  './icons/ludo_board.jpg',
  './icons/snake_board.jpg',
  './icons/baghchal_board.jpg',
  './icons/checker_board.jpg',
  './icons/katakuti_board_1.jpg',
  './icons/katakuti_board_2.jpg',
  './icons/katakuti_board_3.jpg',

  // Sound Effects
  './Sound/dice-roll.mp3',
  './Sound/game-over.mp3',
  './Sound/home.mp3',
  './Sound/kill.mp3',
  './Sound/move.mp3',
  './Sound/penalty.mp3',
  './Sound/start.mp3',
  './Sound/swallow.mp3',
  './Sound/win.mp3',
  './Sound/roar.mp3',

  // Snake Selection
  './SnakeSelectionPage/SnakeSelectionIndex.html',
  './SnakeSelectionPage/SnakeSelectionStyle.css',

  // Snake Game Pages (HTML, CSS, JS, Bot Engine)
  './SnakeGamePage/PlaySnakeWithBotPage/PlaySnakeWithBotIndex.html',
  './SnakeGamePage/PlaySnakeWithBotPage/PlaySnakeWithBotStyle.css',
  './SnakeGamePage/PlaySnakeWithBotPage/PlaySnakeWithBotScript.js',
  './SnakeGamePage/PlaySnakeWithBotPage/SnakeBotEngine.js',

  './SnakeGamePage/PlaySnakeWithFriendPage/PlaySnakeWithFriendIndex.html',
  './SnakeGamePage/PlaySnakeWithFriendPage/PlaySnakeWithFriendStyle.css',
  './SnakeGamePage/PlaySnakeWithFriendPage/PlaySnakeWithFriendScript.js',

  './SnakeGamePage/PlaySnakeOnlinePage/PlaySnakeOnlineIndex.html',
  './SnakeGamePage/PlaySnakeOnlinePage/PlaySnakeOnlineStyle.css',
  './SnakeGamePage/PlaySnakeOnlinePage/PlaySnakeOnlineScript.js',
  './SnakeGamePage/PlaySnakeOnlinePage/SnakeBotEngine.js',

  // Baghchal Selection
  './BaghchalSelectionPage/BaghchalSelectionIndex.html',
  './BaghchalSelectionPage/BaghchalSelectionStyle.css',

  // Baghchal Game Pages (HTML, CSS, JS, Bot Engine)
  './BaghchalGamePage/PlayBaghchalWithBotPage/PlayBaghchalWithBotIndex.html',
  './BaghchalGamePage/PlayBaghchalWithBotPage/PlayBaghchalWithBotStyle.css',
  './BaghchalGamePage/PlayBaghchalWithBotPage/PlayBaghchalWithBotScript.js',
  './BaghchalGamePage/PlayBaghchalWithBotPage/BaghchalBotEngine.js',

  './BaghchalGamePage/PlayBaghchalWithFriendPage/PlayBaghchalWithFriendIndex.html',
  './BaghchalGamePage/PlayBaghchalWithFriendPage/PlayBaghchalWithFriendStyle.css',
  './BaghchalGamePage/PlayBaghchalWithFriendPage/PlayBaghchalWithFriendScript.js',

  './BaghchalGamePage/PlayBaghchalOnlinePage/PlayBaghchalOnlineIndex.html',
  './BaghchalGamePage/PlayBaghchalOnlinePage/PlayBaghchalOnlineStyle.css',
  './BaghchalGamePage/PlayBaghchalOnlinePage/BaghchalBotEngine.js',

  // Checker Selection
  './CheckerSelectionPage/CheckerSelectionIndex.html',
  './CheckerSelectionPage/CheckerSelectionStyle.css',

  // Checker Game Pages (HTML, CSS, JS, Bot Engine)
  './CheckerGamePage/PlayCheckerWithBotPage/PlayCheckerWithBotIndex.html',
  './CheckerGamePage/PlayCheckerWithBotPage/PlayCheckerWithBotStyle.css',
  './CheckerGamePage/PlayCheckerWithBotPage/PlayCheckerWithBotScript.js',
  './CheckerGamePage/PlayCheckerWithBotPage/CheckerBotEngine.js',

  './CheckerGamePage/PlayCheckerWithFriendPage/PlayCheckerWithFriendIndex.html',
  './CheckerGamePage/PlayCheckerWithFriendPage/PlayCheckerWithFriendStyle.css',
  './CheckerGamePage/PlayCheckerWithFriendPage/PlayCheckerWithFriendScript.js',

  './CheckerGamePage/PlayCheckerOnlinePage/PlayCheckerOnlineIndex.html',
  './CheckerGamePage/PlayCheckerOnlinePage/PlayCheckerOnlineStyle.css',
  './CheckerGamePage/PlayCheckerOnlinePage/PlayCheckerOnlineScript.js',
  './CheckerGamePage/PlayCheckerOnlinePage/CheckerBotEngine.js',

  // Katakuti Selection
  './KatakutiSelectionPage/KatakutiSelectionIndex.html',
  './KatakutiSelectionPage/KatakutiSelectionStyle.css',

  // Katakuti Game Pages (HTML, CSS, JS, Bot Engine)
  './KatakutiGamePage/PlayKatakutiWithBotPage/PlayKatakutiWithBotIndex.html',
  './KatakutiGamePage/PlayKatakutiWithBotPage/PlayKatakutiWithBotStyle.css',
  './KatakutiGamePage/PlayKatakutiWithBotPage/PlayKatakutiWithBotScript.js',
  './KatakutiGamePage/PlayKatakutiWithBotPage/KatakutiBotEngine.js',

  './KatakutiGamePage/PlayKatakutiWithFriendPage/PlayKatakutiWithFriendIndex.html',
  './KatakutiGamePage/PlayKatakutiWithFriendPage/PlayKatakutiWithFriendStyle.css',
  './KatakutiGamePage/PlayKatakutiWithFriendPage/PlayKatakutiWithFriendScript.js',

  './KatakutiGamePage/PlayKatakutiOnlinePage/PlayKatakutiOnlineIndex.html',
  './KatakutiGamePage/PlayKatakutiOnlinePage/PlayKatakutiOnlineStyle.css',
  './KatakutiGamePage/PlayKatakutiOnlinePage/PlayKatakutiOnlineScript.js',
  './KatakutiGamePage/PlayKatakutiOnlinePage/KatakutiBotEngine.js',

  // Ludo Selection
  './LudoSelectionPage/LudoSelectionIndex.html',
  './LudoSelectionPage/LudoSelectionStyle.css',

  // Ludo Game Pages (HTML, CSS, JS, Bot Engine)
  './LudoGamePage/PlayLudoWithBotPage/PlayLudoWithBotIndex.html',
  './LudoGamePage/PlayLudoWithBotPage/PlayLudoWithBotStyle.css',
  './LudoGamePage/PlayLudoWithBotPage/PlayLudoWithBotScript.js',
  './LudoGamePage/PlayLudoWithBotPage/LudoBotEngine.js',

  './LudoGamePage/PlayLudoWithFriendPage/PlayLudoWithFriendIndex.html',
  './LudoGamePage/PlayLudoWithFriendPage/PlayLudoWithFriendStyle.css',
  './LudoGamePage/PlayLudoWithFriendPage/PlayLudoWithFriendScript.js',

  './LudoGamePage/PlayLudoOnlinePage/PlayLudoOnlineIndex.html',
  './LudoGamePage/PlayLudoOnlinePage/PlayLudoOnlineStyle.css',
  './LudoGamePage/PlayLudoOnlinePage/PlayLudoOnlineScript.js',
  './LudoGamePage/PlayLudoOnlinePage/LudoBotEngine.js'
];

// 1. Install Event: Precache all shell files & assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      console.log('[SW] Pre-caching all game files...');

      // Use individual add requests so one missing file doesn't fail the entire install
      await Promise.all(
        SHELL_FILES.map((url) =>
          cache
            .add(new Request(url, { cache: 'reload' }))
            .catch((err) => console.warn('[SW] Could not cache:', url, err))
        )
      );

      await self.skipWaiting();
    })()
  );
});

// 2. Activate Event: Clean up old caches and take control immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== ASSET_CACHE)
          .map((key) => {
            console.log('[SW] Deleting old cache:', key);
            return caches.delete(key);
          })
      );
      await self.clients.claim();
    })()
  );
});

// 3. Fetch Event: Offline-first strategy with background updates
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only handle GET requests
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Ignore cross-origin requests (e.g., external fonts, APIs, socket servers)
  if (url.origin !== self.location.origin) return;

  // A. Navigation / HTML requests: Cache First, fallback to Network
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) {
          // Optionally update cache in background when online
          fetch(request)
            .then((response) => {
              if (response && response.status === 200) {
                caches.open(SHELL_CACHE).then((cache) => cache.put(request, response.clone()));
              }
            })
            .catch(() => {}); // Ignore network error when offline
          return cached;
        }

        // Not in cache: try network, then fallback to root index.html
        try {
          const response = await fetch(request);
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        } catch (err) {
          const fallback = await caches.match('./index.html');
          if (fallback) return fallback;
          return new Response('Offline and page not cached.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain' }
          });
        }
      })()
    );
    return;
  }

  // B. Static Assets (CSS, JS, Images, Audio): Cache First, then Network
  event.respondWith(
    (async () => {
      // Check shell cache first, then asset cache
      const cached =
        (await caches.match(request)) ||
        (await caches.match(request, { ignoreSearch: true }));

      if (cached) {
        return cached;
      }

      // Not cached yet: fetch from network
      try {
        const response = await fetch(request);

        // Cache successful responses (including 200 OK and 206 Partial Content for audio)
        if (
          response &&
          (response.status === 200 || response.status === 206) &&
          response.type === 'basic'
        ) {
          const copy = response.clone();
          caches.open(ASSET_CACHE).then((cache) => cache.put(request, copy));
        }

        return response;
      } catch (err) {
        // Offline fallback for missing assets
        console.warn('[SW] Asset fetch failed offline:', request.url);
        return new Response('', { status: 404, statusText: 'Offline Asset Not Found' });
      }
    })()
  );
});