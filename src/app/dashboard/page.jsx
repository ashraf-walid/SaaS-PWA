'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import QuickActionCard from '../components/dashboard/QuickActionCard';
import StatCard from '../components/dashboard/StatCard';

export default function Dashboard() {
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
                const { getItems } = await import('../core/services/item.service');
                const { getSales } = await import('../core/services/sale.service');
                const { getTreasuryBalance } = await import('../core/services/treasury.service');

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
                <h2 className="text-xl font-bold mb-4">إجراءات سريعة</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <QuickActionCard
                        icon="📈"
                        title="فاتورة مبيعات"
                        href="/dashboard/sales/new"
                        disabled={licenseStatus !== 'ACTIVE'}
                    />
                    <QuickActionCard
                        icon="↩️"
                        title="مرتجع مبيعات"
                        href="/dashboard/sales/return"
                        disabled={licenseStatus !== 'ACTIVE'}
                        variant="red"
                    />
                    <QuickActionCard
                        icon="🛒"
                        title="فاتورة مشتريات"
                        href="/dashboard/purchases/new"
                        disabled={licenseStatus !== 'ACTIVE'}
                    />
                    <QuickActionCard
                        icon="🔙"
                        title="مرتجع مشتريات"
                        href="/dashboard/purchases/return"
                        disabled={licenseStatus !== 'ACTIVE'}
                        variant="amber"
                    />
                    <QuickActionCard
                        icon="💵"
                        title="تسجيل تحصيل"
                        href="/dashboard/sales/collection"
                        disabled={licenseStatus !== 'ACTIVE'}
                        variant="green"
                    />
                    <QuickActionCard
                        icon="💸"
                        title="تسجيل سداد"
                        href="/dashboard/purchases/payment"
                        disabled={licenseStatus !== 'ACTIVE'}
                        variant="red"
                    />
                    <QuickActionCard
                        icon="👤"
                        title="عميل جديد"
                        href="/customers/add"
                        disabled={licenseStatus !== 'ACTIVE'}
                    />
                    <QuickActionCard
                        icon="🏗️"
                        title="مورد جديد"
                        href="/suppliers/add"
                        disabled={licenseStatus !== 'ACTIVE'}
                    />
                    <QuickActionCard
                        icon="📦"
                        title="إضافة صنف"
                        href="/items/add"
                        disabled={licenseStatus !== 'ACTIVE'}
                    />
                    <QuickActionCard
                        icon="🚛"
                        title="تحويل مخزني"
                        href="/inventory/transfer"
                        disabled={licenseStatus !== 'ACTIVE'}
                    />
                </div>
            </section>

            {/* System Overview */}
            <section>
                <h2 className="text-xl font-bold mb-4">نظرة عامة</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <StatCard
                        label="عدد الأصناف"
                        value={licenseStatus === 'ACTIVE' ? stats.itemsCount.toLocaleString() : '---'}
                        icon="📦"
                    />
                    <StatCard
                        label="فواتير اليوم"
                        value={licenseStatus === 'ACTIVE' ? stats.todaySalesCount.toLocaleString() : '---'}
                        icon="🚀"
                    />
                    <StatCard
                        label="حالة الخزينة"
                        value={licenseStatus === 'ACTIVE' ? `${stats.cashBalance.toLocaleString()} EGP` : '---'}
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
                                <h3 className="font-bold text-yellow-400 mb-1">في انتظار الموافقة</h3>
                                <p className="text-sm text-gray-300">
                                    طلبك قيد المراجعة من قبل الإدارة. سيتم تفعيل الحساب بعد الموافقة.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>
            )}
        </div>
    );
}