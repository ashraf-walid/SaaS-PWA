import { openDB } from 'idb';
import { createSecureConfig } from './security';

const DB_NAME = 'app-db';
const STORE_NAME = 'app-config';

/**
 * Storage Architecture:
 * 
 * IndexedDB = Source of Truth (Primary Storage)
 * - Stores all application data
 * - Larger capacity (50MB+)
 * - Asynchronous (non-blocking)
 * - More secure (harder to tamper)
 * 
 * localStorage = Session Flag Only
 * - Stores only 'app_session' flag ('active', 'pending', or null)
 * - Fast synchronous check
 * - Used for quick routing decisions
 * - Always verify against IndexedDB
 * 
 * Flow:
 * 1. Check localStorage for session flag (fast)
 * 2. Load actual data from IndexedDB (secure)
 * 3. Verify integrity
 * 4. Proceed
 * 
 * Data Tracking:
 * - 'last_db_change' in localStorage tracks the last time any record was modified.
 */
export const trackDataChange = async () => {
    if (typeof window !== 'undefined') {
        const now = Date.now();
        localStorage.setItem('last_db_change', now);

        // Update sequence in DB
        try {
            const db = await initDB();
            const config = await db.get(STORE_NAME, 'config') || { id: 'config' };
            config.sequence = (config.sequence || 0) + 1;
            config.updatedAt = now;
            const secureConfig = await createSecureConfig(config);
            await db.put(STORE_NAME, secureConfig);
        } catch (e) {
            console.error("Failed to update sequence", e);
        }
    }
};

export const getLastDataChange = () => {
    if (typeof window !== 'undefined') {
        return localStorage.getItem('last_db_change');
    }
    return null;
};

export const getSequenceValue = async () => {
    try {
        const db = await initDB();
        const config = await db.get(STORE_NAME, 'config');
        return config?.sequence || 0;
    } catch (e) {
        return 0;
    }
};

