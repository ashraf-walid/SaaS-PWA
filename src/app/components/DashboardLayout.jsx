'use client';

import { useAuth } from '../contexts/AuthContext';
import { useUser } from '../contexts/UserContext';
import TopStatusBar from './dashboard/TopStatusBar';
import SideMenu from './dashboard/SideMenu';
import SystemFooter from './dashboard/SystemFooter';
import { AlertTriangle } from '@/components/Icons';
import { useEffect, useState } from 'react';
import SubscriptionModal from './SubscriptionModal';
import UserLoginScreen from './UserLoginScreen';

import { useRouter, usePathname } from '@/i18n/navigation';
import { useTranslations, useLocale } from 'next-intl';

/**
 * DashboardLayout - Consistent layout wrapper for all authenticated pages
 * Provides: TopStatusBar, SideMenu, and SystemFooter
 */
export default function DashboardLayout({ children }) {
    const { verified, loading, config, isOnline, isSyncing } = useAuth();
    const { currentUser, isUserLoading, isBootstrapped } = useUser();
    const t = useTranslations('Common');
    const locale = useLocale();
    const pathname = usePathname();
    const router = useRouter();

    // Trigger background precache to ensure full offline capability
    useEffect(() => {
        if (!loading && verified && typeof window !== 'undefined') {
            const hasPrecached = sessionStorage.getItem('precached_session');
            if (!hasPrecached) {
                setTimeout(() => {
                    import('@/app/utils/precache').then(({ triggerPrecaching }) => {
                        triggerPrecaching(router, locale);
                        sessionStorage.setItem('precached_session', 'true');
                    });
                }, 3000);
            }
        }
    }, [loading, verified, router, locale]);

    const licenseStatus = config?.status || 'PENDING_APPROVAL';
    const isOperationLocked = licenseStatus !== 'ACTIVE';
    const isNavigationLocked = licenseStatus === 'PENDING_APPROVAL' || licenseStatus === 'REJECTED';
    const businessName = config?.businessData?.businessName || t('dashboard');
    const licenseToken = config?.licenseToken || null;

    // Route Protection: Prevent direct URL access to creation/edit pages if license is not ACTIVE
    useEffect(() => {
        if (!loading && verified && isOperationLocked) {
            const restrictedKeywords = ['/new', '/add', '/return', '/collection', '/import', '/payment', '/transfer', '/edit'];
            const isRestrictedPath = restrictedKeywords.some(keyword => pathname.includes(keyword));

            if (isRestrictedPath) {
                console.warn(`Access Denied: Path ${pathname} is restricted for status ${licenseStatus}. Redirecting...`);
                router.replace('/dashboard');
            }
        }
    }, [pathname, isOperationLocked, verified, loading, router, licenseStatus]);

    const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-black text-white">
                {t('loading')}
            </div>
        );
    }

    if (!verified) return null;

    // Show local user login screen when:
    // - SaaS license is verified ✅
    // - Users table is bootstrapped ✅
    // - But no user session is active
    const needsUserLogin = isBootstrapped && !isUserLoading && !currentUser;

    return (
        <div className="min-h-screen bg-background text-foreground transition-colors duration-300" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
            {/* User login screen — shown as full overlay when no active session */}
            {needsUserLogin && <UserLoginScreen />}

            {/* Top Status Bar */}
            <TopStatusBar
                licenseStatus={licenseStatus}
                isOnline={isOnline}
                isSyncing={isSyncing}
                businessName={businessName}
                licenseToken={licenseToken}
            />

            <div className="flex">
                {/* Side Menu */}
                <SideMenu
                    licenseStatus={licenseStatus}
                    isOperationLocked={isOperationLocked}
                    isNavigationLocked={isNavigationLocked}
                    licenseToken={licenseToken}
                />

                {/* Main Content Area */}
                <main className="flex-1 p-6 relative">
                    {(licenseStatus === 'PENDING_APPROVAL' || licenseStatus === 'REJECTED') && (
                        <div className="mb-6 p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl flex items-center justify-between gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-yellow-500 rounded-lg">
                                    <AlertTriangle className="text-white w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-yellow-500 text-sm">{t('subscription_pending_approval')}</h3>
                                    <p className="text-xs text-yellow-500/70">{t('some_features_locked')}</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsRenewModalOpen(true)}
                                className="px-5 py-3 bg-amber-500 hover:bg-amber-600 text-white text-xs font-black rounded-xl transition-all shadow-lg shadow-amber-500/20 active:scale-95"
                            >
                                {t('contact_support')}
                            </button>
                        </div>
                    )}
                    {licenseStatus === 'EXPIRED' && (
                        <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center justify-between gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-red-500 rounded-lg">
                                    <AlertTriangle className="text-white w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-red-500 text-sm">{t('subscription_expired')}</h3>
                                    <p className="text-xs text-red-500/70">{t('data_is_saved')}</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsRenewModalOpen(true)}
                                className="px-5 py-3 bg-rose-500 hover:bg-rose-600 text-white text-xs font-black rounded-xl transition-all shadow-lg shadow-rose-500/20 active:scale-95"
                            >
                                {t('renew_now')}
                            </button>
                        </div>
                    )}
                    {children}
                </main>
            </div>

            {/* System Footer */}
            <SystemFooter isOnline={isOnline} />

            <SubscriptionModal
                isOpen={isRenewModalOpen}
                onClose={() => setIsRenewModalOpen(false)}
                config={config}
            />
        </div>
    );
}
