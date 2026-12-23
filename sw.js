const CACHE = 'sawyergames-mythology-v108';
const FILES = ['./battlefield-v08/BTN_ABILITY.webp','./battlefield-v08/ABILITY_USED.webp','./abilities-v107.js','./ability-cinematics-v108.css','./ability-cinematics-v108.js','./asset-ready-v107.js','./combat-v107.css','./combat-v108.js','./divine-v108.js','./duel-rules-v107.js','./effect-scenes-v107.js','./effect-trace-v107.js','./engine-test-v108.html','./fate-v107.js','./friend-link-v107.js','./friends-v107.css','./friends-v108.js','./game-v107.js','./profile-v107.html','./profile-v107.js','./structure-art-v107.js','./ui-v108.css','./warrior-portraits-v107.js','./','./index.html','./logo-front-v085.webp','./secret-packs-v107.js','./secret-packs-v107.css','./secret-packs/pack.webp','./secret-packs/GR-001.webp','./secret-packs/GR-002.webp','./secret-packs/GR-003.webp','./secret-packs/wall.webp'];
self.addEventListener('install', event => {event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(url=>new Request(url,{cache:'reload'})))).then(async()=>{
  const cache=await caches.open(CACHE);
  const optional=['./manifest.webmanifest','./icon-192.png','./icon-512.png','./logo.webp'];
  await Promise.allSettled(optional.map(path=>cache.add(new Request(path,{cache:'reload'}))));
  return self.skipWaiting();
 }));});
self.addEventListener('activate', event => {event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('sawyergames-mythology-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));});
self.addEventListener('fetch', event => {
 if(event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
 if(event.request.mode === 'navigate') {event.respondWith(fetch(event.request).catch(() => caches.open(CACHE).then(c=>c.match('./index.html')))); return;}
 event.respondWith(caches.open(CACHE).then(c=>c.match(event.request)).then(cached => cached || fetch(event.request)));
});