const CACHE="pulse-ai-v05";
const ASSETS=["./","./index.html","./style.css","./script.js","./manifest.json","./style.css?v=6","./script.js?v=6","./icon-192.png","./icon-512.png"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
/* الشبكة أولاً حتى تظهر تعديلاتك، والكاش عند انقطاع الإنترنت */
self.addEventListener("fetch",event=>{const req=event.request;if(req.method!=="GET")return;event.respondWith(fetch(req).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(c=>c.put(req,copy));}return response}).catch(()=>caches.match(req).then(cached=>cached||(req.mode==="navigate"?caches.match("./index.html"):Response.error()))))});
