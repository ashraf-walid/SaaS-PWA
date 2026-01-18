import React, { useState } from 'react';
import Icons from '@/components/Icons';
import { useTranslations, useLocale } from 'next-intl';

export default function SubscriptionModal({ isOpen, onClose, config, onRenewed }) {
    const t = useTranslations('Subscription');
    const ct = useTranslations('Common');
    const locale = useLocale();
    const [token, setToken] = useState('');
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    if (!isOpen) return null;

    const licenseStatus = config?.status || 'PENDING_APPROVAL';
    const expiresAt = config?.licenseToken ? JSON.parse(atob(config.licenseToken.split('.')[1])).expiresAt : null;

    // Formatting date
    const expiryDate = expiresAt ? new Date(expiresAt).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    }) : '---';

    const handleCheckStatus = async () => {
        setLoading(true);
        setMessage({ type: '', text: '' });
        try {
            const res = await fetch('/api/check-status', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ deviceId: config.deviceId })
            });
            const data = await res.json();

            if (data.status === 'approved') {
                const { createSecureConfig } = await import('@/app/utils/security');
                const { saveConfig } = await import('@/app/utils/db');

                const secureConfig = await createSecureConfig({
                    ...config,
                    licenseToken: data.licenseToken,
                    status: 'ACTIVE',
                    lastVerifiedTime: Date.now()
                });

                await saveConfig(secureConfig);
                setMessage({ type: 'success', text: t('renewal_success') });
                setTimeout(() => window.location.reload(), 2000);
            } else {
                setMessage({ type: 'error', text: t('no_renewal_found') });
            }
        } catch (e) {
            setMessage({ type: 'error', text: t('sync_error') });
        } finally {
            setLoading(false);
        }
    };

    const handleApplyToken = async () => {
        if (!token.trim()) return;
        setLoading(true);
        try {
            const { verifyLicenseLogic, createSecureConfig } = await import('@/app/utils/security');
            const { saveConfig } = await import('@/app/utils/db');

            // Temporary test to see if it's a valid JWT and logic passes
            const testConfig = { ...config, licenseToken: token.trim() };
            const logicPass = verifyLicenseLogic(testConfig);

            if (logicPass === true) {
                const secureConfig = await createSecureConfig({
                    ...testConfig,
                    status: 'ACTIVE',
                    lastVerifiedTime: Date.now()
                });
                await saveConfig(secureConfig);
                setMessage({ type: 'success', text: t('renewal_success') });
                setTimeout(() => window.location.reload(), 2000);
            } else {
                setMessage({ type: 'error', text: t('invalid_token') });
            }
        } catch (e) {
            setMessage({ type: 'error', text: t('invalid_token') });
        } finally {
            setLoading(false);
        }
    };

    const handleRestoreFromMongo = async () => {
        if (!confirm(t('restore_warning'))) return;
        setLoading(true);
        try {
            const res = await fetch('/api/restore-cloud', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ deviceId: config.deviceId })
            });

            if (res.ok) {
                const data = await res.json();
                // Logic to iterate over collections (items, sales, etc.) and save to IndexedDB
                const { initDB } = await import('@/app/utils/db');
                const db = await initDB();

                for (const [storeName, items] of Object.entries(data.collections)) {
                    if (items && Array.isArray(items)) {
                        const tx = db.transaction(storeName, 'readwrite');
                        await tx.store.clear();
                        for (const item of items) {
                            await tx.store.put(item);
                        }
                        await tx.done;
                    }
                }

                setMessage({ type: 'success', text: t('sync_success') });
                setTimeout(() => window.location.reload(), 2000);
            } else {
                const errorData = await res.json().catch(() => ({}));
                // If it's a 404 (No backup), show that specific message if we had a specific key, 
                // but for now we might default to the server message or a generic one.
                // We'll favor the server message if it exists and isn't a complex object.
                const serverMsg = errorData.message || t('sync_error');
                setMessage({ type: 'error', text: serverMsg });
            }
        } catch (e) {
            setMessage({ type: 'error', text: t('sync_error') });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-md animate-fade-in" onClick={onClose} />

            <div className="relative w-full max-w-lg bg-background border border-border rounded-3xl shadow-2xl overflow-hidden animate-scale-in flex flex-col max-h-[90vh]" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
                {/* Header */}
                <div className="p-6 border-b border-border bg-secondary/20 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-xl ${licenseStatus === 'EXPIRED' ? 'bg-rose-500/20 text-rose-500' : 'bg-amber-500/20 text-amber-500'}`}>
                            <Icons.ShieldAlert className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-black text-foreground">{t('modal_title')}</h2>
                            <p className="text-xs text-muted-foreground">{ct('business')}: {config?.businessData?.businessName}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-full transition-colors">
                        <Icons.X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-6 space-y-6 overflow-y-auto">
                    {/* Status Card */}
                    <div className={`p-5 rounded-2xl border flex items-center justify-between ${licenseStatus === 'EXPIRED' ? 'bg-rose-500/5 border-rose-500/20' : 'bg-amber-500/5 border-amber-500/20'}`}>
                        <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">{t('status')}</p>
                            <p className={`text-lg font-black ${licenseStatus === 'EXPIRED' ? 'text-rose-600' : 'text-amber-600'}`}>
                                {licenseStatus === 'EXPIRED' ? ct('expired_license') : ct('pending_approval')}
                            </p>
                        </div>
                        <div className="text-end">
                            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">{t('expires_on')}</p>
                            <p className="text-sm font-bold text-foreground">{expiryDate}</p>
                        </div>
                    </div>

                    {message.text && (
                        <div className={`p-4 rounded-xl text-sm font-bold flex items-center gap-3 animate-in fade-in zoom-in duration-300 ${message.type === 'success' ? 'bg-green-500/10 text-green-600 border border-green-500/20' : 'bg-rose-500/10 text-rose-600 border border-rose-500/20'}`}>
                            {message.type === 'success' ? <Icons.CheckCircle className="w-5 h-5" /> : <Icons.AlertCircle className="w-5 h-5" />}
                            {message.text}
                        </div>
                    )}

                    {/* Support Grid */}
                    <div className="grid grid-cols-2 gap-4">
                        <a href="https://wa.me/201000980788" target="_blank" rel="noopener noreferrer" className="flex flex-col items-center justify-center p-4 bg-green-500/10 hover:bg-green-500/20 border border-green-500/20 rounded-2xl transition-all group">
                            <div className="p-3 bg-green-500 text-white rounded-xl mb-2 shadow-lg shadow-green-500/20 group-hover:scale-110 transition-transform">
                                <Icons.MessageCircle className="w-6 h-6" />
                            </div>
                            <span className="text-xs font-black text-green-700 dark:text-green-400">{t('whatsapp')}</span>
                        </a>
                        <a href="tel:01000980788" className="flex flex-col items-center justify-center p-4 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 rounded-2xl transition-all group">
                            <div className="p-3 bg-blue-500 text-white rounded-xl mb-2 shadow-lg shadow-blue-500/20 group-hover:scale-110 transition-transform">
                                <Icons.Phone className="w-6 h-6" />
                            </div>
                            <span className="text-xs font-black text-blue-700 dark:text-blue-400">{t('call')}</span>
                        </a>
                    </div>

                    {/* Actions */}
                    <div className="space-y-4 pt-2">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-muted-foreground px-1">{t('apply_token')}</label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    className="flex-1 bg-secondary/50 border border-border rounded-xl px-4 py-3 text-sm font-mono focus:border-primary outline-none transition-colors"
                                    placeholder={t('token_placeholder')}
                                    value={token}
                                    onChange={(e) => setToken(e.target.value)}
                                />
                                <button
                                    onClick={handleApplyToken}
                                    disabled={loading || !token}
                                    className="px-4 py-3 bg-primary text-white rounded-xl hover:bg-primary/90 transition-all font-bold disabled:opacity-50 active:scale-95"
                                >
                                    <Icons.ArrowRight className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <button
                                onClick={handleCheckStatus}
                                disabled={loading}
                                className="flex items-center justify-center gap-2 p-3 bg-secondary hover:bg-secondary/80 text-foreground rounded-xl transition-all font-bold text-xs border border-border"
                            >
                                <Icons.RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                                {t('check_btn')}
                            </button>
                            <button
                                onClick={handleRestoreFromMongo}
                                disabled={loading}
                                className="flex items-center justify-center gap-2 p-3 bg-primary/5 hover:bg-primary/10 text-primary rounded-xl transition-all font-bold text-xs border border-primary/20"
                            >
                                <Icons.CloudDownload className="w-4 h-4" />
                                {t('restore_mongo_btn')}
                            </button>
                        </div>
                    </div>
                </div>

                <div className="p-4 bg-secondary/10 border-t border-border text-center">
                    <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">{config?.deviceId}</p>
                </div>
            </div>
        </div>
    );
}
