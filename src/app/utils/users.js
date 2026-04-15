/**
 * users.js
 * ========
 * Local user management layer for the multi-user ERP system.
 *
 * All data is stored in IndexedDB ('users' store).
 * Passwords are hashed with SHA-256 via Web Crypto API — never stored in plain text.
 *
 * The first user (admin) is auto-created from the existing `config` record
 * that was set up during the SaaS onboarding flow — no separate setup page needed.
 */

import { initDB } from './db';

const STORE = 'users';

// ─────────────────────────────────────────────
// Password Hashing (SHA-256 via Web Crypto API)
// ─────────────────────────────────────────────

/**
 * Hash a plain-text password using SHA-256.
 * Returns a hex string. This operation is one-way — cannot be reversed.
 */
export const hashPassword = async (plainText) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(plainText);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

/**
 * Verify a plain-text password against a stored hash.
 */
export const verifyPassword = async (plainText, storedHash) => {
    const hash = await hashPassword(plainText);
    return hash === storedHash;
};

// ─────────────────────────────────────────────
// User CRUD
// ─────────────────────────────────────────────

/**
 * Create a new user.
 *
 * @param {object} params
 * @param {string} params.username  - Unique login name (no spaces, no Arabic)
 * @param {string} params.password  - Plain-text password (will be hashed before saving)
 * @param {string} params.name      - Display name (Arabic allowed)
 * @param {string} params.role      - One of: 'admin' | 'accountant' | 'cashier' | 'warehouse'
 * @returns {Promise<object>}       - The saved user object (without passwordHash)
 */
export const createUser = async ({ username, password, name, role }) => {
    const db = await initDB();

    // Check username uniqueness
    const existing = await db.getFromIndex(STORE, 'username', username.trim().toLowerCase());
    if (existing) {
        throw new Error('اسم المستخدم مستخدم بالفعل');
    }

    const passwordHash = await hashPassword(password);

    const user = {
        id:           crypto.randomUUID(),
        username:     username.trim().toLowerCase(),
        passwordHash,
        name:         name.trim(),
        role,
        isActive:     true,
        mustChangePassword: false,
        createdAt:    Date.now(),
        updatedAt:    Date.now(),
        lastLogin:    null,
    };

    await db.add(STORE, user);

    // Return user without sensitive fields
    const { passwordHash: _, ...safeUser } = user;
    return safeUser;
};

/**
 * Bootstrap the admin user from the existing SaaS `config` record.
 * Called once on first load if no users exist yet.
 * Uses the business owner's name from config as the display name.
 *
 * @param {object} config - The existing app config from IndexedDB
 * @param {string} defaultPassword - Initial password for the admin (shown to the manager)
 * @returns {Promise<object|null>} - Created admin user or null if users already exist
 */
export const bootstrapAdminFromConfig = async (config, defaultPassword = 'admin123') => {
    const db = await initDB();
    const userCount = await db.count(STORE);

    if (userCount > 0) return null; // Already bootstrapped

    const ownerName = config?.businessData?.ownerName || 'المدير';
    const adminUser = await createUser({
        username: 'admin',
        password:  defaultPassword,
        name:      ownerName,
        role:      'admin',
    });

    return adminUser;
};

/**
 * Get all users (without password hashes).
 * @returns {Promise<object[]>}
 */
export const getAllUsers = async () => {
    const db = await initDB();
    const users = await db.getAll(STORE);
    return users.map(({ passwordHash: _, ...u }) => u);
};

/**
 * Get a single user by ID (without password hash).
 * @param {string} id
 * @returns {Promise<object|null>}
 */
export const getUserById = async (id) => {
    const db = await initDB();
    const user = await db.get(STORE, id);
    if (!user) return null;
    const { passwordHash: _, ...safeUser } = user;
    return safeUser;
};

/**
 * Update user fields (name, role, isActive).
 * Password changes go through changePassword() instead.
 *
 * @param {string} id
 * @param {object} updates - { name?, role?, isActive? }
 * @returns {Promise<object>} - Updated user (without passwordHash)
 */
export const updateUser = async (id, updates) => {
    const db = await initDB();
    const user = await db.get(STORE, id);
    if (!user) throw new Error('المستخدم غير موجود');

    // Prevent deactivating the last active admin
    if (updates.isActive === false && user.role === 'admin') {
        const allUsers = await db.getAll(STORE);
        const activeAdmins = allUsers.filter(u => u.role === 'admin' && u.isActive && u.id !== id);
        if (activeAdmins.length === 0) {
            throw new Error('لا يمكن تعطيل المدير الوحيد في النظام');
        }
    }

    const updated = {
        ...user,
        ...updates,
        updatedAt: Date.now(),
    };

    await db.put(STORE, updated);
    const { passwordHash: _, ...safeUser } = updated;
    return safeUser;
};

/**
 * Change a user's password.
 * Admins can reset any user's password without providing the old one.
 * Regular users must provide the correct old password.
 *
 * @param {string} userId       - Target user's ID
 * @param {string} newPassword  - New plain-text password
 * @param {string} [oldPassword] - Required if isAdminReset is false
 * @param {boolean} isAdminReset - If true, skips old password check
 */
export const changePassword = async (userId, newPassword, oldPassword = null, isAdminReset = false) => {
    const db = await initDB();
    const user = await db.get(STORE, userId);
    if (!user) throw new Error('المستخدم غير موجود');

    if (!isAdminReset) {
        if (!oldPassword) throw new Error('يجب إدخال كلمة المرور الحالية');
        const valid = await verifyPassword(oldPassword, user.passwordHash);
        if (!valid) throw new Error('كلمة المرور الحالية غير صحيحة');
    }

    const passwordHash = await hashPassword(newPassword);
    await db.put(STORE, {
        ...user,
        passwordHash,
        mustChangePassword: false,
        updatedAt: Date.now(),
    });

    return { success: true };
};

// ─────────────────────────────────────────────
// Authentication
// ─────────────────────────────────────────────

/**
 * Verify login credentials and return a safe user object on success.
 * Updates lastLogin timestamp on success.
 *
 * @param {string} username
 * @param {string} password
 * @returns {Promise<object>} - Safe user object (no passwordHash)
 * @throws {Error}            - On invalid credentials or inactive account
 */
export const verifyLogin = async (username, password) => {
    const db = await initDB();
    const user = await db.getFromIndex(STORE, 'username', username.trim().toLowerCase());

    if (!user) {
        throw new Error('اسم المستخدم أو كلمة المرور غير صحيحة');
    }

    if (!user.isActive) {
        throw new Error('هذا الحساب معطَّل. تواصل مع المدير');
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
        throw new Error('اسم المستخدم أو كلمة المرور غير صحيحة');
    }

    // Update lastLogin
    await db.put(STORE, { ...user, lastLogin: Date.now() });

    const { passwordHash: _, ...safeUser } = user;
    return safeUser;
};

/**
 * Check if the users store has been bootstrapped (i.e. at least one user exists).
 * Used on app startup to decide whether to show the user-select screen.
 *
 * @returns {Promise<boolean>}
 */
export const hasUsers = async () => {
    const db = await initDB();
    const count = await db.count(STORE);
    return count > 0;
};
