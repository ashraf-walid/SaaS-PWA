'use client';

import { useRouter, usePathname } from 'next/navigation';
import Icons from '@/components/Icons';

export default function SideMenu({ licenseStatus }) {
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
