// 항상 서버의 새 파일을 먼저 쓰고, 인터넷이 끊겼을 때만 보관해 둔 것을 쓴다.
// 상위 폴더(헬스 일지)의 sw.js가 이 앱을 옛 버전으로 붙잡지 않게 막는 역할도 한다.
const CACHE = 'date-places-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((ks) => Promise.all(ks.filter((k) => k.startsWith('date-places-') && k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(e.request.url, { cache: 'no-cache' });
      if (r.ok) e.waitUntil(cache.put(e.request, r.clone()));
      return r;
    } catch (err) {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
