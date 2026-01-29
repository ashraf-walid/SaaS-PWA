import { ROUTES } from './preloadRoutes';

/**
 * Trigger Application Pre-caching using Next.js Router
 * Loads pages one by one to ensure code split chunks are cached for offline use.
 * 
 * @param {Object} router - Next.js App Router instance
 * @param {string} locale - Current locale (e.g. 'en', 'ar')
 * @returns {Promise<void>}
 */
export async function triggerPrecaching(router, locale = 'en') {
    if (!router) {
        console.warn('⚠️ Router instance not provided for precaching.');
        return;
    }

    console.log('📦 Starting immersive application precache...');

    // Helper delay to prevent freezing the main thread and allow UI updates
    const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    const processedRoutes = ROUTES.map(route => {
        // Remove /[locale] prefix as the router handles localization automatically
        // This prevents double locales in URLs (e.g., /en/en/customers)
        let path = route.replace('/[locale]', '') || '/';

        // Replace dynamic segments with a placeholder to trigger code splitting loading.
        // NOTE: We use '0' as a safe dummy ID.
        // Since most pages are Client Components that fetch data in useEffect,
        // prefetching '0' successfully loads the Page Component Code (JS chunks)
        // even if the data fetch subsequently fails (404) on the client.
        // This ensures the PWA has the UI code offline.
        return path.replace(/\[.*?\]/g, '0');
    });

    // Deduplicate
    const uniqueRoutes = [...new Set(processedRoutes)];

    // Load one by one
    for (const route of uniqueRoutes) {
        try {
            // Check if we verify the route or just fire-and-forget
            router.prefetch(route);

            // Small delay to allow browser to yield back to UI
            // and to simulate "one by one" loading effect
            await delay(100);
        } catch (e) {
            console.warn(`Failed to prefetch ${route}:`, e);
        }
    }

    // Final buffer
    await delay(500);
    console.log('✅ Application precache sequence complete.');
}
