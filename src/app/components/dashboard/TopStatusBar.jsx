'use client';

import { useState, useRef, useEffect } from 'react';
import Icons from '@/components/Icons';
import { Link } from '@/i18n/navigation';
import { ThemeToggle } from '@/components/ThemeToggle';
import LanguageToggle from '@/components/LanguageToggle';
import { useTranslations, useLocale } from 'next-intl';

export default function TopStatusBar({ licenseStatus, isOnline, businessName }) {
    const t = useTranslations('Common');
    const locale = useLocale();
    const isSyncing = false; // TODO: Implement sync logic later
    const [isSalesMenuOpen, setIsSalesMenuOpen] = useState(false);
    const salesMenuRef = useRef(null);

    // Close menu when clicking outside
    useEffect(() => {
        function handleClickOutside(event) {
            if (salesMenuRef.current && !salesMenuRef.current.contains(event.target)) {
                setIsSalesMenuOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [salesMenuRef]);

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

    const SalesMenu = () => (
        <div className="relative" ref={salesMenuRef}>
            <button
                onClick={() => setIsSalesMenuOpen(!isSalesMenuOpen)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 border border-transparent ${isSalesMenuOpen ? 'bg-primary/10 text-primary border-primary/20' : 'hover:bg-black/5 dark:hover:bg-white/5 text-muted-foreground hover:text-foreground'}`}
            >
                <Icons.ShoppingCart className="w-5 h-5" />
                <span className="text-sm font-bold hidden sm:inline-block">{t('sales')}</span>
                <Icons.ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isSalesMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isSalesMenuOpen && (
                <div className={`absolute top-full mt-2 w-56 bg-white dark:bg-gray-900 rounded-xl shadow-xl border border-gray-100 dark:border-white/10 overflow-hidden animate-in fade-in zoom-in-95 duration-200 z-50 ${locale === 'ar' ? 'left-0' : 'right-0'}`}>
                    <div className="p-1">
                        <Link href="/dashboard/sales/new" onClick={() => setIsSalesMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-foreground hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors group">
                            <div className="w-8 h-8 rounded-lg bg-green-500/10 text-green-600 flex items-center justify-center group-hover:bg-green-500 group-hover:text-white transition-colors">
                                <Icons.Plus className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="font-bold">{t('sales_quick.new_invoice')}</div>
                                <div className="text-[10px] text-muted-foreground">Create new sale</div>
                            </div>
                        </Link>
                        <Link href="/dashboard/sales" onClick={() => setIsSalesMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-foreground hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors group">
                            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center group-hover:bg-blue-500 group-hover:text-white transition-colors">
                                <Icons.List className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="font-bold">{t('sales_quick.history')}</div>
                                <div className="text-[10px] text-muted-foreground">View all invoices</div>
                            </div>
                        </Link>
                        <Link href="/dashboard/sales/collection" onClick={() => setIsSalesMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-foreground hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors group">
                            <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-600 flex items-center justify-center group-hover:bg-purple-500 group-hover:text-white transition-colors">
                                <Icons.Banknote className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="font-bold">{t('sales_quick.collection')}</div>
                                <div className="text-[10px] text-muted-foreground">Collect payment</div>
                            </div>
                        </Link>
                        <div className="h-px bg-border/50 dark:bg-white/10 my-1"></div>
                        <Link href="/dashboard/sales/return" onClick={() => setIsSalesMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-500/10 rounded-lg transition-colors group">
                            <div className="w-8 h-8 rounded-lg bg-red-500/10 text-red-600 flex items-center justify-center group-hover:bg-red-500 group-hover:text-white transition-colors">
                                <Icons.RotateCcw className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="font-bold">{t('sales_quick.return')}</div>
                                <div className="text-[10px] text-red-500/70">Return items</div>
                            </div>
                        </Link>
                    </div>
                </div>
            )}
        </div>
    );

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
                    <div className={`hidden md:flex items-center gap-2 ${locale === 'ar' ? 'pr-6 border-r' : 'pl-6 border-l'} border-border/50 dark:border-white/10`}>
                        <span className="text-2xl">🏪</span>
                        <span className="text-sm font-bold text-foreground">{businessName}</span>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {/* Sales Menu */}
                    {licenseStatus === 'ACTIVE' && <SalesMenu />}

                    <div className={`h-6 w-px bg-border/50 dark:bg-white/10 mx-1`}></div>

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
