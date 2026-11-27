const CACHE_PREFIX = 'boobaba-';
const VERSION = new URL(self.location.href).searchParams.get('v') || 'unversioned';
const CACHE_NAME = `${CACHE_PREFIX}${VERSION}`;
const SHELL = [
  './',
  './index.html',
  './styles.css?v=1.1.0',
  './app.js?v=1.1.0',
  './track.js?v=1.1.0',
  './sound.js?v=1.1.0',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-180.png',
  './train-transparent.png',
  './audio/train.mp3',
  './audio/whistle.mp3',
  './audio/bear.mp3',
  './audio/rabbit.mp3',
  './audio/fox.mp3',
  './audio/panda.mp3',
  './audio/frog.mp3',
  './audio/cat.mp3',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(caches.match(request).then(cached => cached || fetch(request)));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request, { cache: 'no-store' });
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw error;
  }
}
