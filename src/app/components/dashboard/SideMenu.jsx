'use client';

import { useRouter, usePathname } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import { useTranslations, useLocale } from 'next-intl';

export default function SideMenu({ isOperationLocked, isNavigationLocked }) {
    const t = useTranslations('Common');
    const locale = useLocale();
    const router = useRouter();
    const pathname = usePathname();

    const menuItems = [
        { icon: Icons.Home, label: t('home'), href: '/dashboard', locked: false, opLocked: false },
        { divider: true },
        { icon: Icons.Receipt, label: t('sales'), href: '/dashboard/sales', locked: isNavigationLocked, opLocked: isOperationLocked },
        { icon: Icons.CornerUpLeft, label: t('sales_return'), href: '/dashboard/sales/return', locked: isNavigationLocked, opLocked: isOperationLocked },
        { icon: Icons.ShoppingCart, label: t('purchases'), href: '/dashboard/purchases', locked: isNavigationLocked, opLocked: isOperationLocked },
        { icon: Icons.CornerUpRight, label: t('purchases_return'), href: '/dashboard/purchases/return', locked: isNavigationLocked, opLocked: isOperationLocked },
        { icon: Icons.Package, label: t('items'), href: '/items', locked: isNavigationLocked, opLocked: isOperationLocked },
        { icon: Icons.Truck, label: t('stock_transfer'), href: '/inventory/transfer', locked: isNavigationLocked, opLocked: isOperationLocked },
        { divider: true },
        { icon: Icons.MapPin, label: t('locations'), href: '/locations', locked: isNavigationLocked, opLocked: isOperationLocked },
        { icon: Icons.Users, label: t('customers'), href: '/customers', locked: isNavigationLocked, opLocked: isOperationLocked },
        { icon: Icons.Factory, label: t('suppliers'), href: '/suppliers', locked: isNavigationLocked, opLocked: isOperationLocked },
        { divider: true },
        { icon: Icons.Wallet, label: t('treasury'), href: '/treasury', locked: isNavigationLocked, opLocked: isOperationLocked },
        { icon: Icons.Receipt, label: t('expenses'), href: '/expenses', locked: isNavigationLocked, opLocked: isOperationLocked },
        { divider: true },
        { icon: Icons.Settings, label: t('settings'), href: '/settings', locked: false, opLocked: false },
    ];

    const handleNavigation = (href) => {
        if (href) {
            router.push(href);
        }
    };

    const isActive = (href) => {
        return pathname === href;
    };

    const LockIcon = Icons.Lock;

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
                            disabled={item.opLocked}
                            className={`
                                w-full flex items-center gap-3 px-4 py-3 rounded-lg text-start transition-all
                                ${active
                                    ? 'bg-primary/20 text-primary border border-primary/30'
                                    : item.locked
                                        ? 'text-muted-foreground/40 cursor-not-allowed opacity-50'
                                        : item.opLocked
                                            ? 'text-muted-foreground/70 hover:bg-secondary/80 dark:hover:bg-white/5 hover:text-foreground'
                                            : 'text-muted-foreground hover:bg-secondary/80 dark:hover:bg-white/5 hover:text-foreground'
                                }
                            `}
                        >
                            <Icon className={`shrink-0 ${item.opLocked && !item.locked ? 'opacity-70' : ''}`} size={20} />
                            <span className="text-sm font-medium flex-1">{item.label}</span>
                            {item.opLocked && !item.locked && <LockIcon className="text-muted-foreground/40" size={14} />}
                            {item.locked && <LockIcon className="text-red-500/30" size={14} />}
                        </button>
                    );
                })}
            </nav>
        </aside>
    );
}
