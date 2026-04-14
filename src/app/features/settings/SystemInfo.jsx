'use client';

import { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { getConfig } from '@/app/utils/db';
import Icons from '@/components/Icons';

export default function SystemInfo() {
    const t = useTranslations('Settings.system');
    const [config, setConfig] = useState(null);
    const [loading, setLoading] = useState(true);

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
            color: 'text-primary'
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

            {/* Extra Technical Section */}
            <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl flex items-start gap-3">
                <Icons.AlertTriangle className="w-5 h-5 text-yellow-500 shrink-0 mt-0.5" />
                <div className="text-sm text-yellow-600 dark:text-yellow-400 leading-relaxed font-medium">
                    {t('technical_warning')}
                </div>
            </div>
        </div>
    );
}
