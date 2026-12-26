const CACHE = 'sawyergames-mythology-v110';
const FILES = ['./piles-v110.js','./divine-ai-v110.js','./data/egypt-v110.json','./egypt-v110/cards/EG-001.webp','./egypt-v110/cards/BACK.webp','./ability-cues-v109.js','./ai-v110.js','./collection-v3.html','./collection.html','./pantheons-v110.css','./progression-v109.js','./stability-v109.js','./teams-v110.js','./data/cards.json?v=110','./data/norse-v109.json','./attack-portraits-v102/GR-001.webp','./norse-v109/portraits/NO-001.webp','./norse-v109/cards/BACK.webp','./battlefield-v08/BTN_ABILITY.webp','./battlefield-v08/ABILITY_USED.webp','./abilities-v110.js','./ability-cinematics-v108.css','./ability-cinematics-v110.js','./asset-ready-v107.js','./combat-v107.css','./combat-v110.js','./divine-v108.js','./duel-rules-v110.js','./effect-scenes-v110.js','./effect-trace-v109.js','./engine-test-v110.html','./fate-v107.js','./friend-link-v110.js','./friends-v107.css','./friends-v110.js','./game-v110.js','./profile-v107.html','./profile-v107.js','./structure-art-v110.js','./ui-v108.css','./warrior-portraits-v110.js','./','./index.html','./logo-front-v085.webp','./secret-packs-v107.js','./secret-packs-v107.css','./secret-packs/pack.webp','./secret-packs/GR-001.webp','./secret-packs/GR-002.webp','./secret-packs/GR-003.webp','./secret-packs/wall.webp'];
self.addEventListener('install', event => {event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(url=>new Request(url,{cache:'reload'})))).then(async()=>{
  const cache=await caches.open(CACHE);
  const optional=['./manifest.webmanifest','./icon-192.png','./icon-512.png','./logo.webp'];
  await Promise.allSettled(optional.map(path=>cache.add(new Request(path,{cache:'reload'}))));
  return self.skipWaiting();
 }));});
self.addEventListener('activate', event => {event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('sawyergames-mythology-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));});
self.addEventListener('fetch', event => {
 if(event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
 if(event.request.mode === 'navigate') {event.respondWith(fetch(event.request).catch(() => caches.open(CACHE).then(async c=>await c.match(event.request,{ignoreSearch:true})||c.match('./index.html')))); return;}
 event.respondWith(caches.open(CACHE).then(c=>c.match(event.request)).then(cached => cached || fetch(event.request).then(async response=>{
   if(response.ok&&['norse-v109/','north-temples-v110/','egypt-v110/'].some(folder=>event.request.url.startsWith(self.registration.scope+folder))){
    try{const store=await caches.open(CACHE);await store.put(event.request,response.clone())}catch{}
   }
   return response;
  })));
});