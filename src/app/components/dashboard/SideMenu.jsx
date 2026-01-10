'use client';

import { useRouter, usePathname } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import { useTranslations, useLocale } from 'next-intl';

export default function SideMenu({ licenseStatus }) {
    const t = useTranslations('Common');
    const locale = useLocale();
    const router = useRouter();
    const pathname = usePathname();
    const isLocked = licenseStatus !== 'ACTIVE';

    const menuItems = [
        { icon: Icons.Home, label: t('home'), href: '/dashboard', locked: false },
        { divider: true },
        { icon: Icons.Receipt, label: t('sales'), href: '/dashboard/sales', locked: isLocked },
        { icon: Icons.CornerUpLeft, label: t('sales_return'), href: '/dashboard/sales/return', locked: isLocked },
        { icon: Icons.ShoppingCart, label: t('purchases'), href: '/dashboard/purchases', locked: isLocked },
        { icon: Icons.CornerUpRight, label: t('purchases_return'), href: '/dashboard/purchases/return', locked: isLocked },
        { icon: Icons.Package, label: t('items'), href: '/items', locked: isLocked },
        { icon: Icons.Truck, label: t('stock_transfer'), href: '/inventory/transfer', locked: isLocked },
        { divider: true },
        { icon: Icons.MapPin, label: t('locations'), href: '/locations', locked: isLocked },
        { icon: Icons.Users, label: t('customers'), href: '/customers', locked: isLocked },
        { icon: Icons.Factory, label: t('suppliers'), href: '/suppliers', locked: isLocked },
        { divider: true },
        { icon: Icons.Wallet, label: t('treasury'), href: '/treasury', locked: isLocked },
        { icon: Icons.Receipt, label: t('expenses'), href: '/expenses', locked: isLocked },
        { divider: true },
        { icon: Icons.Settings, label: t('settings'), href: '/settings', locked: false },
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
        <aside className="w-64 bg-secondary/30 dark:bg-black/20 border-e border-border/50 dark:border-white/10 min-h-[calc(100vh-60px)] transition-colors duration-300">
            <nav className="p-4 space-y-1">
                {menuItems.map((item, index) => {
                    if (item.divider) {
                        return <div key={index} className="border-t border-border/50 dark:border-white/10 my-2" />;
                    }

                    const Icon = item.icon;
                    const active = isActive(item.href);

                    return (
                        <button
                            key={index}
                            onClick={() => !item.locked && handleNavigation(item.href)}
                            disabled={item.locked}
                            className={`
                                w-full flex items-center gap-3 px-4 py-3 rounded-lg text-start transition-all
                                ${active
                                    ? 'bg-primary/20 text-primary border border-primary/30'
                                    : item.locked
                                        ? 'text-muted-foreground/40 cursor-not-allowed opacity-50'
                                        : 'text-muted-foreground hover:bg-secondary/80 dark:hover:bg-white/5 hover:text-foreground'
                                }
                            `}
                        >
                            <Icon className="shrink-0" size={20} />
                            <span className="text-sm font-medium flex-1">{item.label}</span>
                            {item.locked && <Icons.Lock className="text-muted-foreground/50" size={16} />}
                        </button>
                    );
                })}
            </nav>
        </aside>
    );
}
