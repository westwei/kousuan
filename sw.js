const base = new URL('./', self.location.href);
const prefix = 'math-star:' + base.pathname + ':';
const version = prefix + 'v1';
const home = new URL('index.html', base).href;
const assets = ['index.html','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png']
  .map(file => new URL(file, base).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    await cache.addAll(assets.map(url => new Request(url, {cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(key => key.startsWith(prefix) && key !== version)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = url.hash = '';
  const key = url.href === base.href ? home : url.href;
  if (!assets.includes(key)) return;
  const cache = caches.open(version);
  const fresh = fetch(event.request).then(async response => {
    if (response.ok && !response.redirected) {
      await (await cache).put(key, response.clone()).catch(() => {});
    }
    return response;
  });
  event.waitUntil(fresh.catch(() => {}));
  event.respondWith((async () => {
    const stored = await (await cache).match(key);
    if (!stored) return fresh;
    return Promise.race([
      fresh.then(response => response.ok ? response : stored).catch(() => stored),
      new Promise(resolve => setTimeout(() => resolve(stored), 1500))
    ]);
  })());
});
