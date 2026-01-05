
/**
 * Application Routes to Precache for Offline Use
 * These cover all major functional areas of the ERP.
 */
export const APP_ROUTES = [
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
    '/offline.html'
];

/**
 * Trigger Service Worker Pre-caching
 * Sends a list of URLs to the active service worker to be stored in the cache.
 */
export async function triggerPrecaching() {
    if (!('serviceWorker' in navigator)) return;

    // Helper to send the message
    const sendPrecacheMessage = (controller) => {
        console.log('📦 Triggering application precache...');
        controller.postMessage({
            type: 'CACHE_URLS',
            payload: APP_ROUTES
        });
    };

    // If already controlled, send immediately
    if (navigator.serviceWorker.controller) {
        sendPrecacheMessage(navigator.serviceWorker.controller);
    } else {
        // Wait for the service worker to take control
        console.log('⏳ Waiting for Service Worker to take control...');
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (navigator.serviceWorker.controller) {
                sendPrecacheMessage(navigator.serviceWorker.controller);
            }
        }, { once: true });

        // Also check if ready but not yet controlling (force it)
        try {
            const registration = await navigator.serviceWorker.ready;
            if (registration.active && !navigator.serviceWorker.controller) {
                // If active but not controlling, we might need a refresh or just wait for controllerchange
                // In many cases, clients.claim() in activate handles this.
            }
        } catch (err) {
            console.error('❌ Service Worker ready error:', err);
        }
    }
}
