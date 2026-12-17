const CACHE = 'sawyergames-mythology-v096';
const FILES = ['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./logo.webp','./logo-front-v085.webp'];
self.addEventListener('install', event => {event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate', event => {event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('sawyergames-mythology-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));});
self.addEventListener('fetch', event => {
 if(event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
 if(event.request.mode === 'navigate') {event.respondWith(fetch(event.request).catch(() => caches.open(CACHE).then(c=>c.match('./index.html')))); return;}
 event.respondWith(caches.open(CACHE).then(c=>c.match(event.request)).then(cached => cached || fetch(event.request)));
});