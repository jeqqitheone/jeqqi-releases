const CACHE_NAME = "thirdtimer-v3";
const APP_SHELL = [
  "/",
  "/src/frontend/style.css",
  "/src/frontend/index.tsx",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((c) => c.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: "window" }).then((list) => {
      for (const client of list) {
        if (client.url.includes("/") && "focus" in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow("/");
    })
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);

  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;
  if (e.request.method !== "GET") return;

  const CACHED_HOSTS = ["esm.sh", "cdn.skypack.dev", "fonts.googleapis.com", "fonts.gstatic.com"];
  const isThirdParty = CACHED_HOSTS.includes(url.host);

  if (isThirdParty) {
    // Cache-first for immutable CDN resources
    e.respondWith(
      caches.match(e.request).then((cached) => {
        if (cached) return cached;
        return fetch(e.request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
          }
          return response;
        });
      })
    );
  } else if (url.origin === self.location.origin) {
    // Network-first for app resources
    e.respondWith(
      fetch(e.request).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
        }
        return response;
      }).catch(() => caches.match(e.request))
    );
  }
});
