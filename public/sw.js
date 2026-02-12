// A unique cache name per build. Using Date.now() forces a fresh cache
// every time you deploy a new version of the app.

const CACHE_VERSION = "v1.3.4";
const CACHE_NAME = `erp-cache-${CACHE_VERSION}`;


// A minimal offline fallback page that MUST exist in /public/offline.html
const OFFLINE_URL = "/offline.html";

/**
 * INSTALL
 * - Precache only the absolute essentials (offline fallback).
 * - We avoid precaching app routes here because in Next.js (App Router)
 *   many pages are rendered dynamically and may not be directly fetchable
 *   at install time, which would cause install to fail.
 */
self.addEventListener("install", (event) => {
  event.waitUntil(
    // caches = API built-in object
    caches.open(CACHE_NAME).then((cache) => cache.add(OFFLINE_URL))
  );

  // Tells the browser “do not wait”.
  // The new Service Worker will activate immediately, even if old tabs are still open.
  // Without this, the new SW stays in waiting mode until all old pages are closed.
  self.skipWaiting();
});

/**
 * ACTIVATE
 * - Clean up old caches so users don’t get stale assets after a new deploy.
 * - Take control of open clients so the new SW applies without a manual refresh.
 * - Notify open clients that a new version is active.
 */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // 1) Clean up old caches
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) return caches.delete(key);
        })
      );

      // 2) Take control of all open tabs
      await self.clients.claim();

      // 3) Notify all controlled windows that a new version is active
      const clients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of clients) {
        client.postMessage({
          type: "SW_UPDATE_AVAILABLE",
          version: CACHE_VERSION,
          message: "App updated, tap to reinstall.",
        });
      }
    })()
  );
});

/**
 * FETCH
 * Strategy:
 * 1) API -> Network Only (Never cache)
 * 2) HTML Navigation -> Network First (Fresh content), Fallback to Cache, then Offline
 * 3) Static Assets -> Cache First (Speed), Fallback to Network
 */
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  // 1) IGNORE /api/ requests (Always go to network, never cache)
  if (url.pathname.startsWith("/api/")) {
    return;
  }

  // 2) HTML Navigation -> Network First, Fallback to Cache, then Offline
  if (event.request.mode === "navigate" || event.request.headers.get("accept")?.includes("text/html")) {
    event.respondWith(
      (async () => {
        try {
          // Try Network
          const networkResponse = await fetch(event.request);
          const cache = await caches.open(CACHE_NAME);
          cache.put(event.request, networkResponse.clone());
          return networkResponse;
        } catch (error) {
          // Fallback to Cache
          const cachedResponse = await caches.match(event.request);
          if (cachedResponse) return cachedResponse;

          // --- Dynamic Route Fallback Logic (Regex Based) ---
          const pathname = url.pathname;

          const dynamicMatchers = [
            // Customers: /ar/customers/123 or /ar/customers/123/edit
            { regex: /^\/([a-z]{2})\/customers\/([^/]+)(\/.*)?$/, base: 'customers', exclude: ['add'] },

            // Items: /ar/items/123
            { regex: /^\/([a-z]{2})\/items\/([^/]+)(\/.*)?$/, base: 'items', exclude: ['add', 'import'] },

            // Suppliers: /ar/suppliers/123
            { regex: /^\/([a-z]{2})\/suppliers\/([^/]+)(\/.*)?$/, base: 'suppliers', exclude: ['add'] },

            // Locations: /ar/locations/123
            { regex: /^\/([a-z]{2})\/locations\/([^/]+)(\/.*)?$/, base: 'locations' },

            // Expenses (if any dynamic)

            // Dashboard - Sales Return (Deepest first)
            // /ar/dashboard/sales/return/123
            { regex: /^\/([a-z]{2})\/dashboard\/sales\/return\/([^/]+)(\/.*)?$/, base: 'dashboard/sales/return' },

            // Dashboard - Purchases Return (Deepest first)
            { regex: /^\/([a-z]{2})\/dashboard\/purchases\/return\/([^/]+)(\/.*)?$/, base: 'dashboard/purchases/return' },

            // Dashboard - Sales
            // /ar/dashboard/sales/123 -> Exclude 'new', 'collection', 'return'
            { regex: /^\/([a-z]{2})\/dashboard\/sales\/([^/]+)(\/.*)?$/, base: 'dashboard/sales', exclude: ['new', 'collection', 'return'] },

            // Dashboard - Purchases
            // /ar/dashboard/purchases/123 -> Exclude 'new', 'payment', 'return'
            { regex: /^\/([a-z]{2})\/dashboard\/purchases\/([^/]+)(\/.*)?$/, base: 'dashboard/purchases', exclude: ['new', 'payment', 'return'] },

            // Dashboard - Customers sub-routes (Payment)
            { regex: /^\/([a-z]{2})\/dashboard\/customers\/([^/]+)(\/.*)?$/, base: 'dashboard/customers' },
          ];

          for (const matcher of dynamicMatchers) {
            const match = pathname.match(matcher.regex);
            if (match) {
              const locale = match[1];
              const segment = match[2]; // The dynamic ID or special keyword
              const suffix = match[3] || ''; // /edit, /payment, etc.

              // If the segment is a static keyword (like 'new' in /sales/new), ignore this matcher
              // These are served by exact cache matches, not shells.
              if (matcher.exclude && matcher.exclude.includes(segment)) {
                continue;
              }

              // Construct Shell URL: /ar/customers/OFFLINE_CACHE/edit
              const shellUrl = `/${locale}/${matcher.base}/OFFLINE_CACHE${suffix}`;

              const shellResponse = await caches.match(shellUrl);
              if (shellResponse) {
                console.log(`⚡ Serving Offline Shell: ${shellUrl} for ${pathname}`);
                return shellResponse;
              }
            }
          }

          // Fallback to Offline Page (Final Resort)
          const offlineResponse = await caches.match(OFFLINE_URL);
          if (offlineResponse) return offlineResponse;

          return new Response("Offline", { status: 503, statusText: "Offline" });
        }
      })()
    );
    return;
  }

  // 3) Static Assets (Images, CSS, JS) -> Cache First, Fallback to Network
  event.respondWith(
    (async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;

      // Note: We do NOT catch errors here. If fetch fails (offline),
      // let the browser handle the network error naturally.
      // Returning a 404 here confuses Next.js into thinking the chunk is missing forever.
      const networkResponse = await fetch(event.request);

      if (networkResponse.ok) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(event.request, networkResponse.clone());
      }

      return networkResponse;
    })()
  );
});

