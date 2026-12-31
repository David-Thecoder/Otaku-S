// Generated cacheName and assets are prepended by build-installable.mjs.
const urlFor=path=>new URL(path,self.registration.scope).href;
const shell=urlFor('index.html');
const allowed=new Set(assets.map(urlFor));

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(async cache=>{
    await cache.addAll(assets.map(urlFor));
    const page=await cache.match(shell);
    // The party server adds a capability marker to HTML for live guest rooms.
    // Exclude it from offline launches, so the offline menu accurately describes availability.
    const html=(await page.text()).replace('<meta name="jsq-guest-rooms" content="1">','');
    await cache.put(shell,new Response(html,{headers:page.headers}));
  }));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys
    .filter(key=>key.startsWith('jump-star-offline-')&&key!==cacheName)
    .map(key=>caches.delete(key)))));
});
self.addEventListener('fetch',event=>{
  const {request}=event;
  if(request.method!=='GET'||request.headers.has('range'))return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  if(request.mode==='navigate'&&(url.pathname===new URL(self.registration.scope).pathname||url.pathname===new URL(shell).pathname)){
    event.respondWith(fetch(request).catch(async()=> (await caches.open(cacheName)).match(shell)));
    return;
  }
  if(!allowed.has(url.href))return;
  event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(request))||fetch(request)));
});
