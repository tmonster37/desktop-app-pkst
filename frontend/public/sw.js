const CACHE_PREFIX = "main-parking-offline-";
const OFFLINE_CACHE = `${CACHE_PREFIX}v1`;
const OFFLINE_PAGE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(OFFLINE_CACHE);
    await cache.add(new Request(OFFLINE_PAGE, {
      cache: "reload",
      credentials: "omit",
      redirect: "error",
    }));
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(CACHE_PREFIX) && key !== OFFLINE_CACHE)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== "GET" || request.mode !== "navigate" ||
      origin !== self.location.origin || pathname === "/api" || pathname.startsWith("/api/")) {
    return;
  }

  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(OFFLINE_CACHE);
    return (await cache.match(OFFLINE_PAGE)) ?? Response.error();
  }));
});
