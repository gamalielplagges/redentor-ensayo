// Guarda la app para abrirla sin internet. En c/ todo va cifrado; el nombre cambia cuando cambia el archivo.
const APP='redentor-app-f804cd5704',MEDIA='redentor-media',BASE=['./','app.css','app.js','conexion.js','config.js','logo.js','figtree.woff2','img/fondo.webp','c/indice'].map(u=>new URL(u,registration.scope).href);
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(APP);
  await Promise.all(BASE.map(async u=>{const r=await fetch(u,{cache:'no-cache'});if(!r.ok)throw Error(u);await c.put(u,r)}));await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('redentor-app-')&&k!==APP)await caches.delete(k);await clients.claim()})()));
const red=(r,ms)=>new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('lento')),ms);fetch(r,{cache:'no-cache'}).then(x=>{clearTimeout(t);x.ok?ok(x):no(Error(x.status))},x=>{clearTimeout(t);no(x)})});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||!r.url.startsWith(registration.scope))return;
  const f=u.pathname.slice(new URL(registration.scope).pathname.length);
  if(/^c\/[0-9a-f]{32}$/.test(f)){e.respondWith((async()=>{const c=await caches.open(MEDIA),g=await c.match(r.url);if(g)return g;
    const x=await fetch(r);if(x.status===200){const y=x.clone();e.waitUntil(c.put(r.url,y).catch(()=>{}))}return x})());return}
  e.respondWith((async()=>{const c=await caches.open(APP),k=r.mode==='navigate'?registration.scope:u.origin+u.pathname;
    try{return await red(r.mode==='navigate'?k:r,6000)}catch(x){return await c.match(k)||fetch(r)}})())});
