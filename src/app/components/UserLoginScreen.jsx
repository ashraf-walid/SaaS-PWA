'use client';

/**
 * UserLoginScreen.jsx
 * ===================
 * Local user login screen — shown when the SaaS license is valid
 * but no app-user session is active (currentUser === null).
 *
 * This is NOT the SaaS onboarding page (page.js).
 * It appears as an overlay on top of the dashboard layout.
 *
 * Features:
 *  - Shows list of active users as clickable avatars (quick select)
 *  - Password input with show/hide toggle
 *  - 3 failed attempts → 60-second lockout
 *  - First-login flag: prompts admin to change default password
 *  - Fully RTL-ready, uses existing CSS design tokens
 */

import { useState, useEffect, useRef } from 'react';
import { useUser } from '@/app/contexts/UserContext';
import { useLocale, useTranslations } from 'next-intl';
import { getAllUsers } from '@/app/utils/users';

const MAX_ATTEMPTS  = 3;
const LOCKOUT_SECS  = 60;

// Simple avatar initials helper - uses a single letter for better Arabic support
const getInitials = (name = '') => {
    const trimmed = name.trim();
    if (!trimmed) return '';
    return trimmed.charAt(0).toUpperCase();
};

// Hue per role for avatar background
const ROLE_HUE = {
    admin:      '262',  // purple
    accountant: '210',  // blue
    cashier:    '142',  // green
    warehouse:  '25',   // orange
};