/**
 * MESSAGE
 * Handle manual caching requests from the UI.
 * Enhanced to support Deep Caching of JS/CSS chunks found in HTML.
 */
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "CACHE_URLS") {
    const urlsToCache = event.data.payload || [];
    console.log(`🔹 SW received ${urlsToCache.length} URLs to cache`);

    event.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        let successCount = 0;
        let deepCacheCount = 0;

        await Promise.all(
          urlsToCache.map(async (url) => {
            try {
              const response = await fetch(url);
              if (response.ok) {
                // 1. Cache the page itself
                await cache.put(url, response.clone());
                successCount++;
                console.log(`✅ Cached: ${url}`);

                // 2. Identify if it is HTML and parse for chunks (JS/CSS)
                const contentType = response.headers.get('content-type') || '';
                if (contentType.includes('text/html')) {
                  const html = await response.text();

                  // Regex to find Next.js static chunks
                  // Matches: /_next/static/chunks/....js
                  // Matches: /_next/static/css/....css
                  const scriptRegex = /src="(\/(_?next)\/static\/chunks\/[^"]+\.js)"/g;
                  const cssRegex = /href="(\/(_?next)\/static\/css\/[^"]+\.css)"/g;

                  const assets = new Set();
                  let match;

                  while ((match = scriptRegex.exec(html)) !== null) {
                    assets.add(match[1]);
                  }
                  while ((match = cssRegex.exec(html)) !== null) {
                    assets.add(match[1]);
                  }

                  // Cache found assets
                  for (const assetUrl of assets) {
                    try {
                      // Check if already cached to avoid redundant fetches
                      const isCached = await cache.match(assetUrl);
                      if (!isCached) {
                        const assetRes = await fetch(assetUrl);
                        if (assetRes.ok) {
                          await cache.put(assetUrl, assetRes);
                          deepCacheCount++;
                          console.log(`   └─ Deep Cached: ${assetUrl}`);
                        }
                      }
                    } catch (e) {
                      console.warn(`   └─ Failed deep cache: ${assetUrl}`, e);
                    }
                  }
                }

              } else {
                console.warn(`⚠️ Failed to cache ${url}: ${response.status}`);
              }
            } catch (err) {
              console.warn(`❌ Error caching ${url}:`, err.message);
            }
          })
        );

        console.log(`✅ Cache Complete. Pages: ${successCount}, Deep Assets: ${deepCacheCount}`);
      })()
    );
  }
});