const CACHE_NAME = "air-radio-v1";
const ASSETS_TO_CACHE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css",
  "./js/channels-list.js",
  "./js/app.js",
  "./icons/apple-touch-icon.png",
  "./favicon.ico",
  "https://cdn.jsdelivr.net/npm/hls.js@latest",
];

// Install Event - Pre-cache core app shell
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

// Activate Event - Clean up old caches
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

// Fetch Event - Handle protocol parameters & network fallbacks
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // 1. DO NOT cache or intercept live streaming segments (.m3u8, .ts, .aac)
  if (url.pathname.endsWith(".m3u8") || url.pathname.endsWith(".ts") || url.pathname.endsWith(".aac")) {
    return; // Let browser handle live media stream directly over network
  }

  // 2. Handle navigation requests (including ?custom_protocol=... or ?source=pwa)
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(async () => {
        // Fallback to cached index.html if offline or navigation fails
        const cache = await caches.open(CACHE_NAME);
        const cachedResponse = await cache.match("./index.html") || await cache.match("./");
        return cachedResponse;
      })
    );
    return;
  }

  // 3. Cache-first strategy for static assets, with ignoreSearch enabled
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      // If not in cache, fetch from network and catch network errors
      return fetch(event.request).catch((err) => {
        console.warn("Network request failed for:", event.request.url, err);
        // Always return a valid Response or error Response, never undefined
        return new Response("Network error occurred", {
          status: 408,
          headers: { "Content-Type": "text/plain" }
        });
      });
    })
  );
});