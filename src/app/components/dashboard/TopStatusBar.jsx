'use client';

import Icons from '@/components/Icons';
import Link from 'next/link';

export default function TopStatusBar({ licenseStatus, isOnline, businessName }) {
    const isSyncing = false; // TODO: Implement sync logic later

    const getLicenseDisplay = () => {
        switch (licenseStatus) {
            case 'ACTIVE':
                return { icon: '📈', text: 'نشط', color: 'text-green-400' };
            case 'PENDING_APPROVAL':
                return { icon: '📥', text: 'قيد المراجعة', color: 'text-yellow-400' };
            case 'EXPIRED':
            case 'REJECTED':
                return { icon: '🔴', text: 'منتهي', color: 'text-red-400' };
            default:
                return { icon: '🛠️', text: 'غير معروف', color: 'text-gray-400' };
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
                    className={`p-2 hover:bg-white/5 rounded-lg transition-colors ${licenseStatus !== 'ACTIVE' ? 'pointer-events-none opacity-50' : ''}`}
                >
                    <Icons.Settings className={licenseStatus === 'ACTIVE' ? 'text-gray-300' : 'text-gray-600'} />
                </Link>
            </div>
        </div>
    );
}
