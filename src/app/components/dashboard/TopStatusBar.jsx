'use client';

import Icons from '@/components/Icons';
import { Link } from '@/i18n/navigation';
import { ThemeToggle } from '@/components/ThemeToggle';
import LanguageToggle from '@/components/LanguageToggle';
import { useTranslations, useLocale } from 'next-intl';

export default function TopStatusBar({ licenseStatus, isOnline, businessName }) {
    const t = useTranslations('Common');
    const locale = useLocale();
    const isSyncing = false; // TODO: Implement sync logic later

    const getLicenseDisplay = () => {
        switch (licenseStatus) {
            case 'ACTIVE':
                return { icon: '📈', text: t('active_license'), color: 'text-green-500 dark:text-green-400' };
            case 'PENDING_APPROVAL':
                return { icon: '📥', text: t('pending_approval'), color: 'text-yellow-600 dark:text-yellow-400' };
            case 'EXPIRED':
            case 'REJECTED':
                return { icon: '🔴', text: t('expired_license'), color: 'text-red-600 dark:text-red-400' };
            default:
                return { icon: '🛠️', text: t('unknown_status'), color: 'text-muted-foreground' };
        }
    };

    const license = getLicenseDisplay();

    return (
        <div className="bg-background/60 dark:bg-black/40 backdrop-blur-xl border-b border-border/50 dark:border-white/10 px-6 py-3 sticky top-0 z-50 transition-colors duration-300">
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
                    <div className={`flex items-center gap-2 ${locale === 'ar' ? 'border-r' : 'border-l'} border-border/50 dark:border-white/10 ${locale === 'ar' ? 'pr-6' : 'pl-6'}`}>
                        {isSyncing ? (
                            <>
                                <Icons.RefreshCw className="text-blue-500 animate-spin" />
                                <span className="text-sm text-blue-500 font-medium">{t('syncing')}</span>
                            </>
                        ) : isOnline ? (
                            <>
                                <Icons.Wifi className="text-green-500" />
                                <span className="text-sm text-green-500 font-medium">{t('online')}</span>
                            </>
                        ) : (
                            <>
                                <Icons.WifiOff className="text-muted-foreground" />
                                <span className="text-sm text-muted-foreground">{t('offline')}</span>
                            </>
                        )}
                    </div>

                    {/* Business Name */}
                    <div className={`flex items-center gap-2 ${locale === 'ar' ? 'pr-6 border-r' : 'pl-6 border-l'} border-border/50 dark:border-white/10`}>
                        <span className="text-2xl">🏪</span>
                        <span className="text-sm font-bold text-foreground">{businessName}</span>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {/* Language Toggle */}
                    <LanguageToggle />

                    {/* Theme Toggle */}
                    <ThemeToggle />

                    {/* Settings Button */}
                    <Link
                        href="/settings"
                        className={`p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors ${licenseStatus !== 'ACTIVE' ? 'pointer-events-none opacity-50' : ''}`}
                    >
                        <Icons.Settings className={licenseStatus === 'ACTIVE' ? 'text-muted-foreground hover:text-foreground' : 'text-muted-foreground/50'} />
                    </Link>
                </div>
            </div>
        </div>
    );
}
