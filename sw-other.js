const CACHE_NAME="online-radio-pwa-v1";
const SHELL=[
  "./","./index.html","./manifest.webmanifest",
  "./icons/icon-192.png","./icons/icon-512.png","./icons/icon-512-maskable.png"
];

self.addEventListener("install",e=>{
  e.waitUntil(caches.open(CACHE_NAME).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));
});

self.addEventListener("activate",e=>{
  e.waitUntil(
    caches.keys().then(keys=>Promise.all(
      keys.filter(k=>k!==CACHE_NAME).map(k=>caches.delete(k))
    )).then(()=>self.clients.claim())
  );
});

self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET")return;

  const u=new URL(r.url);

  /* Never cache/intercept the live HLS stream or external HLS library. */
  if(u.hostname==="d1cvqgmbcpg5yn.cloudfront.net"||u.hostname==="cdn.jsdelivr.net")return;

  if(r.mode==="navigate"){
    e.respondWith(fetch(r).catch(()=>caches.match("./index.html")));
    return;
  }

  if(u.origin===self.location.origin){
    e.respondWith(
      caches.match(r).then(cached=>cached||fetch(r).then(response=>{
        if(!response||response.status!==200)return response;
        const copy=response.clone();
        caches.open(CACHE_NAME).then(c=>c.put(r,copy));
        return response;
      }))
    );
  }
});
