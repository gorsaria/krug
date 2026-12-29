/* Страница открывается и без сети: сначала сеть, при сбое копия. Запросы к GitHub не трогаем. */
const C='krug-1';
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 const pic=/\.(jpg|png|woff2)$/.test(u.pathname);
 e.respondWith((async()=>{const c=await caches.open(C),h=await c.match(e.request);if(pic&&h)return h;try{const r=await fetch(e.request,pic?{}:{cache:'no-cache'});if(r.ok)c.put(e.request,r.clone());return r}catch(x){if(h)return h;throw x}})())});
