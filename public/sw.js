/* BudgetBase — Service Worker
 * Strategie:
 *   - Navigation: network-first con fallback all'ultima copia.
 *   - Asset statici (Next.js _next/static): cache-first.
 *   - Altre richieste: stale-while-revalidate.
 *   - Le richieste verso Supabase (REST) NON vengono cachate.
 */

const VERSION = "v1.6.0";
const STATIC_CACHE = `fv-static-${VERSION}`;
const RUNTIME_CACHE = `fv-runtime-${VERSION}`;
// NB: NON pre-cachiamo "/" perché per gli utenti non loggati il middleware lo
// redirige a /scarica (landing di marketing): pre-cacharlo significherebbe
// servire il sito come shell dell'app installata. Le navigazioni sono comunque
// network-first; lo shell minimo è manifest + icona.
const APP_SHELL = ["/manifest.webmanifest", "/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => ![STATIC_CACHE, RUNTIME_CACHE].includes(k))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isSupabase(url) {
  return /supabase\.co/i.test(url);
}

function isStaticAsset(url) {
  return /\/_next\/static\//.test(url) || /\.(?:js|css|png|jpg|svg|webp|woff2?)$/.test(url);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    if (isSupabase(req.url)) return; // never cache db
    return; // let other cross-origin requests pass through
  }

  // Navigation: network-first
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(RUNTIME_CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || caches.match("/login")))
    );
    return;
  }

  // Static assets: cache-first
  if (isStaticAsset(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          const copy = res.clone();
          caches.open(STATIC_CACHE).then((c) => c.put(req, copy));
          return res;
        });
      })
    );
    return;
  }

  // Default: stale-while-revalidate
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(RUNTIME_CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
