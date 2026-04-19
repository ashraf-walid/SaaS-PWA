// A unique cache name per build. Using Date.now() forces a fresh cache
// every time you deploy a new version of the app.

const CACHE_VERSION = "v1.6.6";
const CACHE_NAME = `erp-cache-${CACHE_VERSION}`;

// A minimal offline fallback page that MUST exist in /public/offline.html
const OFFLINE_URL = "/offline.html";

// --- Dynamic Route Fallback Logic (Regex Based) ---
// Defined outside to reuse in both success (to avoid bloat) and failure (to serve shell)
const dynamicMatchers = [
  // Customers: /ar/customers/123 or /ar/customers/123/edit
  {
    regex: /^\/([a-z]{2})\/customers\/([^/]+)(\/.*)?$/,
    base: "customers",
    exclude: ["add"],
  },

  // Items: /ar/items/123 or /ar/items/123/edit
  {
    regex: /^\/([a-z]{2})\/items\/([^/]+)(\/.*)?$/,
    base: "items",
    exclude: ["add", "import"],
  },

  // Suppliers: /ar/suppliers/123 or /ar/suppliers/123/edit
  {
    regex: /^\/([a-z]{2})\/suppliers\/([^/]+)(\/.*)?$/,
    base: "suppliers",
    exclude: ["add"],
  },

  // Locations: /ar/locations/123/inventory
  { regex: /^\/([a-z]{2})\/locations\/([^/]+)(\/.*)?$/, base: "locations" },

  // Dashboard - Sales Return Detail: /ar/dashboard/sales/return/123 (Deepest first - must come before sales matcher)
  {
    regex: /^\/([a-z]{2})\/dashboard\/sales\/return\/([^/]+)(\/.*)?$/,
    base: "dashboard/sales/return",
  },

  // Dashboard - Sales: /ar/dashboard/sales/123
  {
    regex: /^\/([a-z]{2})\/dashboard\/sales\/([^/]+)(\/.*)?$/,
    base: "dashboard/sales",
    exclude: ["new", "collection", "return"],
  },

  // Dashboard - Purchases Return Detail: /ar/dashboard/purchases/return/123 (Deepest first - must come before purchases matcher)
  {
    regex: /^\/([a-z]{2})\/dashboard\/purchases\/return\/([^/]+)(\/.*)?$/,
    base: "dashboard/purchases/return",
  },

  // Dashboard - Purchases: /ar/dashboard/purchases/123
  {
    regex: /^\/([a-z]{2})\/dashboard\/purchases\/([^/]+)(\/.*)?$/,
    base: "dashboard/purchases",
    exclude: ["new", "payment", "return"],
  },

  // Dashboard - Customers Payment: /ar/dashboard/customers/123/payment
  {
    regex: /^\/([a-z]{2})\/dashboard\/customers\/([^/]+)(\/.*)?$/,
    base: "dashboard/customers",
  },

  // Dashboard - Suppliers Payment: /ar/dashboard/suppliers/123/payment
  {
    regex: /^\/([a-z]{2})\/dashboard\/suppliers\/([^/]+)(\/.*)?$/,
    base: "dashboard/suppliers",
  },
];

/**
 * Static pages that should be served from cache even when navigated to with
 * query strings or slight path variations (e.g. /dashboard/sales/return?saleId=X).
 * The key is the canonical cached path (without locale) and the regex matches any
 * URL that should resolve to it.
 */
const staticPageFallbacks = [
  // Sales return form page — may be reached as /dashboard/sales/return?saleId=xxx
  {
    regex: /^\/([a-z]{2})\/dashboard\/sales\/return$/,
    path: "/dashboard/sales/return",
  },

  // Purchases return form page — may be reached as /dashboard/purchases/return?purchaseId=xxx
  {
    regex: /^\/([a-z]{2})\/dashboard\/purchases\/return$/,
    path: "/dashboard/purchases/return",
  },

  // Sales collection page
  {
    regex: /^\/([a-z]{2})\/dashboard\/sales\/collection$/,
    path: "/dashboard/sales/collection",
  },

  // Sales new invoice page
  {
    regex: /^\/([a-z]{2})\/dashboard\/sales\/new$/,
    path: "/dashboard/sales/new",
  },

  // Purchases new invoice page
  {
    regex: /^\/([a-z]{2})\/dashboard\/purchases\/new$/,
    path: "/dashboard/purchases/new",
  },

  // Profit Report Page
  {
    regex: /^\/([a-z]{2})\/dashboard\/reports\/profit$/,
    path: "/dashboard/reports/profit",
  },
];

