const CACHE = 'vibelyri-v3';
const ASSETS = ['./','./index.html','./style.css','./app.js','./manifest.webmanifest','./favicon.svg'];
self.addEventListener('install', event => event.waitUntil((async () => { const cache = await caches.open(CACHE); await cache.addAll(ASSETS); await self.skipWaiting(); })()));
self.addEventListener('activate', event => event.waitUntil((async () => { const keys = await caches.keys(); await Promise.all(keys.filter(key => key.startsWith('vibelyri-') && key !== CACHE).map(key => caches.delete(key))); await self.clients.claim(); })()));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const isNavigation = event.request.mode === 'navigate';
    if (isNavigation) {
      try { const response = await fetch(event.request, { cache: 'no-store' }); const copy = response.clone(); caches.open(CACHE).then(cache => cache.put('./index.html', copy)); return response; }
      catch { return (await caches.match('./index.html')) || Response.error(); }
    }
    const cached = await caches.match(event.request);
    if (cached) return cached;
    const response = await fetch(event.request);
    if (response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(event.request, copy)); }
    return response;
  })());
});