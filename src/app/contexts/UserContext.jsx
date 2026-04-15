'use client';

/**
 * UserContext.jsx
 * ===============
 * Manages the currently logged-in *app user* (manager / employee).
 *
 * This is SEPARATE from AuthContext which handles the SaaS license.
 *
 * Hierarchy:
 *   AuthContext  → validates the SaaS subscription (license token, server sync)
 *   UserContext  → manages who is using the app RIGHT NOW (local user session)
 *
 * Session lifecycle:
 *   1. On mount  — checks localStorage 'user_session' for an existing session
 *   2. On login  — verifyLogin() from users.js, then stores session in localStorage
 *   3. On logout — clears localStorage 'user_session', resets state
 *   4. On boot   — if no IDB users exist yet, bootstrapAdminFromConfig() runs once
 *
 * The context provides:
 *   - currentUser   : { userId, username, name, role } | null
 *   - isUserLoading : true while restoring session on mount
 *   - isBootstrapped: true once ≥1 user exists in IDB (shows login screen)
 *   - login(username, password) : Promise — throws on failure
 *   - logout()                  : void
 *   - can(resource, action)     : boolean — shortcut using current user's role
 */

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { can as checkPermission } from '@/app/utils/permissions';
import { logAudit, AUDIT_ACTION, AUDIT_RESOURCE } from '@/app/core/services/auditLog.service';

const UserContext = createContext(null);

// Session TTL: 8 hours in milliseconds
const SESSION_TTL = 8 * 60 * 60 * 1000;
const SESSION_KEY = 'user_session';

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

const readSession = () => {
    try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (!raw) return null;
        const session = JSON.parse(raw);
        // Expire stale sessions
        if (session.expiresAt && Date.now() > session.expiresAt) {
            localStorage.removeItem(SESSION_KEY);
            return null;
        }
        return session;
    } catch {
        return null;
    }
};

const writeSession = (userData) => {
    const session = {
        ...userData,
        loginAt:   Date.now(),
        expiresAt: Date.now() + SESSION_TTL,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
};

const clearSession = () => {
    localStorage.removeItem(SESSION_KEY);
};

// ─────────────────────────────────────────────
// Provider
// ─────────────────────────────────────────────

export function UserProvider({ children }) {
    const [currentUser, setCurrentUser]     = useState(null);
    const [isUserLoading, setIsUserLoading] = useState(true);
    const [isBootstrapped, setIsBootstrapped] = useState(false); // ≥1 user in IDB

    const checkBootstrap = useCallback(async () => {
        try {
            const { hasUsers, bootstrapAdminFromConfig } = await import('@/app/utils/users');
            const usersExist = await hasUsers();

            if (!usersExist) {
                const { getConfig } = await import('@/app/utils/db');
                const config = await getConfig();

                if (config?.status === 'ACTIVE' || config?.status === 'EXPIRED') {
                    await bootstrapAdminFromConfig(config, 'admin123');
                    setIsBootstrapped(true);
                    return true;
                }
            } else {
                setIsBootstrapped(true);
                return true;
            }
        } catch (err) {
            console.error('[UserContext] checkBootstrap error:', err);
        }
        return false;
    }, []);

    // ── Mount: restore session & bootstrap ──────────────────────
    useEffect(() => {
        const init = async () => {
            try {
                // 1. Run bootstrap check
                await checkBootstrap();

                // 2. Restore existing session from localStorage
                const session = readSession();
                if (session) {
                    setCurrentUser(session);
                }
            } catch (err) {
                console.error('[UserContext] init error:', err);
            } finally {
                setIsUserLoading(false);
            }
        };

        init();
    }, [checkBootstrap]);

    // ── Login ────────────────────────────────────────────────────
    const login = useCallback(async (username, password) => {
        const { verifyLogin } = await import('@/app/utils/users');
        const user = await verifyLogin(username, password); // throws on failure

        const session = {
            userId:   user.id,
            username: user.username,
            name:     user.name,
            role:     user.role,
        };

        const savedSession = writeSession(session);
        setCurrentUser(savedSession);

        // Audit: login event (pass user explicitly — session not yet in localStorage at call time)
        await logAudit(AUDIT_ACTION.LOGIN, AUDIT_RESOURCE.AUTH, { username: user.username }, session);

        return savedSession;
    }, []);

    // ── Logout ───────────────────────────────────────────────────
    const logout = useCallback(async () => {
        if (currentUser) {
            await logAudit(AUDIT_ACTION.LOGOUT, AUDIT_RESOURCE.AUTH, { username: currentUser.username });
        }
        clearSession();
        setCurrentUser(null);
    }, [currentUser]);

    // ── Refresh session ──────────────────────────────────────────
    const refreshCurrentUser = useCallback(async () => {
        if (!currentUser?.userId) return;
        const { getUserById } = await import('@/app/utils/users');
        const user = await getUserById(currentUser.userId);
        if (user) {
            const session = {
                ...currentUser,
                name:     user.name,
                role:     user.role,
            };
            const savedSession = writeSession(session);
            setCurrentUser(savedSession);
        }
    }, [currentUser]);

    // ── Permission shortcut ──────────────────────────────────────
    /**
     * can('sales', 'delete') → checks current user's role against PERMISSIONS matrix
     */
    const can = useCallback((resource, action) => {
        if (!currentUser?.role) return false;
        return checkPermission(currentUser.role, resource, action);
    }, [currentUser]);

    // ── Context value ────────────────────────────────────────────
    const value = {
        currentUser,
        isUserLoading,
        isBootstrapped,
        login,
        logout,
        refreshCurrentUser,
        checkBootstrap,
        can,
    };

    return (
        <UserContext.Provider value={value}>
            {children}
        </UserContext.Provider>
    );
}

// ─────────────────────────────────────────────
// Hook
// ─────────────────────────────────────────────

/**
 * useUser — access the current user context.
 * Must be used inside <UserProvider>.
 *
 * @example
 *   const { currentUser, can, logout } = useUser();
 *   can('sales', 'delete') // → false for cashier
 */
export function useUser() {
    const context = useContext(UserContext);
    if (!context) {
        throw new Error('useUser must be used within <UserProvider>');
    }
    return context;
}