export const initDB = async () => {
    return openDB(DB_NAME, 23, {
        upgrade(db, oldVersion, newVersion, transaction) {
            if (!db.objectStoreNames.contains('system_settings')) {
                db.createObjectStore('system_settings', { keyPath: 'id' });
            }
            // Version 1-20 migrations...
            if (!db.objectStoreNames.contains('stock_movements')) {
                const movementStore = db.createObjectStore('stock_movements', { keyPath: 'id' });
                movementStore.createIndex('itemId', 'itemId', { unique: false });
                movementStore.createIndex('createdAt', 'createdAt', { unique: false });
            }
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }

            if (!db.objectStoreNames.contains('items')) {
                db.createObjectStore('items', { keyPath: 'id' });
            }

            if (!db.objectStoreNames.contains('categories')) {
                db.createObjectStore('categories', { keyPath: 'id' });
            }

            if (!db.objectStoreNames.contains('customers')) {
                db.createObjectStore('customers', { keyPath: 'id' });
            }

            if (!db.objectStoreNames.contains('suppliers')) {
                db.createObjectStore('suppliers', { keyPath: 'id' });
            }

            // Version 6: Purchases store
            if (!db.objectStoreNames.contains('purchases')) {
                db.createObjectStore('purchases', { keyPath: 'id' });
            }

            // Version 7: Sales and Treasury stores
            if (!db.objectStoreNames.contains('sales')) {
                db.createObjectStore('sales', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('treasury')) {
                db.createObjectStore('treasury', { keyPath: 'id', autoIncrement: true });
            }

            // Version 8: Locations and Stocks stores
            if (!db.objectStoreNames.contains('locations')) {
                db.createObjectStore('locations', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('stocks')) {
                db.createObjectStore('stocks', { keyPath: 'id' });
            }

            // Version 10: Expenses
            if (!db.objectStoreNames.contains('expenses')) {
                db.createObjectStore('expenses', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('expense_categories')) {
                db.createObjectStore('expense_categories', { keyPath: 'id' });
            }

            if (!db.objectStoreNames.contains('sale_returns')) {
                db.createObjectStore('sale_returns', { keyPath: 'id' });
            }

            // Version 12: Extra indexes for locations integrity
            if (newVersion >= 12) {
                const stockStore = transaction.objectStore('stocks');
                if (!stockStore.indexNames.contains('locationId')) {
                    stockStore.createIndex('locationId', 'locationId', { unique: false });
                }

                const movementStore = transaction.objectStore('stock_movements');
                if (!movementStore.indexNames.contains('fromLocationId')) {
                    movementStore.createIndex('fromLocationId', 'fromLocationId', { unique: false });
                }
                if (!movementStore.indexNames.contains('toLocationId')) {
                    movementStore.createIndex('toLocationId', 'toLocationId', { unique: false });
                }

                const salesStore = transaction.objectStore('sales');
                if (!salesStore.indexNames.contains('locationId')) {
                    salesStore.createIndex('locationId', 'locationId', { unique: false });
                }

                const purchasesStore = transaction.objectStore('purchases');
                if (!purchasesStore.indexNames.contains('locationId')) {
                    purchasesStore.createIndex('locationId', 'locationId', { unique: false });
                }
            }

            if (!db.objectStoreNames.contains('supplier_payments')) {
                const spStore = db.createObjectStore('supplier_payments', { keyPath: 'id' });
                spStore.createIndex('supplierId', 'supplierId', { unique: false });
                spStore.createIndex('paymentDate', 'paymentDate', { unique: false });
            }

            if (!db.objectStoreNames.contains('customer_payments')) {
                const cpStore = db.createObjectStore('customer_payments', { keyPath: 'id' });
                cpStore.createIndex('customerId', 'customerId', { unique: false });
                cpStore.createIndex('paymentDate', 'paymentDate', { unique: false });
            }

            if (!db.objectStoreNames.contains('purchase_returns')) {
                db.createObjectStore('purchase_returns', { keyPath: 'id' });
            }

            // Version 17: Event Logs
            if (!db.objectStoreNames.contains('event_logs')) {
                const logStore = db.createObjectStore('event_logs', { keyPath: 'id' });
                logStore.createIndex('type', 'type', { unique: false });
                logStore.createIndex('timestamp', 'timestamp', { unique: false });
                logStore.createIndex('severity', 'severity', { unique: false });
            }

            // Version 18: Price History - Track all cost price changes
            if (!db.objectStoreNames.contains('price_history')) {
                const priceStore = db.createObjectStore('price_history', { keyPath: 'id' });
                priceStore.createIndex('itemId', 'itemId', { unique: false });
                priceStore.createIndex('date', 'date', { unique: false });
            }

            // Version 22: Multi-user system
            // users: stores app-level users (manager + employees) with hashed passwords & roles
            if (!db.objectStoreNames.contains('users')) {
                const userStore = db.createObjectStore('users', { keyPath: 'id' });
                userStore.createIndex('username', 'username', { unique: true });
                userStore.createIndex('role', 'role', { unique: false });
                userStore.createIndex('isActive', 'isActive', { unique: false });
            }

            // audit_log: administrative trail — who did what and when (separate from event_logs)
            if (!db.objectStoreNames.contains('audit_log')) {
                const auditStore = db.createObjectStore('audit_log', { keyPath: 'id' });
                auditStore.createIndex('userId', 'userId', { unique: false });
                auditStore.createIndex('timestamp', 'timestamp', { unique: false });
                auditStore.createIndex('resource', 'resource', { unique: false });
                auditStore.createIndex('action', 'action', { unique: false });
            }

            // Version 23: Reconciliations - Track inventory adjustments
            if (!db.objectStoreNames.contains('reconciliations')) {
                const reconciliationStore = db.createObjectStore('reconciliations', { keyPath: 'id' });
                reconciliationStore.createIndex('itemId', 'itemId', { unique: false });
                reconciliationStore.createIndex('locationId', 'locationId', { unique: false });
                reconciliationStore.createIndex('createdAt', 'createdAt', { unique: false });
            }
        },
    });
};

export const saveConfig = async (config, isInternal = false) => {
    console.log("Saving config to DB...", isInternal ? "(Internal)" : "(Data Change)");
    const db = await initDB();
    // Wrap with secure checksum before saving
    const secureConfig = await createSecureConfig(config);
    await db.put(STORE_NAME, secureConfig);

    // Only track as a data change if NOT an internal update (like heartbeat/auth check)
    if (!isInternal) {
        await trackDataChange();
    }
};

export const getConfig = async () => {
    const db = await initDB();
    return db.get(STORE_NAME, 'config');
};
