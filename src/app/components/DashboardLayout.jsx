'use client';

import { useAuth } from '../hooks/useAuth';
import TopStatusBar from './dashboard/TopStatusBar';
import SideMenu from './dashboard/SideMenu';
import SystemFooter from './dashboard/SystemFooter';

/**
 * DashboardLayout - Consistent layout wrapper for all authenticated pages
 * Provides: TopStatusBar, SideMenu, and SystemFooter
 */
export default function DashboardLayout({ children }) {
    const { verified, loading, config, isOnline } = useAuth();

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-black text-white">
                جاري التحقق من الأمان...
            </div>
        );
    }

    if (!verified) return null;

    const licenseStatus = config?.status || 'PENDING_APPROVAL';
    const businessName = config?.businessData?.businessName || 'النشاط التجاري';

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-900 text-white" dir="rtl">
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
