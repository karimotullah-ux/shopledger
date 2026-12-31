/* ShopLedger service worker — Stage 1 v6: installable shell + offline viewing.
   Navigations: network-first, fall back to last cached copy of that page,
   then cached dashboard, then cached login. Static: cache-first.
   API/auth requests are never cached. */
const CACHE = "shopledger-shell-v6";
const PRECACHE = ["/login", "/icon-192.png", "/icon-512.png"];


const APP_ROUTES = ["/app", "/app/sell", "/app/products", "/app/history", "/app/settings"];
async function warmImages(cache, text) {
  const urls = text.match(/https:\/\/[^"'\\ ]+\.supabase\.co\/storage\/v1\/object\/[^"'\\ ]+/g) || [];
  await Promise.allSettled(
    [...new Set(urls)].map(async (raw) => {
      const clean = raw.replace(/&amp;/g, "&").replace(/\\u0026/g, "&");
      const u = new URL(clean);
      const r = await fetch(clean);
      if (r.ok) await cache.put("img:" + u.pathname, r.clone());
    }),
  );
}
async function warmCache() {
  const cache = await caches.open(CACHE);
  await Promise.allSettled(
    APP_ROUTES.flatMap((route) => [
      fetch(route, { credentials: "include" }).then(async (r) => {
        if (r.ok && !r.redirected) {
          const text = await r.clone().text();
          await cache.put(route, r.clone());
          await warmImages(cache, text);
        }
      }),
      fetch(route, { credentials: "include", headers: { RSC: "1" } }).then(
        async (r) => {
          if (r.ok && !r.redirected) await cache.put("rsc:" + route, r.clone());
        },
      ),
    ]),
  );
}
self.addEventListener("message", (event) => {
  if (event.data === "WARM_CACHE") event.waitUntil(warmCache());
});

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.allSettled(PRECACHE.map((url) => cache.add(url))),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim())
      .then(() => warmCache()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Product/logo photos live on Supabase Storage with signed URLs whose
  // query token changes; cache by path so they show offline.
  if (
    request.destination === "image" &&
    url.hostname.endsWith(".supabase.co") &&
    url.pathname.includes("/storage/v1/object/")
  ) {
    const key = "img:" + url.pathname;
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cached = await cache.match(key);
        const network = fetch(request)
          .then(async (response) => {
            if (response.ok) await cache.put(key, response.clone());
            return response;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) {
    return;
  }

  const isRsc =
    request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  if (isRsc) {
    const key = "rsc:" + url.pathname;
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(key, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          return (
            (await cache.match(key)) ||
            new Response("", { status: 504, statusText: "Offline" })
          );
        }),
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches
              .open(CACHE)
              .then((cache) => cache.put(url.pathname, copy))
              .catch(() => undefined);
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          return (
            (await cache.match(url.pathname)) ||
            (await cache.match("/app")) ||
            (await cache.match("/login")) ||
            new Response(
              "<h1>ShopLedger is offline</h1><p>Connect to the internet once, open ShopLedger, then try again.</p>",
              { headers: { "Content-Type": "text/html" } },
            )
          );
        }),
    );
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icon-")
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
            return response;
          }),
      ),
    );
  }
});
