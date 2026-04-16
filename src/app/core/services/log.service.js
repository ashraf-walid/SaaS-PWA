import { initDB } from "../../utils/db";
import { LOG_SEVERITY } from "../../../constants/logSeverity";

const STORE_LOGS = "event_logs";

/**
 * Log an event to the database
 * @param {string} type - Event type from EVENT_TYPES
 * @param {object} details - Additional meta data
 * @param {string} severity - 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL'
 * @param {string} source - Origin of event (e.g. 'sales', 'auth', 'system')
 */
export async function addLog(type, details = {}, severity = LOG_SEVERITY.INFO, source = 'system') {
    try {
        const db = await initDB();
        
        // Optimize storage: Only save userAgent for errors
        const userAgent = (severity === LOG_SEVERITY.ERROR || severity === LOG_SEVERITY.CRITICAL) 
            ? (typeof navigator !== 'undefined' ? navigator.userAgent : 'Server/Unknown')
            : undefined;

        // Enrich log with current user session info (if available)
        let userId = 'system';
        let userName = 'النظام';
        if (typeof window !== 'undefined') {
            try {
                const session = JSON.parse(localStorage.getItem('user_session') || 'null');
                if (session?.userId) {
                    userId = session.userId;
                    userName = session.name || 'مستخدم';
                }
            } catch { /* silent */ }
        }

        const logEntry = {
            id: crypto.randomUUID(),
            type,
            severity,
            source,
            details,
            userId,
            userName,
            timestamp: Date.now(),
            userAgent // Will be undefined (not saved) for INFO/WARNING
        };

        await db.add(STORE_LOGS, logEntry);
        
        // Console reflection for development
        if (severity === LOG_SEVERITY.ERROR || severity === LOG_SEVERITY.CRITICAL) {
            console.error(`[${source}:${type}]`, details);
        }

        return { success: true, id: logEntry.id };
    } catch (error) {
        console.error("Failed to write log:", error);
        // We do not throw here to avoid breaking the main app flow just because logging failed
        return { success: false, error };
    }
}

/**
 * Retrieve logs with filtering options
 * @returns {Promise<Array>} Array of log entries
 */
export async function getLogs({ limit = 100, type = null, severity = null, startDate = null, endDate = null } = {}) {
    const db = await initDB();
    const tx = db.transaction(STORE_LOGS, 'readonly');
    const store = tx.objectStore(STORE_LOGS);
    const index = store.index('timestamp');

    let range = null;
    if (startDate && endDate) {
        range = IDBKeyRange.bound(startDate, endDate);
    } else if (startDate) {
        range = IDBKeyRange.lowerBound(startDate);
    } else if (endDate) {
        range = IDBKeyRange.upperBound(endDate);
    }

    let logs = [];
    // 'prev' direction gives newest logs first
    let cursor = await index.openCursor(range, 'prev');

    while (cursor && logs.length < limit) {
        const log = cursor.value;
        let match = true;

        if (type && log.type !== type) match = false;
        if (severity && log.severity !== severity) match = false;

        if (match) {
            logs.push(log);
        }
        cursor = await cursor.continue();
    }

    return logs;
}

/**
 * Purge the oldest N log entries.
 * @param {number} limit
 */
export async function clearOldestLogs(limit = 10) {
    try {
        const db = await initDB();
        const tx = db.transaction(STORE_LOGS, 'readwrite');
        const store = tx.objectStore(STORE_LOGS);
        const index = store.index('timestamp');

        // null range means all records, limit to oldest {limit} entries
        const keysToDelete = await index.getAllKeys(null, limit);
        
        for (const key of keysToDelete) {
            store.delete(key);
        }
        
        await tx.done;
        return { success: true, deletedCount: keysToDelete.length };
    } catch (error) {
        console.error("Failed to clear oldest logs:", error);
        return { success: false, error };
    }
}

/**
 * Get total count of system logs.
 */
export async function getLogCount() {
    try {
        const db = await initDB();
        return await db.count(STORE_LOGS);
    } catch (error) {
        console.error("Failed to get log count:", error);
        return 0;
    }
}