/**
 * INSTALL
 */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.add(OFFLINE_URL))
  );
  self.skipWaiting();
});

/**
 * ACTIVATE
 */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) return caches.delete(key);
        })
      );
      await self.clients.claim();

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
 */
self.addEventListener("fetch", (event) => {
  // Disable all caching in development mode
  if (
    typeof self !== "undefined" &&
    self.location &&
    self.location.hostname === "localhost"
  ) {
    // In development, let all requests go to network only
    return;
  }

  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  // 1) IGNORE /api/ requests
  if (url.pathname.startsWith("/api/")) {
    return;
  }

  // 2) HTML Navigation -> Network First, Fallback to Cache, then Shell/Offline
  if (
    event.request.mode === "navigate" ||
    event.request.headers.get("accept")?.includes("text/html")
  ) {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(event.request);
          const cache = await caches.open(CACHE_NAME);

          // Cache policy:
          // - Cache static navigations
          // - Allow-list caching for specific dynamic templates (returns) so they work offline with IndexedDB data
          const dynamicMatch = dynamicMatchers.find((matcher) =>
            matcher.regex.test(url.pathname)
          );
          const dynamicCacheAllowedBases = new Set([
            "dashboard/purchases/return",
            "dashboard/sales/return",
          ]);
          const shouldCacheNavigation =
            !dynamicMatch || dynamicCacheAllowedBases.has(dynamicMatch.base);
          if (shouldCacheNavigation) {
            // Normalize URL: strip trailing slash to prevent duplicate cache entries
            // e.g. /ar/ and /ar both resolve to the same page — cache only /ar
            const normalizedPath =
              url.pathname !== "/" && url.pathname.endsWith("/")
                ? url.pathname.slice(0, -1)
                : url.pathname;
            const cacheKey =
              normalizedPath !== url.pathname
                ? new Request(`${url.origin}${normalizedPath}`)
                : event.request;
            cache.put(cacheKey, networkResponse.clone());
          }

          return networkResponse;
        } catch (error) {
          // Fallback 1: Try exact match (including query params)
          let cachedResponse = await caches.match(event.request);
          if (cachedResponse) return cachedResponse;

          // Fallback 1b: Try normalized URL (strip trailing slash)
          // Handles cases where user navigates to /ar/ but cache key is /ar
          if (url.pathname !== "/" && url.pathname.endsWith("/")) {
            const normalizedUrl = `${url.origin}${url.pathname.slice(0, -1)}`;
            cachedResponse = await caches.match(normalizedUrl);
            if (cachedResponse) {
              console.log(`⚡ Serving normalized cached page: ${url.pathname} → ${url.pathname.slice(0, -1)}`);
              return cachedResponse;
            }
          }

          // Fallback 2: Try matching without query parameters
          // This is crucial for pages like /dashboard/sales/return?saleId=123
          // which are cached as /dashboard/sales/return
          const urlWithoutQuery = `${url.origin}${url.pathname}`;
          cachedResponse = await caches.match(urlWithoutQuery);
          if (cachedResponse) {
            console.log(
              `⚡ Serving cached page (ignoring query params): ${url.pathname}`
            );
            return cachedResponse;
          }

          // Fallback 3: Check for Dynamic Route Shells
          const pathname = url.pathname;
          for (const matcher of dynamicMatchers) {
            const match = pathname.match(matcher.regex);
            if (match) {
              const locale = match[1];
              const segment = match[2];
              const suffix = match[3] || "";

              if (matcher.exclude && matcher.exclude.includes(segment))
                continue;

              const shellUrl = `/${locale}/${matcher.base}/OFFLINE_CACHE${suffix}`;
              const shellResponse = await caches.match(shellUrl);
              if (shellResponse) {
                console.log(
                  `⚡ Serving Offline Shell: ${shellUrl} for ${pathname}`
                );
                return shellResponse;
              }
            }
          }

          // Fallback 4: Check for known static pages via staticPageFallbacks
          // This handles cases like /ar/dashboard/sales/return (no trailing segment)
          // which may have been excluded from dynamic matchers but is still cached.
          for (const fallback of staticPageFallbacks) {
            const fallbackMatch = pathname.match(fallback.regex);
            if (fallbackMatch) {
              const locale = fallbackMatch[1];
              const staticUrl = `/${locale}${fallback.path}`;
              const staticResponse = await caches.match(staticUrl);
              if (staticResponse) {
                console.log(
                  `⚡ Serving cached static page: ${staticUrl} for ${pathname}`
                );
                return staticResponse;
              }
            }
          }

          // Final Offline Fallback
          const offlineResponse = await caches.match(OFFLINE_URL);
          if (offlineResponse) return offlineResponse;

          return new Response("Offline", {
            status: 503,
            statusText: "Offline",
          });
        }
      })()
    );
    return;
  }

  // 3) Static Assets -> Cache First, Fallback to Network
  event.respondWith(
    (async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;

      try {
        const networkResponse = await fetch(event.request);
        if (networkResponse.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(event.request, networkResponse.clone());
        }
        return networkResponse;
      } catch (error) {
        console.warn(
          `🌐 SW: Static asset fetch failed (Offline): ${url.pathname}`
        );
        // Return a generic error response for static assets instead of throwing.
        // This is safer for browser internals and service worker updates.
        return new Response("Asset not available offline", {
          status: 404,
          statusText: "Offline",
        });
      }
    })()
  );
});

