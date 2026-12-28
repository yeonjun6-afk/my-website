// 화면 파일만 보관한다. 지출 기록 요청(다른 주소)은 건드리지 않는다. 파일을 고치면 CACHE 숫자를 올린다.
const CACHE = 'gagyebu-1';
const FILES = ['./', 'style.css', 'app.js', 'calc.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE)
  .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((ks) => Promise.all(ks.filter((k) => k.startsWith('gagyebu-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// 새 파일을 먼저 받고, 안 되면 보관한 것을 쓴다
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(async (r) => {
    if (r.ok) { const copy = r.clone(); (await caches.open(CACHE)).put(e.request, copy); }
    return r;
  }).catch(async () => (await caches.open(CACHE)).match(e.request, { ignoreSearch: true })));
});
