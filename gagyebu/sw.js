// 화면 파일을 보관해 인터넷 없이도 열리게 한다. 파일을 고치면 CACHE 숫자를 올린다.
const CACHE = 'gagyebu-5';
const FILES = ['./', 'style.css', 'app.js', 'calc.js', 'store.js', 'importer.js', 'files.js', 'ai.js', 'inbox.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE)
  .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((ks) => Promise.all(ks.filter((k) => k.startsWith('gagyebu-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// 새 파일을 먼저 받고, 3초 안에 안 오거나 끊기면 보관한 것을 쓴다
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(e.request, { cache: 'no-cache' }).then(async (r) => { if (r.ok) await cache.put(e.request, r.clone()); return r; });
    const hit = await cache.match(e.request, { ignoreSearch: true });
    if (!hit) return net;
    return Promise.race([net.catch(() => hit), new Promise((ok) => setTimeout(ok, 3000, hit))]);
  })());
});
