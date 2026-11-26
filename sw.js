// The service worker: lets the installed game start with no connection.
//
// Network first: when online, every file comes fresh from the server (the
// server sends Cache-Control: no-cache, so an unchanged file is a cheap 304),
// which means a new deploy is live on the next launch with no version to bump.
// Every good answer is also kept in the cache; when the network fails or is
// too slow, the cached copy is used instead.
//
// Bump CACHE only when this file's caching rules change; the activate step
// then drops the old cache.
const CACHE = 'funkymonkey-v1';
const NETWORK_TIMEOUT_MS = 4000;

// What the game needs to start and play offline, even before it has fetched it once.
const CORE = [
  './',
  'manifest.webmanifest',
  'favicon.svg',
  'src/main.js',
  'src/sim.js',
  'src/render.js',
  'src/monkey.js',
  'src/sfx.js',
  'src/tune.js',
  'src/meta.js',
  'assets/bg-jungle-tall.jpg',
  'assets/leaves-band.png',
  'assets/icon-180.png',
  'assets/icon-192.png',
  'assets/favicon-32.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(CORE.map((path) => new Request(path, { cache: 'no-cache' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('funkymonkey-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // The page itself is stored under './' so it opens offline whatever query the launch adds.
  const key = request.mode === 'navigate' ? new URL('./', self.registration.scope).href : request;
  event.respondWith(networkFirst(request, key));
});

async function networkFirst(request, key) {
  const cache = await caches.open(CACHE);
  const fromNetwork = fetch(request).then((response) => {
    if (response.ok) cache.put(key, response.clone());
    return response;
  });
  // Keep the network answer for the cache even if the cached copy is served first.
  fromNetwork.catch(() => {});
  const late = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT_MS));
  try {
    const first = await Promise.race([fromNetwork, late.then(() => null)]);
    if (first) return first;
  } catch {
    // Offline: fall through to the cache.
  }
  const cached = await cache.match(key);
  return cached || fromNetwork;
}
