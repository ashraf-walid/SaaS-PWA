import { ROUTES } from './preloadRoutes';
import { eagerLoadCriticalPages, preloadCriticalServices } from './eagerLoadPages';

/**
 * Trigger Application Pre-caching using Next.js Router + Service Worker
 * Three-phase approach:
 * 1. Eager load critical page components and services
 * 2. Prefetch JavaScript chunks via Next.js router
 * 3. Request Service Worker to cache HTML pages
 * 
 * @param {Object} router - Next.js App Router instance
 * @param {string} locale - Current locale (ar/en)
 * @param {Function} onProgress - Optional callback for progress updates (current, total, message)
 * @returns {Promise<Object>} - Returns { success: boolean, cached: number, failed: number }
 */
export async function triggerPrecaching(router, locale = 'ar', onProgress = null) {
    if (!router) {
        console.warn('⚠️ Router instance not provided for precaching.');
        return { success: false, cached: 0, failed: 0 };
    }

    console.log('📦 Starting immersive application precache...');

    // Helper delay to prevent freezing the main thread and allow UI updates
    const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // Phase 0: Eager load critical components and services
    console.log('🚀 Phase 0: Eager loading critical pages and services...');
    if (onProgress) {
        onProgress(0, 100, 'Loading critical components...');
    }
    
    await Promise.all([
        eagerLoadCriticalPages(),
        preloadCriticalServices()
    ]);
    
    await delay(500);

    // Build URLs by removing locale prefix (Next.js router adds it automatically)
    const processedRoutes = ROUTES.map(route => {
        // Remove /[locale] prefix - router handles localization automatically
        // When route IS just '/[locale]', replace produces '' → use '/' for Next.js router
        let path = route.replace('/[locale]', '') || '/';
        // Replace dynamic segments with placeholder
        path = path.replace(/\[.*?\]/g, 'OFFLINE_CACHE');
        // Normalize: strip trailing slash (except root '/')
        if (path !== '/' && path.endsWith('/')) path = path.slice(0, -1);
        return path;
    });

    // Add critical static routes (without locale - router adds it)
    const criticalRoutes = [
        '/',
        '/dashboard',
        '/waiting-approval',
        '/offline.html',
        '/manifest.json'
    ];

    const allUrls = [...new Set([...processedRoutes, ...criticalRoutes])];
    const routesForPrefetch = allUrls.filter(u => !u.includes('.html') && !u.includes('.json'));

    // Phase 1: Prefetch JavaScript chunks
    console.log('📥 Phase 1: Prefetching JavaScript chunks...');
    let prefetchCount = 0;
    for (const route of routesForPrefetch) {
        try {
            router.prefetch(route);
            prefetchCount++;
            if (onProgress) {
                onProgress(prefetchCount, routesForPrefetch.length, `Prefetching: ${route}`);
            }
            await delay(50);
        } catch (e) {
            console.warn(`Failed to prefetch ${route}:`, e);
        }
    }

    // Phase 2: Request Service Worker to cache HTML with verification
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        console.log('📤 Phase 2: Requesting Service Worker to cache pages...');

        // For Service Worker, we need to add locale prefix manually since SW doesn't use Next.js router
        const urlsForSW = allUrls.map(url => {
            // Already has locale or is static file
            if (url.startsWith('/offline') || url.startsWith('/manifest')) {
                return url;
            }
            // Add locale prefix for SW
            // For root route '/' → '/${locale}' (not '/${locale}/' to avoid trailing slash)
            const withLocale = url === '/'
                ? `/${locale}`
                : `/${locale}${url}`;
            // Final safety check: strip trailing slash
            return withLocale.endsWith('/') ? withLocale.slice(0, -1) : withLocale;
        });

        // Send message and wait for response
        const cacheResult = await new Promise((resolve) => {
            const messageHandler = (event) => {
                if (event.data && event.data.type === 'CACHE_COMPLETE') {
                    navigator.serviceWorker.removeEventListener('message', messageHandler);
                    resolve(event.data.result);
                }
            };

            navigator.serviceWorker.addEventListener('message', messageHandler);

            navigator.serviceWorker.controller.postMessage({
                type: 'CACHE_URLS',
                payload: urlsForSW
            });

            // Timeout after 60 seconds
            setTimeout(() => {
                navigator.serviceWorker.removeEventListener('message', messageHandler);
                resolve({ cached: 0, failed: urlsForSW.length });
            }, 60000);
        });

        console.log(`✅ Application precache complete. Cached: ${cacheResult.cached}, Failed: ${cacheResult.failed}`);
        return { success: cacheResult.cached > 0, ...cacheResult };
    } else {
        console.warn('⚠️ Service Worker not active, skipping HTML caching');
        return { success: false, cached: 0, failed: allUrls.length };
    }
}
