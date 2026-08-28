const CACHE_NAME = "air-player-v1";
const ASSETS_TO_CACHE = [
  "./",
  "./index.html",
  "./manifest.json",
  "https://cdn.jsdelivr.net/npm/hls.js@latest"
];

// Install Event: Cache app shell assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

// Activate Event: Cleanup stale caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch Event: Bypass caching for .m3u8 and live .ts stream chunks
self.addEventListener("fetch", (event) => {
  const url = event.request.url;

  // Never cache live streaming audio segments or manifests
  if (url.includes(".m3u8") || url.includes(".ts") || url.includes("bitgravity.com")) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Network-first with Cache fallback for app assets
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});