'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Icons from '@/components/Icons';
import Link from 'next/link';

export default function Dashboard() {
    const router = useRouter();
    const [verified, setVerified] = useState(false);
    const [loading, setLoading] = useState(true);
    const [config, setConfig] = useState(null);
    const [isOnline, setIsOnline] = useState(true);
    const [stats, setStats] = useState({
        itemsCount: 0,
        todaySalesCount: 0,
        cashBalance: 0
    });

    useEffect(() => {
        const verify = async () => {
            try {
                // 1. Quick session check from localStorage (fast, non-blocking)
                const sessionCheck = localStorage.getItem('app_session');
                if (!sessionCheck) {
                    console.warn('No session found');
                    router.replace('/');
                    return;
                }

                // 2. Load primary data from IndexedDB (source of truth)
                const { getConfig } = await import('../utils/db');
                const dbData = await getConfig();
                // console.log("await getConfig(): ", dbData);

                if (!dbData || !dbData.deviceId) {
                    console.error('No valid data in IndexedDB');
                    localStorage.removeItem('app_session');
                    router.replace('/');
                    return;
                }

                // 3. Perform security verification on IndexedDB data
                const { verifySystemIntegrity } = await import('../utils/security');
                const isValid = await verifySystemIntegrity(dbData);

                if (!isValid) {
                    console.error('Security verification failed! Redirecting...');
                    localStorage.removeItem('app_session');
                    router.replace('/');
                    return;
                }

                // 4. Set verified data from IndexedDB
                setConfig(dbData);
                setVerified(true);

                // 5. Fetch Stats for Dashboard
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
                console.error('Dashboard verification error', e);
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

    if (loading) return <div className="flex h-screen items-center justify-center bg-black text-white">جاري التحقق من الأمان...</div>;
    if (!verified) return null;

    const licenseStatus = config?.status || 'PENDING_APPROVAL';
    const businessName = config?.businessData?.businessName || 'النشاط التجاري';

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-900 text-white" dir="rtl">
            {/* ① Top Status Bar */}
            <TopStatusBar
                licenseStatus={licenseStatus}
                isOnline={isOnline}
                businessName={businessName}
            />

            <div className="flex">
                {/* ② Side Menu */}
                <SideMenu licenseStatus={licenseStatus} />

                {/* ③ Main View */}
                <main className="flex-1 p-6">
                    <MainView licenseStatus={licenseStatus} stats={stats} />
                </main>
            </div>

            {/* ④ System Footer */}
            <SystemFooter isOnline={isOnline} />
        </div>
    );
}

// ① Top Status Bar Component
function TopStatusBar({ licenseStatus, isOnline, businessName }) {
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
                <button
                    className="p-2 hover:bg-white/5 rounded-lg transition-colors"
                    disabled={licenseStatus !== 'ACTIVE'}
                >
                    <Icons.Settings className={licenseStatus === 'ACTIVE' ? 'text-gray-300' : 'text-gray-600'} />
                </button>
            </div>
        </div>
    );
}

// ② Side Menu Component
export function SideMenu({ licenseStatus }) {
    const router = useRouter();
    const pathname = usePathname();
    const isLocked = licenseStatus !== 'ACTIVE';

    const menuItems = [
        { icon: Icons.Home, label: 'الرئيسية', href: '/dashboard', locked: false },
        { divider: true },
        { icon: Icons.Receipt, label: 'المبيعات', href: '/dashboard/sales', locked: isLocked },
        { icon: Icons.CornerUpLeft, label: 'مرتجع مبيعات', href: '/dashboard/sales/return', locked: isLocked },
        { icon: Icons.ShoppingCart, label: 'المشتريات', href: '/dashboard/purchases', locked: isLocked },
        { icon: Icons.CornerUpRight, label: 'مرتجع مشتريات', href: '/dashboard/purchases/return', locked: isLocked },
        { icon: Icons.Package, label: 'الأصناف', href: '/items', locked: isLocked },
        { icon: Icons.Truck, label: 'تحويل مخزني', href: '/inventory/transfer', locked: isLocked },
        { divider: true },
        { icon: Icons.MapPin, label: 'المخازن', href: '/locations', locked: isLocked },
        { icon: Icons.Users, label: 'العملاء', href: '/customers', locked: isLocked },
        { icon: Icons.Factory, label: 'الموردين', href: '/suppliers', locked: isLocked },
        { divider: true },
        { icon: Icons.Wallet, label: 'الخزينة', href: '/treasury', locked: isLocked },
        { icon: Icons.Receipt, label: 'المصروفات', href: '/expenses', locked: isLocked },
        { divider: true },
        { icon: Icons.Settings, label: 'الإعدادات', href: '/settings', locked: false },
    ];

    const handleNavigation = (href) => {
        if (href) {
            router.push(href);
        }
    };

    const isActive = (href) => {
        return pathname === href;
    };

    return (
        <aside className="w-64 bg-black/20 border-l border-white/10 min-h-[calc(100vh-60px)]">
            <nav className="p-4 space-y-1">
                {menuItems.map((item, index) => {
                    if (item.divider) {
                        return <div key={index} className="border-t border-white/10 my-2" />;
                    }

                    const Icon = item.icon;
                    const active = isActive(item.href);

                    return (
                        <button
                            key={index}
                            onClick={() => !item.locked && handleNavigation(item.href)}
                            disabled={item.locked}
                            className={`
                                w-full flex items-center gap-3 px-4 py-3 rounded-lg text-right transition-all
                                ${active
                                    ? 'bg-primary/20 text-primary border border-primary/30'
                                    : item.locked
                                        ? 'text-gray-600 cursor-not-allowed opacity-50'
                                        : 'text-gray-300 hover:bg-white/5 hover:text-white'
                                }
                            `}
                        >
                            <Icon className="shrink-0" />
                            <span className="text-sm font-medium flex-1">{item.label}</span>
                            {item.locked && <Icons.Lock className="text-gray-600" />}
                        </button>
                    );
                })}
            </nav>
        </aside>
    );
}

// ③ Main View Component
function MainView({ licenseStatus, stats }) {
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

// Quick Action Card
function QuickActionCard({ icon, title, disabled, href = '#', variant = 'primary' }) {
    if (disabled) {
        return (
            <div
                className="p-6 rounded-xl border transition-all text-right bg-white/5 border-white/10 text-gray-600 cursor-not-allowed opacity-50"
            >
                <div className="text-4xl mb-3">{icon}</div>
                <h3 className="font-bold text-lg">{title}</h3>
            </div>
        );
    }

    const styles = {
        primary: "bg-gradient-to-br from-primary/20 to-primary/5 border-primary/30 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/20",
        red: "bg-gradient-to-br from-red-500/20 to-red-500/5 border-red-500/30 hover:border-red-500/50 hover:shadow-lg hover:shadow-red-500/20",
        amber: "bg-gradient-to-br from-amber-500/20 to-amber-500/5 border-amber-500/30 hover:border-amber-500/50 hover:shadow-lg hover:shadow-amber-500/20",
        green: "bg-gradient-to-br from-green-500/20 to-green-500/5 border-green-500/30 hover:border-green-500/50 hover:shadow-lg hover:shadow-green-500/20"
    };

    return (
        <Link href={href} className="block">
            <div className={`p-6 rounded-xl border transition-all text-right text-white cursor-pointer ${styles[variant] || styles.primary}`}>
                <div className="text-4xl mb-3">{icon}</div>
                <h3 className="font-bold text-lg">{title}</h3>
            </div>
        </Link>
    );
}

// Stat Card
function StatCard({ label, value, icon }) {
    return (
        <div className="bg-white/5 border border-white/10 rounded-xl p-5">
            <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-400">{label}</span>
                <span className="text-2xl">{icon}</span>
            </div>
            <p className="text-2xl font-bold">{value}</p>
        </div>
    );
}

// ④ System Footer Component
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