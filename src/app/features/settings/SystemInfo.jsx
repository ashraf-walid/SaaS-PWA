'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations, useLocale } from 'next-intl';
import { useRouter } from "@/i18n/navigation";
import { getConfig, saveConfig } from '@/app/utils/db';
import { createSecureConfig } from '@/app/utils/security';
import Icons from '@/components/Icons';

export default function SystemInfo() {
    const t = useTranslations('Settings.system');
    const st = useTranslations('Subscription');
    const locale = useLocale();
    const router = useRouter();
    const [config, setConfig] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isSyncingStatus, setIsSyncingStatus] = useState(false);

    // Reset States
    const [showResetModal, setShowResetModal] = useState(false);
    const [confirmChecked, setConfirmChecked] = useState(false);
    const [isResetting, setIsResetting] = useState(false);

    useEffect(() => {
        async function loadConfig() {
            try {
                const data = await getConfig();
                setConfig(data);
            } catch (error) {
                console.error("Failed to load config:", error);
            } finally {
                setLoading(false);
            }
        }
        loadConfig();
    }, []);

    const handleRefreshStatus = async () => {
        if (!config?.deviceId) return;
        setIsSyncingStatus(true);
        try {
            const res = await fetch('/api/check-status', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ deviceId: config.deviceId })
            });
            const data = await res.json();

            if (data.status === 'approved') {
                const baseConfig = {
                    ...config,
                    licenseToken: data.licenseToken,
                    status: 'ACTIVE'
                };
                const secureConfig = await createSecureConfig(baseConfig);
                await saveConfig(secureConfig);
                window.location.reload();
            } else {
                alert(st('no_renewal_found'));
            }
        } catch (e) {
            console.error("Manual refresh failed", e);
            alert(st('sync_error'));
        } finally {
            setIsSyncingStatus(false);
        }
    };

    if (loading) {
        return (
            <div className="flex justify-center p-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
        );
    }

    const infoItems = [
        {
            label: t('sequence'),
            value: config?.sequence || 0,
            icon: Icons.Hash,
            desc: t('sequence_desc')
        },
        {
            label: t('last_update'),
            value: config?.updatedAt ? new Date(config.updatedAt).toLocaleString() : 'N/A',
            icon: Icons.Clock
        },
        {
            label: t('status'),
            value: config?.status || 'N/A',
            icon: Icons.ShieldCheck,
            color: 'text-primary',
            action: (
                <button
                    onClick={handleRefreshStatus}
                    disabled={isSyncingStatus}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary rounded-lg transition-all text-[10px] font-black uppercase tracking-wider border border-primary/20"
                >
                    <Icons.RefreshCw className={`w-3.5 h-3.5 ${isSyncingStatus ? 'animate-spin' : ''}`} />
                    {st('check_btn')}
                </button>
            )
        },
        {
            label: t('device_id'),
            value: config?.deviceId || 'N/A',
            icon: Icons.Smartphone,
            className: 'font-mono text-xs'
        },
        {
            label: t('last_verified'),
            value: config?.lastVerifiedTime ? new Date(config.lastVerifiedTime).toLocaleString() : 'N/A',
            icon: Icons.Calendar
        },
        {
            label: t('db_version'),
            value: '22',
            icon: Icons.Database
        }
    ];

    const businessData = config?.businessData || {};
    const businessItems = [
        { label: t('owner_name'), value: businessData.ownerName, icon: Icons.User },
        { label: t('email'), value: businessData.email, icon: Icons.Email },
        { label: t('phone'), value: businessData.phone, icon: Icons.Phone },
        { label: t('plan'), value: businessData.plan, icon: Icons.CreditCard },
        { label: t('currency'), value: businessData.currency, icon: Icons.DollarSign },
    ];

    const handleReset = async () => {
        if (!confirmChecked) return;
        setIsResetting(true);

        try {
            // 1. Clear LocalStorage
            localStorage.clear();
            sessionStorage.clear();

            // 2. Delete IndexedDB (app-db)
            const databases = await window.indexedDB.databases();
            for (const db of databases) {
                window.indexedDB.deleteDatabase(db.name);
            }

            // 3. Clear Service Worker caches (optional but good for a full reset)
            if ('caches' in window) {
                const cacheNames = await caches.keys();
                await Promise.all(cacheNames.map(name => caches.delete(name)));
            }

            // 4. Redirect to home
            window.location.href = '/';
        } catch (error) {
            console.error("Reset failed:", error);
            setIsResetting(false);
            alert("حدث خطأ أثناء إعادة التعيين. يرجى محاولة مسح بيانات المتصفح يدوياً.");
        }
    };

    return (
        <div className="space-y-8 animate-fade-in">
            {/* Business Data Section */}
            <div className="space-y-6">
                <div className="flex flex-col gap-1">
                    <h3 className="text-xl font-bold flex items-center gap-2 text-primary">
                        <Icons.Building className="w-5 h-5" />
                        {t('business_title')}
                    </h3>
                    <p className="text-2xl font-black text-foreground">
                        {businessData.businessName || 'N/A'}
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {businessItems.map((item, index) => (
                        <div key={index} className="p-4 bg-secondary/20 dark:bg-white/5 border border-border/50 rounded-xl flex items-center gap-3">
                            <div className="p-2 bg-primary/10 rounded-lg text-primary">
                                <item.icon className="w-5 h-5" />
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground uppercase tracking-wider font-bold">{item.label}</p>
                                <p className="font-medium text-foreground">{item.value || 'N/A'}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <hr className="border-border/50" />

            {/* Technical System Info Section */}
            <div className="space-y-6">
                <div className="flex flex-col gap-1">
                    <h2 className="text-2xl font-bold flex items-center gap-2">
                        <Icons.Info className="w-6 h-6 text-primary" />
                        {t('title')}
                    </h2>
                    <p className="text-muted-foreground">{t('description')}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {infoItems.map((item, index) => (
                        <div 
                            key={index}
                            className="p-6 bg-white/5 border border-border/50 rounded-2xl flex items-start gap-4 transition-all hover:bg-white/10 shadow-sm"
                        >
                            <div className={`p-3 rounded-xl bg-primary/10 ${item.color || 'text-primary'}`}>
                                <item.icon className="w-6 h-6" />
                            </div>
                            <div className="flex-1 space-y-1">
                                <p className="text-sm text-muted-foreground font-medium">{item.label}</p>
                                <p className={`text-lg font-bold truncate ${item.className || ''}`}>
                                    {item.value}
                                </p>
                                {item.action && (
                                    <div className="pt-1">
                                        {item.action}
                                    </div>
                                )}
                                {item.desc && (
                                    <p className="text-xs text-muted-foreground/70 mt-1 leading-relaxed">
                                        {item.desc}
                                    </p>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Danger Zone */}
            <div className="pt-6 border-t border-border/50">
                <div className="bg-red-500/5 border border-red-500/20 rounded-3xl p-8 space-y-6">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-red-500/20 rounded-2xl text-red-500">
                            <Icons.AlertTriangle className="w-8 h-8" />
                        </div>
                        <div>
                            <h3 className="text-xl font-black text-red-600 dark:text-red-400">
                                {t('reset_system')}
                            </h3>
                            <p className="text-muted-foreground">
                                {t('reset_desc')}
                            </p>
                        </div>
                    </div>

                    <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-start gap-3">
                        <Icons.AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                        <div className="text-sm text-red-700 dark:text-red-300 leading-relaxed font-bold">
                            {t('reset_warning')}
                        </div>
                    </div>

                    <button
                        onClick={() => setShowResetModal(true)}
                        className="w-full sm:w-auto px-8 py-4 bg-red-600 hover:bg-red-500 text-white font-black rounded-2xl transition-all shadow-lg shadow-red-600/20 flex items-center justify-center gap-3 active:scale-95 group"
                    >
                        <Icons.RefreshCw className="w-5 h-5 group-hover:rotate-180 transition-transform duration-500" />
                        {t('reset_btn')}
                    </button>
                </div>
            </div>

            {/* Extra Technical Section */}
            <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl flex items-start gap-3">
                <Icons.AlertTriangle className="w-5 h-5 text-yellow-500 shrink-0 mt-0.5" />
                <div className="text-sm text-yellow-600 dark:text-yellow-400 leading-relaxed font-medium">
                    {t('technical_warning')}
                </div>
            </div>

            {/* Confirmation Modal */}
            {showResetModal && createPortal(
                <div className="fixed inset-0 z-9999 flex items-center justify-center p-4">
                    {/* Backdrop */}
                    <div 
                        className="fixed inset-0 bg-black/80 backdrop-blur-sm animate-fade-in"
                        onClick={() => !isResetting && setShowResetModal(false)}
                    ></div>

                    {/* Modal Content */}
                    <div className="relative glass-panel w-full max-w-xl bg-zinc-900 border border-red-500/30 rounded-4xl p-8 shadow-2xl shadow-red-500/20 animate-scale-in" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
                        <div className="flex flex-col items-center text-center">
                            <div className="flex items-center justify-center gap-4 mb-6">
                                <div className="w-12 h-12 bg-red-500/20 rounded-full flex items-center justify-center animate-pulse">
                                    <Icons.AlertTriangle className="text-red-500 w-6 h-6" />
                                </div>
                                <h3 className="text-2xl font-black text-white tracking-tight">{t('reset_confirm_title')}</h3>
                            </div>

                            <p className="text-gray-400 mb-8 leading-relaxed">
                                {t('reset_confirm_desc')}
                            </p>

                            <div className="w-full mb-8 p-4 bg-red-500/10 border border-red-500/30 rounded-2xl flex flex-col gap-3 text-red-500 shadow-lg shadow-red-500/10 text-right">
                                <label className="flex items-center gap-3 cursor-pointer p-3 bg-red-500/20 rounded-xl hover:bg-red-500/30 transition-colors border border-red-500/30">
                                    <input 
                                        type="checkbox" 
                                        className="w-5 h-5 accent-red-600 rounded text-red-600 shrink-0" 
                                        checked={confirmChecked} 
                                        onChange={(e) => setConfirmChecked(e.target.checked)} 
                                    />
                                    <span className="text-xs font-bold text-white select-none">{t('reset_confirm_check')}</span>
                                </label>
                            </div>

                            <div className="flex flex-col gap-3 w-full">
                                <button
                                    onClick={handleReset}
                                    disabled={!confirmChecked || isResetting}
                                    className={`w-full text-white font-black py-4 rounded-2xl transition-all shadow-lg flex items-center justify-center gap-2 active:scale-95 ${confirmChecked && !isResetting ? 'bg-red-600 hover:bg-red-500 shadow-red-600/30' : 'bg-red-600/50 cursor-not-allowed opacity-50'}`}
                                >
                                    {isResetting ? (
                                        <Icons.RefreshCw className="w-6 h-6 animate-spin" />
                                    ) : (
                                        <Icons.Check className="w-6 h-6" />
                                    )}
                                    {isResetting ? 'جارٍ مسح البيانات...' : t('reset_btn')}
                                </button>
                                <button
                                    onClick={() => setShowResetModal(false)}
                                    disabled={isResetting}
                                    className="w-full bg-white/5 hover:bg-white/10 text-gray-300 font-bold py-4 rounded-2xl transition-all border border-white/5 active:scale-95 disabled:opacity-50"
                                >
                                    إلغاء
                                </button>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}

