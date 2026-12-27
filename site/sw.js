'use strict';
// A project Pages origin can host several apps. Each scope owns only its cache.
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'math-club::' + encodeURIComponent(SCOPE.href) + '::';
const CACHE = PREFIX + '1.3.0';
const files = ['index.html','app.js','engine.js','profile.js','avatar-boy.svg','avatar-girl.svg','style.css','manifest.webmanifest','icon-192.png','icon-512.png'];
const assets = new Set(files.map(file => new URL(file, SCOPE).href));
const index = new URL('index.html', SCOPE).href;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll([...assets].map(url => new Request(url, {cache:'reload',credentials:'same-origin'})))
  ));
  // Wait for existing clients to close before activating a new version.
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;
  const isAppNavigation = req.mode === 'navigate' &&
    (url.pathname === SCOPE.pathname || url.pathname === new URL(index).pathname);
  if (!isAppNavigation && !assets.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(isAppNavigation ? index : req)) || fetch(req);
  })());
});
