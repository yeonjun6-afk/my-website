// 저장해 둔 파일로 바로 열고, 뒤에서 새 버전을 받아 다음 실행 때 적용한다.
// 파일을 추가하거나 이름을 바꾸면 FILES도 고치고 CACHE 숫자를 올린다.
const CACHE = 'health-log-11';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/ai.js', 'js/app.js', 'js/calc.js', 'js/exercises.js', 'js/food.js', 'js/history.js', 'js/settings.js', 'js/store.js', 'js/ui.js', 'js/weight.js', 'js/workout.js',
  'fonts/rajdhani-300.woff2', 'fonts/rajdhani-500.woff2', 'fonts/rajdhani-600.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('health-log-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request.url, { cache: 'no-cache' }).then(async (r) => {
      if (r.ok) await cache.put(e.request, r.clone());
      return r;
    });
    if (!hit) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return hit;
  })());
});
