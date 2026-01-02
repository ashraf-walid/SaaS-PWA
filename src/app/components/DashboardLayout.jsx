'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Icons from '@/components/Icons';
import { SideMenu } from '@/app/dashboard/page';

/**
 * DashboardLayout - Consistent layout wrapper for all authenticated pages
 * Provides: TopStatusBar, SideMenu, and SystemFooter
 */
export default function DashboardLayout({ children }) {
    const router = useRouter();
    const [verified, setVerified] = useState(false);
    const [loading, setLoading] = useState(true);
    const [config, setConfig] = useState(null);
    const [isOnline, setIsOnline] = useState(true);

    useEffect(() => {
        const verify = async () => {
            try {
                // 1. Quick session check from localStorage
                const sessionCheck = localStorage.getItem('app_session');
                if (!sessionCheck) {
                    console.warn('No session found');
                    router.replace('/');
                    return;
                }

                // 2. Load primary data from IndexedDB
                const { getConfig } = await import('../utils/db');
                const dbData = await getConfig();

                if (!dbData || !dbData.deviceId) {
                    console.error('No valid data in IndexedDB');
                    localStorage.removeItem('app_session');
                    router.replace('/');
                    return;
                }

                // 3. Perform security verification
                const { verifySystemIntegrity } = await import('../utils/security');
                const isValid = await verifySystemIntegrity(dbData);

                if (!isValid) {
                    console.error('Security verification failed! Redirecting...');
                    localStorage.removeItem('app_session');
                    router.replace('/');
                    return;
                }

                // 4. Set verified data
                setConfig(dbData);
                setVerified(true);
            } catch (e) {
                console.error('Layout verification error', e);
                localStorage.removeItem('app_session');
                router.replace('/');
            } finally {
                setLoading(false);
            }
        };

        verify();

        // Monitor online status
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        setIsOnline(navigator.onLine);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, [router]);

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
        <div className="min-h-screen bg-linear-to-br from-gray-900 via-black to-gray-900 text-white" dir="rtl">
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

// Top Status Bar Component
function TopStatusBar({ licenseStatus, isOnline, businessName }) {
    const isSyncing = false;
    const getLicenseDisplay = () => {
        switch (licenseStatus) {
            case 'ACTIVE':
                return { icon: '🟢', text: 'نشط', color: 'text-green-400' };
            case 'PENDING_APPROVAL':
                return { icon: '🟡', text: 'قيد المراجعة', color: 'text-yellow-400' };
            case 'EXPIRED':
            case 'REJECTED':
                return { icon: '🔴', text: 'منتهي', color: 'text-red-400' };
            default:
                return { icon: '🟡', text: 'غير معروف', color: 'text-gray-400' };
        }
    };

    const license = getLicenseDisplay();

    return (
        <div className="bg-black/40 backdrop-blur-xl border-b border-white/10 px-6 py-3">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-6">
                    {/* License Status */}
                    <div className="flex items-center gap-2">
                        <span className="text-xl">{license.icon}</span>
                        <span className={`text-sm font-medium ${license.color}`}>
                            {license.text}
                        </span>
                    </div>

                    {/* Connection Status */}
                    <div className="flex items-center gap-2 border-r border-white/10 pr-6">
                        {isSyncing ? (
                            <>
                                <Icons.RefreshCw className="text-blue-400 animate-spin" />
                                <span className="text-sm text-blue-400">جاري المزامنة...</span>
                            </>
                        ) : isOnline ? (
                            <>
                                <Icons.Wifi className="text-green-400" />
                                <span className="text-sm text-green-400">متصل</span>
                            </>
                        ) : (
                            <>
                                <Icons.WifiOff className="text-gray-400" />
                                <span className="text-sm text-gray-400">غير متصل</span>
                            </>
                        )}
                    </div>

                    {/* Business Name */}
                    <div className="flex items-center gap-2">
                        <span className="text-2xl">🏪</span>
                        <span className="text-sm font-bold text-white">{businessName}</span>
                    </div>
                </div>

                {/* Settings Button */}
                <Link
                    href="/settings"
                    className={`p-2 hover:bg-white/5 rounded-lg transition-colors ${licenseStatus !== 'ACTIVE' ? 'pointer-events-none' : ''}`}
                >
                    <Icons.Settings className={licenseStatus === 'ACTIVE' ? 'text-gray-300' : 'text-gray-600'} />
                </Link>
            </div>
        </div>
    );
}

// System Footer Component
function SystemFooter({ isOnline }) {
    return (
        <footer className="bg-black/40 backdrop-blur-xl border-t border-white/10 px-6 py-3 mt-auto">
            <div className="flex items-center justify-between text-xs text-gray-500">
                <div className="flex items-center gap-6">
                    <span>آخر مزامنة: لم يتم بعد</span>
                    <span className={isOnline ? 'text-green-500' : 'text-gray-500'}>
                        {isOnline ? '● متصل' : '● غير متصل'}
                    </span>
                </div>
                <span>إصدار 1.0.0</span>
            </div>
        </footer>
    );
}
