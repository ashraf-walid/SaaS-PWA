/**
 * auditLog.service.js
 * ===================
 * Administrative audit trail — records WHO did WHAT and WHEN.
 *
 * This is SEPARATE from event_logs (which tracks technical system errors).
 * audit_log tracks intentional user actions: logins, CRUD operations, etc.
 *
 * The existing log.service.js (event_logs) is enhanced to also carry
 * userId/userName when a user session is active. This service handles
 * the admin-facing audit trail stored in the `audit_log` IDB store.
 */

import { initDB } from '../../utils/db';

const STORE = 'audit_log';

/**
 * Supported audit actions.
 */
export const AUDIT_ACTION = {
    LOGIN:    'login',
    LOGOUT:   'logout',
    CREATE:   'create',
    EDIT:     'edit',
    DELETE:   'delete',
    PRINT:    'print',
    RETURN:   'return',
    IMPORT:   'import',
    RESET_PW: 'reset_password',
    ACTIVATE: 'activate',
    DEACTIVATE: 'deactivate',
};

/**
 * Supported audit resources (mirrors permission resource keys).
 */
export const AUDIT_RESOURCE = {
    AUTH:      'auth',
    SALES:     'sales',
    PURCHASES: 'purchases',
    ITEMS:     'items',
    CUSTOMERS: 'customers',
    SUPPLIERS: 'suppliers',
    LOCATIONS: 'locations',
    TREASURY:  'treasury',
    EXPENSES:  'expenses',
    REPORTS:   'reports',
    USERS:     'users',
    SETTINGS:  'settings',
};

// ─────────────────────────────────────────────
// Internal helper — read current session
// ─────────────────────────────────────────────
const getCurrentSession = () => {
    if (typeof window === 'undefined') return null;
    try {
        return JSON.parse(localStorage.getItem('user_session') || 'null');
    } catch {
        return null;
    }
};

// ─────────────────────────────────────────────
// Core logging function
// ─────────────────────────────────────────────

/**
 * Record an audit event.
 *
 * @param {string} action       - From AUDIT_ACTION
 * @param {string} resource     - From AUDIT_RESOURCE
 * @param {object} [meta]       - Optional extra data (resourceId, label, changes, etc.)
 * @param {object} [userOverride] - Provide user data explicitly (e.g. on login before session is set)
 * @returns {Promise<void>}
 */
export const logAudit = async (action, resource, meta = {}, userOverride = null) => {
    try {
        const db = await initDB();
        const session = userOverride || getCurrentSession();

        const entry = {
            id:         crypto.randomUUID(),
            action,
            resource,
            userId:     session?.userId   || 'system',
            userName:   session?.name     || 'النظام',
            userRole:   session?.role     || null,
            meta,                              // e.g. { resourceId: 'INV-001', label: 'فاتورة مبيعات' }
            timestamp:  Date.now(),
        };

        await db.add(STORE, entry);
    } catch (err) {
        // Never crash the main flow because of logging
        console.warn('[auditLog] Failed to write audit entry:', err);
    }
};

// ─────────────────────────────────────────────
// Query functions
// ─────────────────────────────────────────────

/**
 * Get audit log entries with optional filters.
 *
 * @param {object} options
 * @param {number}  [options.limit=200]
 * @param {string}  [options.userId]    - Filter by user
 * @param {string}  [options.resource]  - Filter by resource
 * @param {string}  [options.action]    - Filter by action
 * @param {number}  [options.startDate] - ms timestamp
 * @param {number}  [options.endDate]   - ms timestamp
 * @returns {Promise<object[]>}
 */
export const getAuditLogs = async ({
    limit = 200,
    userId = null,
    resource = null,
    action = null,
    startDate = null,
    endDate = null,
} = {}) => {
    const db = await initDB();
    const tx = db.transaction(STORE, 'readonly');
    const index = tx.objectStore(STORE).index('timestamp');

    let range = null;
    if (startDate && endDate) {
        range = IDBKeyRange.bound(startDate, endDate);
    } else if (startDate) {
        range = IDBKeyRange.lowerBound(startDate);
    } else if (endDate) {
        range = IDBKeyRange.upperBound(endDate);
    }

    const results = [];
    let cursor = await index.openCursor(range, 'prev'); // newest first

    while (cursor && results.length < limit) {
        const entry = cursor.value;
        let match = true;

        if (userId   && entry.userId   !== userId)   match = false;
        if (resource && entry.resource !== resource) match = false;
        if (action   && entry.action   !== action)   match = false;

        if (match) results.push(entry);
        cursor = await cursor.continue();
    }

    return results;
};

/**
 * Purge the oldest N audit entries.
 * @param {number} limit
 */
export const clearOldestLogs = async (limit = 10) => {
    try {
        const db = await initDB();
        const tx = db.transaction(STORE, 'readwrite');
        const store = tx.objectStore(STORE);
        const index = store.index('timestamp');

        // null means no range, get the first {limit} keys.
        // since the index is on timestamp, this gets the oldest records.
        const keysToDelete = await index.getAllKeys(null, limit);

        for (const key of keysToDelete) {
            store.delete(key); 
        }

        await tx.done;
        return { success: true, deletedCount: keysToDelete.length };
    } catch (err) {
        console.error('[auditLog] Failed to clear oldest entries:', err);
        return { success: false, err };
    }
};

/**
 * Get total count of audit logs.
 */
export const getAuditLogCount = async () => {
    try {
        const db = await initDB();
        return await db.count(STORE);
    } catch (err) {
        console.error('[auditLog] Failed to get count:', err);
        return 0;
    }
};

