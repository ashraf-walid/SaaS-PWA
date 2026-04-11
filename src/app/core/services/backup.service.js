
import { initDB, getLastDataChange, getSequenceValue } from "../../utils/db";

const BACKUP_VERSION = "1.0";
const META_KEY = "saas_pwa_backup_meta";

/**
 * Export all data from IndexedDB
 * Uses dynamic store discovery to ensure all current and future stores are included.
 */
export async function exportBackup() {
    try {
        const db = await initDB();
        const storeNames = Array.from(db.objectStoreNames); // Get all store names dynamically

        if (storeNames.length === 0) {
            return { success: false, errors: ["قاعدة البيانات فارغة"] };
        }

        const backupData = {};

        // Read all stores in parallel (Read-Only)
        // We create a transaction for consistency snapshot if possible, or just individual gets
        const tx = db.transaction(storeNames, 'readonly');

        const promises = storeNames.map(async (storeName) => {
            const records = await tx.objectStore(storeName).getAll();
            backupData[storeName] = records;
        });

        await Promise.all(promises);
        await tx.done;

        // Construct final backup object
        const finalObject = {
            meta: {
                appName: "SaaS-PWA",
                version: BACKUP_VERSION,
                timestamp: Date.now(),
                storesCount: storeNames.length,
                recordsCount: Object.values(backupData).reduce((acc, curr) => acc + curr.length, 0),
                updatedAt: getLastDataChange() || Date.now(),
                sequence: await getSequenceValue()
            },
            data: backupData
        };

        return { success: true, data: finalObject };

    } catch (error) {
        console.error("Export Error:", error);
        return { success: false, errors: ["فشل في استخراج البيانات: " + error.message] };
    }
}

/**
 * Validate Backup File Structure
 */
export function isValidBackup(fileContent) {
    if (!fileContent || typeof fileContent !== 'object') {
        return { valid: false, error: "ملف غير صالح (ليس JSON)" };
    }

    if (!fileContent.meta || !fileContent.data) {
        return { valid: false, error: "هيكلية الملف غير صالحة (مفقود Meta أو Data)" };
    }

    if (fileContent.meta.appName !== "SaaS-PWA") {
        return { valid: false, error: "هذا الملف لا ينتمي لهذا التطبيق" };
    }

    // Check if data values are arrays
    for (const [key, value] of Object.entries(fileContent.data)) {
        if (!Array.isArray(value)) {
            return { valid: false, error: `البيانات في الجدول ${key} تالفة` };
        }
    }

    return { valid: true };
}

/**
 * Restore Backup
 * CRITICAL: Wipes all existing data and replaces it with backup data.
 * Uses atomic transaction for safety.
 */
export async function restoreBackup(backupObject) {
    try {
        // 1. Validation again just in case
        const validation = isValidBackup(backupObject);
        if (!validation.valid) {
            return { success: false, errors: [validation.error] };
        }

        const db = await initDB();
        const currentStoreNames = Array.from(db.objectStoreNames);
        const backupStoreNames = Object.keys(backupObject.data);

        // ⚡ CRITICAL: Save the current license config BEFORE wiping the DB.
        // This prevents an old backup from overwriting the active license,
        // restoring an expired token, or binding to a different device.
        const activeConfig = await db.get('app-config', 'config') || null;

        // We need a transaction that covers ALL stores involved (Current DB stores)
        // Note: If backup has a store that DOESN'T exist in DB Schema, we can't import it (Schema migration needed)
        // So we filter backup stores to valid current stores
        const validTargetStores = backupStoreNames.filter(name => currentStoreNames.includes(name));

        if (validTargetStores.length === 0) {
            return { success: false, errors: ["لا توجد جداول متطابقة لاستعادتها"] };
        }

        // Stores to clear: All current stores we want to wipe
        // We do not clear 'users' or 'audit_log' if the backup is old and doesn't contain them
        const storesToClear = currentStoreNames.filter(name => {
            if (name === 'users' && !backupStoreNames.includes('users')) return false;
            if (name === 'audit_log' && !backupStoreNames.includes('audit_log')) return false;
            return true;
        });

        // Transaction scope must cover all stores we'll touch (cleared + written)
        const allTouchedStores = new Set([...storesToClear, ...validTargetStores]);
        const tx = db.transaction(Array.from(allTouchedStores), 'readwrite');

        // Step A: CLEAR Target Stores
        // This is the "Wipe" phase.
        await Promise.all(storesToClear.map(name => tx.objectStore(name).clear()));

        // Step B: BULK INSERT (skip app-config — handled separately below)
        for (const storeName of validTargetStores) {
            if (storeName === 'app-config') continue; // ← protected store
            const records = backupObject.data[storeName];
            const store = tx.objectStore(storeName);

            // Add all records
            for (const record of records) {
                await store.add(record);
            }
        }

        // Step C: Commit
        // If any error happened above -> tx.abort() automatically called by IDB wrapper or error bubbles up
        await tx.done;

        // Save last restore date and sync the last change time from backup
        localStorage.setItem('last_restore_date', Date.now());
        if (backupObject.meta.updatedAt) {
            localStorage.setItem('last_db_change', backupObject.meta.updatedAt);
        }

        // Step D: Re-write the ACTIVE config (license preserved), only update
        // non-sensitive metadata (sequence, updatedAt) from the backup.
        // This guarantees the restored backup cannot downgrade or expire the license.
        const configToWrite = activeConfig
            ? {
                ...activeConfig,
                sequence: backupObject.meta.sequence ?? activeConfig.sequence ?? 0,
                updatedAt: backupObject.meta.updatedAt ?? activeConfig.updatedAt ?? Date.now(),
            }
            : {
                id: 'config',
                sequence: backupObject.meta.sequence || 0,
                updatedAt: backupObject.meta.updatedAt || Date.now(),
            };

        await db.put('app-config', configToWrite);

        return { success: true };

    } catch (error) {
        console.error("Restore Error:", error);
        // Ideally IndexedDB rolls back automatically on error within tx
        return { success: false, errors: ["فشل في استعادة النسخة الاحتياطية. لم يتم إجراء تغييرات." + error.message] };
    }
}

/**
 * Get Last Backup Date (from LocalStorage)
 */
export function getLastBackupDate() {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('last_backup_date');
}

/**
 * Set Last Backup Date
 */
export function setCheckBackupDate() {
    if (typeof window === 'undefined') return;
    localStorage.setItem('last_backup_date', Date.now());
}
