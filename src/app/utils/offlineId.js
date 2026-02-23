/**
 * Extract real ID from URL in offline mode
 * 
 * When Service Worker serves a shell page with OFFLINE_CACHE placeholder,
 * both server and client params will return 'OFFLINE_CACHE'.
 * This utility extracts the real ID from window.location.pathname.
 * 
 * @param {Object} paramsValues - Server params from use(params)
 * @param {string} pattern - Regex pattern to extract ID (e.g., '/customers/([^/]+)')
 * @returns {string|null} - Real ID or null
 */
export function getRealIdFromUrl(paramsValues, pattern) {
    // Server-side: use params as-is
    if (typeof window === 'undefined') {
        return paramsValues?.id;
    }
    
    // If params have real ID (not OFFLINE_CACHE), use it
    if (paramsValues?.id && paramsValues.id !== 'OFFLINE_CACHE') {
        return paramsValues.id;
    }
    
    // Extract from URL pathname
    const pathname = window.location.pathname;
    const match = pathname.match(pattern);
    return match ? match[1] : paramsValues?.id;
}

/**
 * Predefined patterns for common routes
 */
export const ID_PATTERNS = {
    customers: /\/customers\/([^/]+)/,
    items: /\/items\/([^/]+)/,
    suppliers: /\/suppliers\/([^/]+)/,
    locations: /\/locations\/([^/]+)/,
    saleReturns: /\/sales\/return\/([^/]+)/,
    purchaseReturns: /\/purchases\/return\/([^/]+)/,
    sales: /\/sales\/([^/]+)/,
    purchases: /\/purchases\/([^/]+)/,
};
