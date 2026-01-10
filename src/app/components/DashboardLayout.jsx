'use client';

import { useAuth } from '../hooks/useAuth';
import TopStatusBar from './dashboard/TopStatusBar';
import SideMenu from './dashboard/SideMenu';
import SystemFooter from './dashboard/SystemFooter';

import { useTranslations, useLocale } from 'next-intl';

/**
 * DashboardLayout - Consistent layout wrapper for all authenticated pages
 * Provides: TopStatusBar, SideMenu, and SystemFooter
 */
export default function DashboardLayout({ children }) {
    const { verified, loading, config, isOnline } = useAuth();
    const t = useTranslations('Common');
    const locale = useLocale();

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-black text-white">
                {t('loading')}
            </div>
        );
    }

    if (!verified) return null;

    const licenseStatus = config?.status || 'PENDING_APPROVAL';
    const businessName = config?.businessData?.businessName || t('dashboard');

    return (
        <div className="min-h-screen bg-background text-foreground transition-colors duration-300" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
            {/* Top Status Bar */}
            <TopStatusBar
                licenseStatus={licenseStatus}
                isOnline={isOnline}
                businessName={businessName}
            />

            <div className="flex">
                {/* Side Menu */}
                <SideMenu licenseStatus={licenseStatus} />

                {/* Main Content Area */}
                <main className="flex-1 p-6">
                    {children}
                </main>
            </div>

            {/* System Footer */}
            <SystemFooter isOnline={isOnline} />
        </div>
    );
}
