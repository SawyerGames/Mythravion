/* The documents contain their own decks. Never block installation on a decorative asset. */
const CACHE='sawyergames-mythology-v111';
// Cache the large self-contained pages when opened, so the first battle
// does not compete with another download of the same decks and gallery.
const docs=['index.html','profile-v107.html','engine-test-v110.html','collection-v3.html'];
const local=u=>new URL(u,self.registration.scope).href;
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const store=await caches.open(CACHE);
 await Promise.allSettled(docs.map(async f=>{
  const r=await fetch(local(f),{cache:'reload'});
  if(r.ok&&r.headers.get('content-type')?.includes('text/html'))await store.put(local(f),r);
 }));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 for(const key of await caches.keys())if(key!==CACHE&&/^sawyergames-mythology-v\d+$/.test(key))await caches.delete(key);
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope)||req.headers.has('range'))return;
 const doc=req.mode==='navigate',u=new URL(req.url);
 if(!doc&&!/\.(?:webp|png|css|js|mp3|webmanifest)$/i.test(u.pathname))return;
 const key=doc?local(u.pathname.endsWith('/')?'index.html':u.pathname):req;
 event.respondWith((async()=>{
  let cache,hit;
  try{cache=await caches.open(CACHE);hit=await cache.match(key)}catch{}
  if(hit&&(!doc||key===local('engine-test-v111.html')))return hit;
  try{
   const r=await fetch(req);
   if(!r.ok)return hit||r;
   if(cache&&r.status===200&&(!doc||r.headers.get('content-type')?.includes('text/html'))){
    const copy=r.clone();
    event.waitUntil(cache.put(key,copy).catch(()=>{}));
   }
   return r;
  }catch(e){if(hit)return hit;throw e}
 })());
});
