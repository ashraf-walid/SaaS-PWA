/**
 * permissions.js
 * ==============
 * Central authority for all role-based access control (RBAC) in the application.
 *
 * Roles:
 *   admin      - Full access including user management (the subscriber/business owner)
 *   accountant - Sales, purchases, reports — no settings or user management
 *   cashier    - Sales only — front-desk operations
 *   warehouse  - Purchases + inventory management — no financial visibility
 *
 * Resources match the app's main feature areas.
 * Actions: 'view' | 'create' | 'edit' | 'delete' | 'print' | 'return' | 'import' | 'view_cost' | 'edit_cost'
 */

export const ROLES = {
    ADMIN:      'admin',
    ACCOUNTANT: 'accountant',
    CASHIER:    'cashier',
    WAREHOUSE:  'warehouse',
};

export const ROLE_LABELS = {
    admin:      { ar: 'مدير', en: 'Admin' },
    accountant: { ar: 'محاسب', en: 'Accountant' },
    cashier:    { ar: 'كاشير', en: 'Cashier' },
    warehouse:  { ar: 'امين مخزن', en: 'Warehouse' },
};

/**
 * Permission Matrix
 * Each key is a resource, value is an array of allowed actions for that role.
 */
export const PERMISSIONS = {
    [ROLES.ADMIN]: {
        dashboard:  ['view', 'create', 'edit', 'delete', 'print', 'return'],
        sales:      ['view', 'create', 'edit', 'delete', 'print', 'return'],
        purchases:  ['view', 'create', 'edit', 'delete', 'print', 'return'],
        items:      ['view', 'create', 'edit', 'delete', 'print', 'return', 'view_cost', 'edit_cost'],
        categories: ['view', 'create', 'edit', 'delete', 'print', 'return'],
        customers:  ['view', 'create', 'edit', 'delete', 'print', 'return'],
        suppliers:  ['view', 'create', 'edit', 'delete', 'print', 'return'],
        locations:  ['view', 'create', 'edit', 'delete', 'print', 'return'],
        treasury:   ['view', 'create', 'edit', 'delete', 'print', 'return'],
        expenses:   ['view', 'create', 'edit', 'delete', 'print', 'return'],
        reports:    ['view', 'create', 'edit', 'delete', 'print', 'return'],
        settings:   ['view', 'create', 'edit', 'delete', 'print', 'return'],
        users:      ['view', 'create', 'edit', 'delete', 'print', 'return'], 
    },

    [ROLES.ACCOUNTANT]: {
        dashboard:  ['view'],
        sales:      ['view', 'create', 'print', 'return'],
        purchases:  ['view', 'create', 'print', 'return'],
        items:      ['view'],
        categories: ['view'],
        customers:  ['view', 'create', 'edit', 'print'],
        suppliers:  ['view', 'create', 'edit'],
        locations:  ['view'],
        treasury:   ['view'],
        expenses:   ['view', 'create', 'edit', 'delete', 'print', 'return'],
        reports:    [],
        settings:   [],
        users:      [],
    },

    [ROLES.CASHIER]: {
        dashboard:  ['view'],
        sales:      ['view', 'create', 'print'],
        purchases:  [],
        items:      ['view'],
        categories: ['view'],
        customers:  ['view', 'create'],
        suppliers:  [],
        locations:  [],
        treasury:   [],
        expenses:   [],
        reports:    [],
        settings:   [],
        users:      [],
    },

    [ROLES.WAREHOUSE]: {
        dashboard:  ['view'],
        sales:      [],
        purchases:  ['view', 'create', 'print'],
        items:      ['view', 'create', 'edit'],
        categories: ['view', 'create', 'edit'],
        customers:  [],
        suppliers:  ['view', 'create'],
        locations:  ['view'],
        treasury:   [],
        expenses:   [],
        reports:    [],
        settings:   [],
        users:      [],
    },
};

/**
 * Check if a role has permission to perform an action on a resource.
 *
 * @param {string} role     - One of ROLES values
 * @param {string} resource - Resource key (e.g. 'sales', 'users')
 * @param {string} action   - Action string (e.g. 'view', 'delete')
 * @returns {boolean}
 *
 * @example
 *   can('cashier', 'sales', 'create')  // true
 *   can('cashier', 'users', 'view')    // false
 */
export const can = (role, resource, action) => {
    if (!role || !resource || !action) return false;
    return PERMISSIONS[role]?.[resource]?.includes(action) ?? false;
};

/**
 * Get all allowed actions for a role on a resource.
 *
 * @param {string} role
 * @param {string} resource
 * @returns {string[]}
 */
export const getAllowedActions = (role, resource) => {
    return PERMISSIONS[role]?.[resource] ?? [];
};

/**
 * Check if the role can access any action on the resource (used to show/hide nav items).
 *
 * @param {string} role
 * @param {string} resource
 * @returns {boolean}
 */
export const canAccessResource = (role, resource) => {
    const actions = getAllowedActions(role, resource);
    return actions.length > 0;
};
