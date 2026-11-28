/* Tanren service worker — app-shell caching for offline use.
 * (Cache names keep the original "cut100" prefix so existing installs aren't wiped.)
 * Strategy:
 *  - Precache the core shell routes on install.
 *  - Navigations: network-first, fall back to cached page, then /offline.
 *  - Next.js static assets (/_next/static): cache-first (immutable, hashed).
 *  - Other same-origin GET (icons, fonts, manifest): stale-while-revalidate.
 *  - Supabase/API requests are never cached (data lives in IndexedDB).
 */
const VERSION = "cut100-v1";
// Bundled exercise GIFs. Kept across SW versions; name must match MEDIA_CACHE in exercise-media.ts
const MEDIA_CACHE = "cut100-media-v1";
const SHELL_CACHE = `${VERSION}-shell`;
const ASSET_CACHE = `${VERSION}-assets`;
const PAGE_CACHE = `${VERSION}-pages`;

const SHELL_URLS = [
  "/",
  "/offline",
  "/home",
  "/nutrition",
  "/workout",
  "/progress",
  "/more",
  "/manifest.webmanifest",
  "/icons/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(SHELL_URLS.map((u) => cache.add(u).catch(() => undefined)))
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !k.startsWith(VERSION) && k !== MEDIA_CACHE).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

function isSupabase(url) {
  return /supabase\.(co|in)/.test(url.hostname);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    if (isSupabase(url)) return; // never cache data calls
    return; // let other cross-origin requests pass through
  }
  if (url.pathname.startsWith("/api/")) return;

  // Bundled exercise GIFs (/exercises/*.gif) → cache-first from the long-lived media cache
  if (url.pathname.startsWith("/exercises/") && url.pathname.endsWith(".gif")) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const hit = await cache.match(url.pathname);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(url.pathname, res.clone());
        return res;
      })
    );
    return;
  }

  // Navigations → network first with offline fallback
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(PAGE_CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(async () => {
          const cached = (await caches.match(req)) || (await caches.match(url.pathname));
          if (cached) return cached;
          const shell = await caches.match("/");
          return shell || caches.match("/offline");
        })
    );
    return;
  }

  // Hashed Next.js assets → cache first
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(ASSET_CACHE).then((c) => c.put(req, copy));
            return res;
          })
      )
    );
    return;
  }

  // Everything else same-origin → stale-while-revalidate
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(ASSET_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
