/* Exact same-origin static resources only. No REST, audio, or credential URLs. */
'use strict';
const STATIC = /* BUILD_ASSETS */ [];
const FALLBACK = ['./index.html', './manifest.webmanifest', './images/pwa-180.png', './images/pwa-192.png', './images/pwa-512.png'];
const ASSETS = STATIC.length ? STATIC : FALLBACK;
const scopeURL = self.registration.scope;
const allowed = new Set(ASSETS.map(path => new URL(path, scopeURL).href));
// The asset list includes a content-hashed app script in the offline build.
const version = /* BUILD_VERSION */ 'source-v1';
const prefix = 'jamstash-shell:' + scopeURL + ':';
const cacheName = prefix + version;
self.addEventListener('install', event => {
    event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(ASSETS.map(path => new Request(new URL(path, scopeURL), {cache: 'reload'})))));
});
self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
    const request = event.request, url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== new URL(scopeURL).origin || url.search || request.headers.has('range')) { return; }
    if (request.mode === 'navigate' && (url.href === scopeURL || url.href === new URL('index.html', scopeURL).href)) {
        event.respondWith(fetch(request).catch(() => caches.open(cacheName).then(cache => cache.match(new URL('index.html', scopeURL).href))));
        return;
    }
    if (!allowed.has(url.href)) { return; }
    event.respondWith(fetch(request).catch(() => caches.open(cacheName).then(cache => cache.match(request))));
});
