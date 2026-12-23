// 離線使用：安裝時把整個 APP 存進手機，之後沒網路也能開
// 同一個網址底下還有別的網站，所以只處理自己的快取（plib- 開頭）
const VERSION = '7c0954d6cc';
const CACHE = 'plib-' + VERSION;
const ASSETS = ["./","app.css","app.js","art.js","books.json","boot.js","cover.css","cover.js","fonts/OFL.txt","fonts/serif.woff2","icons/apple-180.png","icons/icon-192.png","icons/icon.svg","ink.png","manifest.webmanifest","reel.js","stamp.js"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('plib-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'update') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' && (await c.match('./')));
      return hit || fetch(req);
    })
  );
});