/**
 * MESSAGE
 */
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "CACHE_URLS") {
    const urlsToCache = event.data.payload || [];
    event.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        let successCount = 0;
        let failedCount = 0;
        let deepCacheCount = 0;

        await Promise.all(
          urlsToCache.map(async (rawUrl) => {
            // Normalize: strip trailing slash before caching (except root '/')
            const url =
              rawUrl !== "/" && rawUrl.endsWith("/")
                ? rawUrl.slice(0, -1)
                : rawUrl;
            try {
              const response = await fetch(url);
              if (response.ok) {
                await cache.put(url, response.clone());
                successCount++;

                const contentType = response.headers.get("content-type") || "";
                if (contentType.includes("text/html")) {
                  const html = await response.text();
                  const scriptRegex =
                    /src="(\/(_?next)\/static\/chunks\/[^"]+\.js)"/g;
                  const cssRegex =
                    /href="(\/(_?next)\/static\/css\/[^"]+\.css)"/g;
                  const linkRegex =
                    /href="(\/(_?next)\/static\/chunks\/[^"]+\.js)"/g;
                  const assets = new Set();
                  let match;

                  while ((match = scriptRegex.exec(html)) !== null)
                    assets.add(match[1]);
                  while ((match = cssRegex.exec(html)) !== null)
                    assets.add(match[1]);
                  while ((match = linkRegex.exec(html)) !== null)
                    assets.add(match[1]);

                  for (const assetUrl of assets) {
                    const isCached = await cache.match(assetUrl);
                    if (!isCached) {
                      try {
                        const assetRes = await fetch(assetUrl);
                        if (assetRes.ok) {
                          await cache.put(assetUrl, assetRes);
                          deepCacheCount++;
                        }
                      } catch (assetErr) {
                        console.warn(
                          `⚠️ Failed to cache asset ${assetUrl}:`,
                          assetErr.message
                        );
                      }
                    }
                  }
                }
              } else {
                failedCount++;
                console.warn(`❌ Failed to cache ${url}: ${response.status}`);
              }
            } catch (err) {
              failedCount++;
              console.warn(`❌ Error caching ${url}:`, err.message);
            }
          })
        );

        console.log(
          `✅ Cache Complete. Pages: ${successCount}, Failed: ${failedCount}, Deep Assets: ${deepCacheCount}`
        );

        // Send completion message back to client
        const clients = await self.clients.matchAll();
        for (const client of clients) {
          client.postMessage({
            type: "CACHE_COMPLETE",
            result: {
              cached: successCount,
              failed: failedCount,
              deepAssets: deepCacheCount,
            },
          });
        }
      })()
    );
  }
});
