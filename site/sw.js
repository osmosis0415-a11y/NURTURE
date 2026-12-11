const CACHE='nurture-shell-v2';
const SHELL=['./','./index.html','./styles.css','./engine.js','./menu.js','./vendor/qrcode.js','./pos.js','./posqr.js','./app.js','./kitchen.html','./manifest.json'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('nurture-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
const allowed=new Set(SHELL.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||!allowed.has(req.url))return;
 event.respondWith(fetch(req).then(response=>{
 if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(req,copy)));}
 return response;
 }).catch(async()=>await caches.match(req)||Response.error()));
});
