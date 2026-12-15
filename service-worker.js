const CACHE_PREFIX = 'boobaba-';
const VERSION = new URL(self.location.href).searchParams.get('v') || 'unversioned';
const CACHE_NAME = `${CACHE_PREFIX}${VERSION}`;
const ANIMALS = ['bear', 'rabbit', 'fox', 'panda', 'frog', 'cat'];
const SHELL = [
  './',
  './index.html',
  './?play=1',
  './privacy.html',
  './grown-ups.html',
  './grown-ups.js?v=1.3.0',
  './styles.css?v=1.3.0',
  './app.js?v=1.3.0',
  './album.js?v=1.3.0',
  './track.js?v=1.3.0',
  './sound.js?v=1.3.0',
  './jigsaw.js?v=1.3.0',
  './jigsaw-view.js?v=1.3.0',
  './wash.js?v=1.3.0',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-180.png',
  `./train-transparent.png?v=${VERSION}`,
  `./art/train/body.webp?v=${VERSION}`,
  `./art/train/wheel.webp?v=${VERSION}`,
  ...['home', 'ride', 'wash', 'station']
    .map(scene => `./art/scenery/${scene}.webp?v=${VERSION}`),
  `./art/scenery/ride-foreground.svg?v=${VERSION}`,
  ...['bubbles', 'sponge', 'rinse', 'jigsaw']
    .map(tool => `./art/tools/${tool}.webp?v=${VERSION}`),
  ...ANIMALS.map(animal => `./art/animals/${animal}.webp?v=${VERSION}`),
  ...['steam', 'passenger', 'freight']
    .map(scene => `./art/jigsaws/${scene}.webp?v=${VERSION}`),
  ...['train', 'whistle', 'tap', 'arrival', ...ANIMALS]
    .map(clip => `./audio/${clip}.mp3?v=${VERSION}`),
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

  event.respondWith(cachedAsset(request, url));
});

async function cachedAsset(request, url) {
  const cached = await caches.match(request);
  if (!cached) return fetch(request);
  const range = request.headers.get('Range');
  if (range && url.pathname.endsWith('.mp3')) return audioRange(cached, range);
  return cached;
}

async function audioRange(response, range) {
  // Safari probes MP3s with byte-range requests, including when playing from the cache.
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if (!match || (!match[1] && !match[2])) return response;

  const [, first, last] = match;
  const audio = await response.blob();
  const start = first ? Number(first) : Math.max(0, audio.size - Number(last));
  const end = first && last ? Math.min(Number(last), audio.size - 1) : audio.size - 1;
  if (start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${audio.size}` } });
  }
  return new Response(audio.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': audio.type || 'audio/mpeg',
      'Content-Range': `bytes ${start}-${end}/${audio.size}`,
      'Content-Length': String(end + 1 - start),
      'Accept-Ranges': 'bytes',
    },
  });
}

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
