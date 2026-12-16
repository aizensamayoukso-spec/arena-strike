// Service worker: makes the game work OFFLINE and handles updates.
// EVERY release: change VERSION below (and APP_VERSION in pwa.js, and version.json).
const VERSION = '1.0.0';
const CACHE = 'arena-strike-' + VERSION;

// List EVERY file the game needs (code, models, textures, sounds, fonts).
// Missing files are skipped safely, but anything not listed here will NOT work offline.
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './pwa.js',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png'
  // ADD the game files here, for example: './game.js', './style.css', './audio/shot.ogg', ...
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // add one by one so a single missing file never breaks the installation
    await Promise.all(ASSETS.map(async (url) => {
      try { const res = await fetch(url, { cache: 'reload' }); if (res && res.ok) await cache.put(url, res); } catch (e) { /* skip */ }
    }));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('arena-strike-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;           // never touch other sites (multiplayer, fonts...)

  // version.json must always come from the network (that is how updates and the kill-switch work)
  if (url.pathname.endsWith('/version.json')) {
    event.respondWith(fetch(req, { cache: 'no-store' }).catch(() => new Response('{}', { headers: { 'Content-Type': 'application/json' } })));
    return;
  }

  // pages: network first, fall back to the cache (so updates show up, and offline still works)
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try { return await fetch(req); }
      catch (e) { return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error(); }
    })());
    return;
  }

  // everything else: cache first, then network (and remember it)
  event.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok) { const c = await caches.open(CACHE); c.put(req, res.clone()); }
      return res;
    } catch (e) { return Response.error(); }
  })());
});
