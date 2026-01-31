import { ROUTES } from './preloadRoutes';

/**
 * Trigger Application Pre-caching using Next.js Router + Service Worker
 * Two-phase approach:
 * 1. Prefetch JavaScript chunks via Next.js router
 * 2. Request Service Worker to cache HTML pages
 * 
 * @param {Object} router - Next.js App Router instance
 * @param {string} locale - Current locale (ar/en)
 * @returns {Promise<void>}
 */
export async function triggerPrecaching(router, locale = 'ar') {
    if (!router) {
        console.warn('⚠️ Router instance not provided for precaching.');
        return;
    }

    console.log('📦 Starting immersive application precache...');

    // Helper delay to prevent freezing the main thread and allow UI updates
    const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // Build full URLs with locale prefix
    const fullUrls = ROUTES.map(route => {
        let path = route.replace('/[locale]', `/${locale}`) || `/${locale}`;
        // Replace dynamic segments with placeholder
        return path.replace(/\[.*?\]/g, '0');
    });

    // Add critical static routes
    const criticalRoutes = [
        `/${locale}`,
        `/${locale}/dashboard`,
        `/${locale}/waiting-approval`,
        '/offline.html',
        '/manifest.json'
    ];

    const allUrls = [...new Set([...fullUrls, ...criticalRoutes])];
    const routesForPrefetch = allUrls.filter(u => !u.includes('.html') && !u.includes('.json'));

    // Phase 1: Prefetch JavaScript chunks
    console.log('📥 Phase 1: Prefetching JavaScript chunks...');
    for (const route of routesForPrefetch) {
        try {
            router.prefetch(route);
            await delay(50);
        } catch (e) {
            console.warn(`Failed to prefetch ${route}:`, e);
        }
    }

    // Phase 2: Request Service Worker to cache HTML
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        console.log('📤 Phase 2: Requesting Service Worker to cache pages...');
        navigator.serviceWorker.controller.postMessage({
            type: 'CACHE_URLS',
            payload: allUrls
        });
        await delay(1000);
    } else {
        console.warn('⚠️ Service Worker not active, skipping HTML caching');
    }

    console.log('✅ Application precache sequence complete.');
}
