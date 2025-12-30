import { openDB } from 'idb';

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
 */

export const initDB = async () => {
    return openDB(DB_NAME, 11, {
        upgrade(db, oldVersion, newVersion, transaction) {
            // ... (rest of stores)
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

            // Version 11: Sales Returns
            if (!db.objectStoreNames.contains('sale_returns')) {
                db.createObjectStore('sale_returns', { keyPath: 'id' });
            }
        },
    });
};

export const saveConfig = async (config) => {
    console.log("Saving config:", config);
    const db = await initDB();
    await db.put(STORE_NAME, { id: 'config', ...config });
};

export const getConfig = async () => {
    const db = await initDB();
    return db.get(STORE_NAME, 'config');
};
