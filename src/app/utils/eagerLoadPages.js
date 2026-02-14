/**
 * Eager Load Critical Pages
 * 
 * This utility pre-loads critical page components to ensure they work offline.
 * It forces Next.js to load the JavaScript chunks for these pages.
 */

/**
 * Eagerly load all critical pages by importing their components
 * This ensures their JavaScript chunks are loaded and cached
 */
export async function eagerLoadCriticalPages() {
    console.log('🚀 Starting eager loading of critical pages...');
    
    const loadPromises = [];
    
    try {
        // Dashboard pages
        loadPromises.push(
            import('@/app/features/sales/AddSale').catch(e => console.warn('Failed to load AddSale:', e)),
            import('@/app/features/sales/SaleReturn').catch(e => console.warn('Failed to load SaleReturn:', e)),
            import('@/app/features/purchases/AddPurchase').catch(e => console.warn('Failed to load AddPurchase:', e)),
            import('@/app/features/purchases/PurchaseReturn').catch(e => console.warn('Failed to load PurchaseReturn:', e))
        );
        
        // Customer pages
        loadPromises.push(
            import('@/app/features/customers/AddCustomer').catch(e => console.warn('Failed to load AddCustomer:', e))
        );
        
        // Item pages
        loadPromises.push(
            import('@/app/features/items/AddItem').catch(e => console.warn('Failed to load AddItem:', e))
        );
        
        // Supplier pages
        loadPromises.push(
            import('@/app/features/suppliers/AddSupplier').catch(e => console.warn('Failed to load AddSupplier:', e))
        );
        
        // Settings pages
        loadPromises.push(
            import('@/app/features/settings/BackupSettings').catch(e => console.warn('Failed to load BackupSettings:', e))
        );
        
        await Promise.all(loadPromises);
        
        console.log('✅ Eager loading complete');
        return { success: true, loaded: loadPromises.length };
    } catch (error) {
        console.error('❌ Error during eager loading:', error);
        return { success: false, error: error.message };
    }
}

/**
 * Pre-load critical services to ensure they're available offline
 */
export async function preloadCriticalServices() {
    console.log('📦 Pre-loading critical services...');
    
    try {
        // Import all services to ensure they're bundled
        await Promise.all([
            import('@/app/core/services/item.service'),
            import('@/app/core/services/customer.service'),
            import('@/app/core/services/supplier.service'),
            import('@/app/core/services/sale.service'),
            import('@/app/core/services/purchase.service'),
            import('@/app/core/services/stock.service'),
            import('@/app/core/services/location.service'),
            import('@/app/core/services/category.service'),
            import('@/app/core/services/treasury.service'),
        ]);
        
        console.log('✅ Services pre-loaded');
        return { success: true };
    } catch (error) {
        console.error('❌ Error pre-loading services:', error);
        return { success: false, error: error.message };
    }
}
