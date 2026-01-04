
/**
 * Application Routes to Precache for Offline Use
 * These cover all major functional areas of the ERP.
 */
export const APP_ROUTES = [
    // '/',
    '/dashboard',
    '/dashboard/sales',
    '/dashboard/sales/new',
    '/dashboard/sales/return',
    '/dashboard/sales/collection',
    '/dashboard/purchases',
    '/dashboard/purchases/new',
    '/dashboard/purchases/return',
    '/dashboard/purchases/collection',
    '/items',
    '/items/add',
    '/items/import',
    '/locations',
    '/customers',
    '/customers/add',
    '/suppliers',
    '/suppliers/add',
    '/treasury',
    '/expenses',
    '/settings',
    '/inventory/transfer',
    // '/waiting-approval',
    '/offline.html'
];

/**
 * Trigger Service Worker Pre-caching
 * Sends a list of URLs to the active service worker to be stored in the cache.
 */
export async function triggerPrecaching() {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        console.log('📦 Triggering application precache...');
        navigator.serviceWorker.controller.postMessage({
            type: 'CACHE_URLS',
            payload: APP_ROUTES
        });
    } else {
        console.warn('⚠️ Service Worker controller not available for precaching.');
    }
}
