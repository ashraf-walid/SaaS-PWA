'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/app/hooks/useAuth';
import QuickActionCard from '@/app/components/dashboard/QuickActionCard';
import StatCard from '@/app/components/dashboard/StatCard';
import { useTranslations } from 'next-intl';

export default function Dashboard() {
    const t = useTranslations('Common');
    const dt = useTranslations('Dashboard');
    const { verified, loading, config } = useAuth();
    const [stats, setStats] = useState({
        itemsCount: 0,
        todaySalesCount: 0,
        cashBalance: 0
    });

    useEffect(() => {
        if (!verified) return;

        const fetchStats = async () => {
            try {
                const { getItems } = await import('@/app/core/services/item.service');
                const { getSales } = await import('@/app/core/services/sale.service');
                const { getTreasuryBalance } = await import('@/app/core/services/treasury.service');

                const items = await getItems(false);
                const sales = await getSales();
                const cashBalance = await getTreasuryBalance();

                const todayBegin = new Date();
                todayBegin.setHours(0, 0, 0, 0);
                const todayEnd = new Date();
                todayEnd.setHours(23, 59, 59, 999);

                const todaySales = sales.filter(s => {
                    const saleDate = new Date(s.createdAt);
                    return saleDate >= todayBegin && saleDate <= todayEnd;
                });

                setStats({
                    itemsCount: items.length,
                    todaySalesCount: todaySales.length,
                    cashBalance: cashBalance
                });
            } catch (e) {
                console.error('Error fetching dashboard stats', e);
            }
        };

        fetchStats();
    }, [verified]);

    if (loading) return null; // Handled by Layout
    if (!verified) return null;

    const licenseStatus = config?.status || 'PENDING_APPROVAL';

    return (
        <div className="space-y-6">
            {/* Quick Actions */}
            <section>
                <h2 className="text-xl font-bold mb-4 text-foreground">{t('quick_actions')}</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <QuickActionCard
                        icon="📈"
                        title={dt('sales_invoice')}
                        href="/dashboard/sales/new"
                        disabled={licenseStatus !== 'ACTIVE'}
                    />
                    <QuickActionCard
                        icon="↩️"
                        title={dt('sales_return')}
                        href="/dashboard/sales/return"
                        disabled={licenseStatus !== 'ACTIVE'}
                        variant="red"
                    />
                    <QuickActionCard
                        icon="🛒"
                        title={dt('purchase_invoice')}
                        href="/dashboard/purchases/new"
                        disabled={licenseStatus !== 'ACTIVE'}
                    />
                    <QuickActionCard
                        icon="🔙"
                        title={dt('purchase_return')}
                        href="/dashboard/purchases/return"
                        disabled={licenseStatus !== 'ACTIVE'}
                        variant="amber"
                    />
                    <QuickActionCard
                        icon="💵"
                        title={dt('register_collection')}
                        href="/dashboard/sales/collection"
                        disabled={licenseStatus !== 'ACTIVE'}
                        variant="green"
                    />
                    <QuickActionCard
                        icon="💸"
                        title={dt('register_payment')}
                        href="/dashboard/purchases/payment"
                        disabled={licenseStatus !== 'ACTIVE'}
                        variant="red"
                    />
                    <QuickActionCard
                        icon="👤"
                        title={dt('new_customer')}
                        href="/customers/add"
                        disabled={licenseStatus !== 'ACTIVE'}
                    />
                    <QuickActionCard
                        icon="🏗️"
                        title={dt('new_supplier')}
                        href="/suppliers/add"
                        disabled={licenseStatus !== 'ACTIVE'}
                    />
                    <QuickActionCard
                        icon="📦"
                        title={dt('add_item')}
                        href="/items/add"
                        disabled={licenseStatus !== 'ACTIVE'}
                    />
                    <QuickActionCard
                        icon="🚛"
                        title={dt('stock_transfer')}
                        href="/inventory/transfer"
                        disabled={licenseStatus !== 'ACTIVE'}
                    />
                </div>
            </section>

            {/* System Overview */}
            <section>
                <h2 className="text-xl font-bold mb-4 text-foreground">{t('overview')}</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <StatCard
                        label={t('items_count')}
                        value={licenseStatus === 'ACTIVE' ? stats.itemsCount.toLocaleString() : '---'}
                        icon="📦"
                    />
                    <StatCard
                        label={t('today_sales')}
                        value={licenseStatus === 'ACTIVE' ? stats.todaySalesCount.toLocaleString() : '---'}
                        icon="🚀"
                    />
                    <StatCard
                        label={t('treasury_status')}
                        value={licenseStatus === 'ACTIVE' ? `${stats.cashBalance.toLocaleString()} ${t('currency_egp') || 'EGP'}` : '---'}
                        icon="💰"
                    />
                </div>
            </section>

            {/* Alerts/Notifications */}
            {licenseStatus === 'PENDING_APPROVAL' && (
                <section>
                    <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4">
                        <div className="flex items-start gap-3">
                            <span className="text-2xl">⚠️</span>
                            <div>
                                <h3 className="font-bold text-yellow-600 dark:text-yellow-400 mb-1">{t('pending_approval')}</h3>
                                <p className="text-sm text-muted-foreground">
                                    {t('pending_approval_msg')}
                                </p>
                            </div>
                        </div>
                    </div>
                </section>
            )}
        </div>
    );
}