export default function UserLoginScreen() {
    const { login } = useUser();
    const locale    = useLocale();
    const t         = useTranslations('UserLogin');
    const isRTL     = locale === 'ar';

    // Users list
    const [users,        setUsers]        = useState([]);
    const [loadingUsers, setLoadingUsers] = useState(true);

    // Current selection & form
    const [selected,  setSelected]  = useState(null);   // user object
    const [password,  setPassword]  = useState('');
    const [showPass,  setShowPass]  = useState(false);
    const [error,     setError]     = useState('');
    const [loading,   setLoading]   = useState(false);

    // Lockout
    const [attempts,     setAttempts]     = useState(0);
    const [lockedUntil,  setLockedUntil]  = useState(null);
    const [countdown,    setCountdown]    = useState(0);

    const passwordRef = useRef(null);

    // Load active users on mount
    useEffect(() => {
        getAllUsers()
            .then(all => setUsers(all.filter(u => u.isActive)))
            .catch(() => setUsers([]))
            .finally(() => setLoadingUsers(false));
    }, []);

    // Focus password field when a user is selected
    useEffect(() => {
        if (selected) {
            setPassword('');
            setError('');
            setTimeout(() => passwordRef.current?.focus(), 100);
        }
    }, [selected]);

    // Countdown timer for lockout
    useEffect(() => {
        if (!lockedUntil) return;
        const tick = setInterval(() => {
            const remaining = Math.ceil((lockedUntil - Date.now()) / 1000);
            if (remaining <= 0) {
                setLockedUntil(null);
                setAttempts(0);
                setCountdown(0);
                clearInterval(tick);
            } else {
                setCountdown(remaining);
            }
        }, 1000);
        return () => clearInterval(tick);
    }, [lockedUntil]);

    // ── Handlers ─────────────────────────────────────────────────

    const handleSelectUser = (user) => {
        setSelected(user);
        setError('');
    };

    const handleBack = () => {
        setSelected(null);
        setPassword('');
        setError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (lockedUntil && Date.now() < lockedUntil) return;
        if (!password.trim()) {
            setError(t('enter_password'));
            return;
        }

        setLoading(true);
        setError('');

        try {
            await login(selected.username, password);
            // UserContext will update currentUser → parent unmounts this screen
        } catch (err) {
            const newAttempts = attempts + 1;
            setAttempts(newAttempts);

            if (newAttempts >= MAX_ATTEMPTS) {
                const until = Date.now() + LOCKOUT_SECS * 1000;
                setLockedUntil(until);
                setError(t('max_attempts_reached', { seconds: LOCKOUT_SECS }));
            } else {
                setError(err.message || t('invalid_password'));
            }

            // Shake animation
            passwordRef.current?.classList.add('animate-shake');
            setTimeout(() => passwordRef.current?.classList.remove('animate-shake'), 500);
        } finally {
            setLoading(false);
        }
    };

    const isLocked = lockedUntil && Date.now() < lockedUntil;

    // ── Render ────────────────────────────────────────────────────

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 dark:bg-black/95 backdrop-blur-sm"
            dir={isRTL ? 'rtl' : 'ltr'}
        >
            {/* Ambient glow */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-[-10%] right-[20%] w-96 h-96 bg-primary/10 rounded-full blur-[120px]" />
                <div className="absolute bottom-[-10%] left-[20%]  w-72 h-72 bg-blue-600/10 rounded-full blur-[100px]" />
            </div>

            <div className="relative w-full max-w-sm mx-4 animate-fade-in">

                {/* ── USER SELECTION STEP ─────────────────────────── */}
                {!selected && (
                    <div className="glass-panel rounded-2xl p-8 space-y-6 shadow-2xl">

                        {/* Header */}
                        <div className="text-center space-y-1">
                            <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                                <svg xmlns="http://www.w3.org/2000/svg" className="w-7 h-7 text-primary" fill="none"
                                    viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                    <path strokeLinecap="round" strokeLinejoin="round"
                                        d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                                    <circle cx="9" cy="7" r="4" />
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M23 21v-2a4 4 0 0 0-3-3.87" />
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M16 3.13a4 4 0 0 1 0 7.75" />
                                </svg>
                            </div>
                            <h1 className="text-xl font-bold text-primary">{t('select_user')}</h1>
                            <p className="text-sm text-muted-foreground">{t('click_name_to_continue')}</p>
                        </div>

                        {/* Users grid */}
                        {loadingUsers ? (
                            <div className="flex justify-center py-6">
                                <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                            </div>
                        ) : users.length === 0 ? (
                            <p className="text-center text-muted-foreground text-sm py-4">
                                {t('no_users_found')}
                            </p>
                        ) : (
                            <div className="grid grid-cols-2 gap-3">
                                {users.map(user => (
                                    <button
                                        key={user.id}
                                        id={`user-btn-${user.id}`}
                                        onClick={() => handleSelectUser(user)}
                                        className="flex flex-col items-center gap-2 p-4 rounded-xl border border-border/50 bg-secondary/30 hover:bg-secondary/60 hover:border-primary/30 hover:shadow-md hover:shadow-primary/5 transition-all duration-200 active:scale-95 group"
                                    >
                                        {/* Avatar */}
                                        <div
                                            className="relative w-14 h-14 rounded-full flex items-center justify-center text-white font-bold text-xl shadow-lg ring-2 ring-white/20 transition-all duration-300 group-hover:scale-110 group-hover:shadow-xl group-hover:ring-white/50 overflow-hidden"
                                            style={{
                                                background: `linear-gradient(135deg, hsl(${ROLE_HUE[user.role] || '262'}, 80%, 65%), hsl(${ROLE_HUE[user.role] || '262'}, 70%, 45%))`
                                            }}
                                        >
                                            <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                                            <span className="drop-shadow-md z-10">{getInitials(user.name)}</span>
                                        </div>
                                        <div className="text-center">
                                            <p className="text-sm font-semibold text-foreground truncate max-w-25">{user.name}</p>
                                            <p className="text-[10px] text-muted-foreground">{t(`roles.${user.role}`)}</p>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* ── PASSWORD STEP ────────────────────────────────── */}
                {selected && (
                    <div className="glass-panel rounded-2xl p-8 space-y-6 shadow-2xl animate-scale-in">

                        {/* Back + user info */}
                        <div className="flex items-center gap-4">
                            <button
                                onClick={handleBack}
                                className="p-2 rounded-lg hover:bg-secondary/60 text-muted-foreground hover:text-foreground transition-colors"
                                aria-label={t('back')}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className={`w-5 h-5 ${isRTL ? 'rotate-180' : ''}`}
                                    fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                                </svg>
                            </button>

                            <div className="flex items-center gap-3 flex-1">
                                <div
                                    className="relative w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-lg ring-2 ring-foreground/10 dark:ring-white/30 shrink-0 overflow-hidden"
                                    style={{
                                        background: `linear-gradient(135deg, hsl(${ROLE_HUE[selected.role] || '262'}, 80%, 65%), hsl(${ROLE_HUE[selected.role] || '262'}, 70%, 45%))`
                                    }}
                                >
                                    <div className="absolute inset-0 bg-white/10"></div>
                                    <span className="drop-shadow-md z-10">{getInitials(selected.name)}</span>
                                </div>
                                <div>
                                    <p className="font-semibold text-foreground leading-tight">{selected.name}</p>
                                    <p className="text-xs text-muted-foreground">{t(`roles.${selected.role}`)}</p>
                                </div>
                            </div>
                        </div>

                        {/* Lockout banner */}
                        {isLocked && (
                            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-center gap-3 text-red-600 dark:text-red-400 animate-pulse">
                                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 shrink-0" fill="none"
                                    viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round"
                                        d="M12 15v2m0 0v2m0-2h2m-2 0H10m11-3V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z" />
                                </svg>
                                <p className="text-xs font-bold leading-relaxed">
                                    {t('max_attempts_reached', { seconds: countdown })}
                                </p>
                            </div>
                        )}

                        {/* First-time login hint for Admin */}
                        {selected.role === 'admin' && selected.lastLogin === null && !isLocked && (
                            <div className="bg-primary/10 border border-primary/20 rounded-xl p-4 space-y-2 animate-fade-in">
                                <div className="flex items-center gap-2 text-primary">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    <p className="text-sm font-bold">{t('first_login_title')}</p>
                                </div>
                                <p className="text-xs text-muted-foreground leading-relaxed">
                                    {t('first_login_hint')}
                                    <br />
                                    <span className="font-mono font-black text-primary select-all">admin123</span>
                                    <br />
                                    <span className="text-[10px] mt-1 block italic text-muted-foreground/80">
                                        {t('can_change_later')}
                                    </span>
                                </p>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div>
                                <label className="label-text">{t('password')}</label>
                                <div className="relative">
                                    <input
                                        ref={passwordRef}
                                        id="user-password-input"
                                        type={showPass ? 'text' : 'password'}
                                        value={password}
                                        onChange={e => setPassword(e.target.value)}
                                        placeholder={t('password_placeholder')}
                                        disabled={!!isLocked || loading}
                                        className="input-field pr-12 font-mono tracking-widest disabled:opacity-50 disabled:cursor-not-allowed"
                                        autoComplete="current-password"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPass(v => !v)}
                                        className="absolute top-1/2 -translate-y-1/2 left-3 text-muted-foreground hover:text-foreground transition-colors"
                                        tabIndex={-1}
                                    >
                                        {showPass ? (
                                            <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none"
                                                viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                                <path strokeLinecap="round" strokeLinejoin="round"
                                                    d="M13.875 18.825A10.05 10.05 0 0 1 12 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 0 1 1.563-3.029m5.858.908a3 3 0 1 1 4.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88 6.59 6.59m7.532 7.532 3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0 1 12 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 0 1-4.132 5.411m0 0L21 21" />
                                            </svg>
                                        ) : (
                                            <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none"
                                                viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                                <path strokeLinecap="round" strokeLinejoin="round"
                                                    d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                                                <path strokeLinecap="round" strokeLinejoin="round"
                                                    d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                                            </svg>
                                        )}
                                    </button>
                                </div>

                                {/* Error */}
                                {error && (
                                    <p className="mt-2 text-xs text-destructive font-medium animate-fade-in">
                                        {error}
                                    </p>
                                )}
                            </div>

                            <button
                                id="user-login-submit"
                                type="submit"
                                disabled={!!isLocked || loading || !password.trim()}
                                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold py-3 rounded-xl transition-all shadow-lg shadow-primary/25 disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 flex items-center justify-center gap-2"
                            >
                                {loading ? (
                                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                ) : (
                                    <>
                                        <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none"
                                            viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                            <path strokeLinecap="round" strokeLinejoin="round"
                                                d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9" />
                                        </svg>
                                        {t('login')}
                                    </>
                                )}
                            </button>
                        </form>

                        {/* Attempts indicator */}
                        {attempts > 0 && !isLocked && (
                            <p className="text-center text-xs text-muted-foreground">
                                {t('failed_attempts', { attempts, max: MAX_ATTEMPTS })}
                            </p>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
