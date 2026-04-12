'use client';

import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ShoppingCart, ChevronDown, Lock, Plus, List, Banknote, RotateCcw, Package, Upload, Users, Factory, RefreshCw, Wifi, WifiOff, Settings, Truck, Wallet, LogOut } from '@/components/Icons';
import { Link } from '@/i18n/navigation';
import { ThemeToggle } from '@/components/ThemeToggle';
import LanguageToggle from '@/components/LanguageToggle';
import { useTranslations, useLocale } from 'next-intl';
import { useUser } from '@/app/contexts/UserContext';

export default function TopStatusBar({ licenseStatus, isOnline, isSyncing, businessName, licenseToken }) {
    const { logout, currentUser } = useUser();
    const t = useTranslations('Common');
    const st = useTranslations('Subscription');
    const locale = useLocale();
    const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
    const [isSalesMenuOpen, setIsSalesMenuOpen] = useState(false);
    const salesMenuRef = useRef(null);
    const [isPurchasesMenuOpen, setIsPurchasesMenuOpen] = useState(false);
    const purchasesMenuRef = useRef(null);
    const [isItemsMenuOpen, setIsItemsMenuOpen] = useState(false);
    const itemsMenuRef = useRef(null);
    const [isCustomersMenuOpen, setIsCustomersMenuOpen] = useState(false);
    const customersMenuRef = useRef(null);
    const [isSuppliersMenuOpen, setIsSuppliersMenuOpen] = useState(false);
    const suppliersMenuRef = useRef(null);
    const [mounted, setMounted] = useState(false);

    useEffect(() => setMounted(true), []);

    // Close menu when clicking outside
    useEffect(() => {
        function handleClickOutside(event) {
            if (salesMenuRef.current && !salesMenuRef.current.contains(event.target)) {
                setIsSalesMenuOpen(false);
            }
            if (purchasesMenuRef.current && !purchasesMenuRef.current.contains(event.target)) {
                setIsPurchasesMenuOpen(false);
            }
            if (itemsMenuRef.current && !itemsMenuRef.current.contains(event.target)) {
                setIsItemsMenuOpen(false);
            }
            if (customersMenuRef.current && !customersMenuRef.current.contains(event.target)) {
                setIsCustomersMenuOpen(false);
            }
            if (suppliersMenuRef.current && !suppliersMenuRef.current.contains(event.target)) {
                setIsSuppliersMenuOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [salesMenuRef, purchasesMenuRef, itemsMenuRef, customersMenuRef, suppliersMenuRef]);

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

    // Parse expiry from JWT
    const jwtPayload = (() => {
        try {
            if (!licenseToken) return null;
            const base64 = licenseToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            return JSON.parse(decodeURIComponent(window.atob(base64).split('').map(c =>
                '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
            ).join('')));
        } catch { return null; }
    })();
    const expiresAt = jwtPayload?.expiresAt;
    const daysRemaining = expiresAt
        ? Math.ceil((new Date(expiresAt) - new Date()) / (1000 * 60 * 60 * 24))
        : null;
    const daysColor = daysRemaining === null ? '' :
        daysRemaining <= 3 ? 'text-red-500' :
            daysRemaining <= 7 ? 'text-amber-500' :
                'text-emerald-500';

    const isOpLocked = licenseStatus !== 'ACTIVE';

    const SalesMenu = () => (
        <div className="relative" ref={salesMenuRef}>
            <button
                onClick={() => setIsSalesMenuOpen(!isSalesMenuOpen)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 border border-transparent ${isSalesMenuOpen ? 'bg-primary/10 text-primary border-primary/20' : 'hover:bg-black/5 dark:hover:bg-white/5 text-muted-foreground hover:text-foreground'}`}
            >
                <ShoppingCart className="w-5 h-5" />
                <span className="text-sm font-bold hidden sm:inline-block">{t('sales')}</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isSalesMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isSalesMenuOpen && (
                <div className={`absolute top-full mt-2 w-56 bg-background dark:bg-gray-900 rounded-xl shadow-xl border border-gray-700 dark:border-white/10 overflow-hidden animate-in fade-in zoom-in-95 duration-200 z-50 ${locale === 'ar' ? 'left-0' : 'right-0'}`}>
                    <div className="p-1">
                        {/* New Invoice */}
                        <Link
                            href={isOpLocked ? "#" : "/dashboard/sales/new"}
                            onClick={(e) => { if (isOpLocked) e.preventDefault(); setIsSalesMenuOpen(false); }}
                            className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors group ${isOpLocked ? 'opacity-50 cursor-not-allowed' : 'text-foreground hover:bg-black/5 dark:hover:bg-white/5'}`}
                        >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isOpLocked ? 'bg-gray-500/10 text-gray-500' : 'bg-green-500/10 text-green-600 group-hover:bg-green-500 group-hover:text-white'}`}>
                                {isOpLocked ? <Lock className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                            </div>
                            <div>
                                <div className="font-bold">{t('sales_quick.new_invoice')}</div>
                                <div className="text-[10px] text-muted-foreground">{isOpLocked ? t('locked') : 'Create new sale'}</div>
                            </div>
                        </Link>
                        {/* History */}
                        <Link href="/dashboard/sales" onClick={() => setIsSalesMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-foreground hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors group">
                            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center group-hover:bg-blue-500 group-hover:text-white transition-colors">
                                <List className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="font-bold">{t('sales_quick.history')}</div>
                                <div className="text-[10px] text-muted-foreground">View all invoices</div>
                            </div>
                        </Link>
                        {/* Collection */}
                        <Link
                            href={isOpLocked ? "#" : "/dashboard/sales/collection"}
                            onClick={(e) => { if (isOpLocked) e.preventDefault(); setIsSalesMenuOpen(false); }}
                            className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors group ${isOpLocked ? 'opacity-50 cursor-not-allowed' : 'text-foreground hover:bg-black/5 dark:hover:bg-white/5'}`}
                        >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isOpLocked ? 'bg-gray-500/10 text-gray-500' : 'bg-purple-500/10 text-purple-600 group-hover:bg-purple-500 group-hover:text-white'}`}>
                                {isOpLocked ? <Lock className="w-4 h-4" /> : <Banknote className="w-4 h-4" />}
                            </div>
                            <div>
                                <div className="font-bold">{t('sales_quick.collection')}</div>
                                <div className="text-[10px] text-muted-foreground">Collect payment</div>
                            </div>
                        </Link>
                        <div className="h-px bg-border/50 dark:bg-white/10 my-1"></div>
                        {/* Return */}
                        <Link
                            href={isOpLocked ? "#" : "/dashboard/sales/return"}
                            onClick={(e) => { if (isOpLocked) e.preventDefault(); setIsSalesMenuOpen(false); }}
                            className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors group ${isOpLocked ? 'opacity-50 cursor-not-allowed' : 'text-red-600 hover:bg-red-500/10'}`}
                        >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isOpLocked ? 'bg-gray-500/10 text-gray-500' : 'bg-red-500/10 text-red-600 group-hover:bg-red-500 group-hover:text-white'}`}>
                                {isOpLocked ? <Lock className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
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

    const PurchasesMenu = () => (
        <div className="relative" ref={purchasesMenuRef}>
            <button
                onClick={() => setIsPurchasesMenuOpen(!isPurchasesMenuOpen)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 border border-transparent ${isPurchasesMenuOpen ? 'bg-primary/10 text-primary border-primary/20' : 'hover:bg-black/5 dark:hover:bg-white/5 text-muted-foreground hover:text-foreground'}`}
            >
                <Truck className="w-5 h-5" />
                <span className="text-sm font-bold hidden sm:inline-block">{t('purchases')}</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isPurchasesMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isPurchasesMenuOpen && (
                <div className={`absolute top-full mt-2 w-56 bg-background dark:bg-gray-900 rounded-xl shadow-xl border border-gray-700 dark:border-white/10 overflow-hidden animate-in fade-in zoom-in-95 duration-200 z-50 ${locale === 'ar' ? 'left-0' : 'right-0'}`}>
                    <div className="p-1">
                        <Link
                            href={isOpLocked ? "#" : "/dashboard/purchases/new"}
                            onClick={(e) => { if (isOpLocked) e.preventDefault(); setIsPurchasesMenuOpen(false); }}
                            className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors group ${isOpLocked ? 'opacity-50 cursor-not-allowed' : 'text-foreground hover:bg-black/5 dark:hover:bg-white/5'}`}
                        >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isOpLocked ? 'bg-gray-500/10 text-gray-500' : 'bg-orange-500/10 text-orange-600 group-hover:bg-orange-500 group-hover:text-white'}`}>
                                {isOpLocked ? <Lock className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                            </div>
                            <div>
                                <div className="font-bold">{t('purchases_quick.new_invoice')}</div>
                                <div className="text-[10px] text-muted-foreground">New invoice</div>
                            </div>
                        </Link>
                        <Link href="/dashboard/purchases" onClick={() => setIsPurchasesMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-foreground hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors group">
                            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-600 flex items-center justify-center group-hover:bg-cyan-500 group-hover:text-white transition-colors">
                                <List className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="font-bold">{t('purchases_quick.history')}</div>
                                <div className="text-[10px] text-muted-foreground">View history</div>
                            </div>
                        </Link>
                        <Link
                            href={isOpLocked ? "#" : "/dashboard/purchases/payment"}
                            onClick={(e) => { if (isOpLocked) e.preventDefault(); setIsPurchasesMenuOpen(false); }}
                            className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors group ${isOpLocked ? 'opacity-50 cursor-not-allowed' : 'text-foreground hover:bg-black/5 dark:hover:bg-white/5'}`}
                        >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isOpLocked ? 'bg-gray-500/10 text-gray-500' : 'bg-indigo-500/10 text-indigo-600 group-hover:bg-indigo-500 group-hover:text-white'}`}>
                                {isOpLocked ? <Lock className="w-4 h-4" /> : <Wallet className="w-4 h-4" />}
                            </div>
                            <div>
                                <div className="font-bold">{t('purchases_quick.payment')}</div>
                                <div className="text-[10px] text-muted-foreground">Supplier payment</div>
                            </div>
                        </Link>
                        <div className="h-px bg-border/50 dark:bg-white/10 my-1"></div>
                        <Link
                            href={isOpLocked ? "#" : "/dashboard/purchases/return"}
                            onClick={(e) => { if (isOpLocked) e.preventDefault(); setIsPurchasesMenuOpen(false); }}
                            className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors group ${isOpLocked ? 'opacity-50 cursor-not-allowed' : 'text-rose-600 hover:bg-rose-500/10'}`}
                        >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isOpLocked ? 'bg-gray-500/10 text-gray-500' : 'bg-rose-500/10 text-rose-600 group-hover:bg-rose-500 group-hover:text-white'}`}>
                                {isOpLocked ? <Lock className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
                            </div>
                            <div>
                                <div className="font-bold">{t('purchases_quick.return')}</div>
                                <div className="text-[10px] text-rose-500/70">Return items</div>
                            </div>
                        </Link>
                    </div>
                </div>
            )}
        </div>
    );

    const ItemsMenu = () => (
        <div className="relative" ref={itemsMenuRef}>
            <button
                onClick={() => setIsItemsMenuOpen(!isItemsMenuOpen)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 border border-transparent ${isItemsMenuOpen ? 'bg-primary/10 text-primary border-primary/20' : 'hover:bg-black/5 dark:hover:bg-white/5 text-muted-foreground hover:text-foreground'}`}
            >
                <Package className="w-5 h-5" />
                <span className="text-sm font-bold hidden sm:inline-block">{t('items')}</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isItemsMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isItemsMenuOpen && (
                <div className={`absolute top-full mt-2 w-56 bg-background dark:bg-gray-900 rounded-xl shadow-xl border border-gray-700 dark:border-white/10 overflow-hidden animate-in fade-in zoom-in-95 duration-200 z-50 ${locale === 'ar' ? 'left-0' : 'right-0'}`}>
                    <div className="p-1">

                        {/* New Item */}
                        <Link
                            href={isOpLocked ? "#" : "/items/add"}
                            onClick={(e) => {
                                if (isOpLocked) e.preventDefault();
                                setIsItemsMenuOpen(false);
                            }}
                            className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors group ${isOpLocked ? 'opacity-50 cursor-not-allowed' : 'text-foreground hover:bg-black/5 dark:hover:bg-white/5'}`}
                        >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isOpLocked ? 'bg-gray-500/10 text-gray-500' : 'bg-teal-500/10 text-teal-600 group-hover:bg-teal-500 group-hover:text-white'}`}>
                                {isOpLocked ? <Lock className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                            </div>
                            <div>
                                <div className="font-bold">{t('items_quick.new_item')}</div>
                                <div className="text-[10px] text-muted-foreground">{isOpLocked ? t('locked') : 'Create new item'}</div>
                            </div>
                        </Link>

                        {/* All Items */}
                        <Link
                            href="/items"
                            onClick={() => setIsItemsMenuOpen(false)}
                            className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-foreground hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors group"
                        >
                            <div className="w-8 h-8 rounded-lg bg-violet-500/10 text-violet-600 flex items-center justify-center group-hover:bg-violet-500 group-hover:text-white transition-colors">
                                <List className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="font-bold">{t('items_quick.all_items')}</div>
                                <div className="text-[10px] text-muted-foreground">View all items</div>
                            </div>
                        </Link>

                        <div className="h-px bg-border/50 dark:bg-white/10 my-1"></div>

                        {/* Import Items */}
                        <Link
                            href={isOpLocked ? "#" : "/items/import"}
                            onClick={(e) => {
                                if (isOpLocked) e.preventDefault();
                                setIsItemsMenuOpen(false);
                            }}
                            className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors group ${isOpLocked ? 'opacity-50 cursor-not-allowed' : 'text-amber-600 hover:bg-amber-500/10'}`}
                        >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isOpLocked ? 'bg-gray-500/10 text-gray-500' : 'bg-amber-500/10 text-amber-600 group-hover:bg-amber-500 group-hover:text-white'}`}>
                                {isOpLocked ? <Lock className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
                            </div>
                            <div>
                                <div className="font-bold">{t('items_quick.import')}</div>
                                <div className={`text-[10px] ${isOpLocked ? 'text-muted-foreground' : 'text-amber-500/70'}`}>
                                    {isOpLocked ? t('locked') : 'Bulk import'}
                                </div>
                            </div>
                        </Link>

                    </div>
                </div>
            )}
        </div>
    );

    const CustomersMenu = () => (
        <div className="relative" ref={customersMenuRef}>
            <button
                onClick={() => setIsCustomersMenuOpen(!isCustomersMenuOpen)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 border border-transparent ${isCustomersMenuOpen ? 'bg-primary/10 text-primary border-primary/20' : 'hover:bg-black/5 dark:hover:bg-white/5 text-muted-foreground hover:text-foreground'}`}
            >
                <Users className="w-5 h-5" />
                <span className="text-sm font-bold hidden sm:inline-block">{t('customers')}</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isCustomersMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isCustomersMenuOpen && (
                <div className={`absolute top-full mt-2 w-56 bg-background dark:bg-gray-900 rounded-xl shadow-xl border border-gray-700 dark:border-white/10 overflow-hidden animate-in fade-in zoom-in-95 duration-200 z-50 ${locale === 'ar' ? 'left-0' : 'right-0'}`}>
                    <div className="p-1">

                        {/* New Customer */}
                        <Link
                            href={isOpLocked ? "#" : "/customers/add"}
                            onClick={(e) => {
                                if (isOpLocked) e.preventDefault();
                                setIsCustomersMenuOpen(false);
                            }}
                            className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors group ${isOpLocked ? 'opacity-50 cursor-not-allowed' : 'text-foreground hover:bg-black/5 dark:hover:bg-white/5'}`}
                        >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isOpLocked ? 'bg-gray-500/10 text-gray-500' : 'bg-pink-500/10 text-pink-600 group-hover:bg-pink-500 group-hover:text-white'}`}>
                                {isOpLocked ? <Lock className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                            </div>
                            <div>
                                <div className="font-bold">{t('customers_quick.new_customer')}</div>
                                <div className="text-[10px] text-muted-foreground">
                                    {isOpLocked ? t('locked') : 'Add new customer'}
                                </div>
                            </div>
                        </Link>

                        {/* All Customers */}
                        <Link
                            href="/customers"
                            onClick={() => setIsCustomersMenuOpen(false)}
                            className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-foreground hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors group"
                        >
                            <div className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-600 flex items-center justify-center group-hover:bg-sky-500 group-hover:text-white transition-colors">
                                <Users className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="font-bold">{t('customers_quick.all_customers')}</div>
                                <div className="text-[10px] text-muted-foreground">View all customers</div>
                            </div>
                        </Link>

                    </div>
                </div>
            )}
        </div>
    );

    const SuppliersMenu = () => (
        <div className="relative" ref={suppliersMenuRef}>
            <button
                onClick={() => setIsSuppliersMenuOpen(!isSuppliersMenuOpen)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 border border-transparent ${isSuppliersMenuOpen ? 'bg-primary/10 text-primary border-primary/20' : 'hover:bg-black/5 dark:hover:bg-white/5 text-muted-foreground hover:text-foreground'}`}
            >
                <Factory className="w-5 h-5" />
                <span className="text-sm font-bold hidden sm:inline-block">{t('suppliers')}</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isSuppliersMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isSuppliersMenuOpen && (
                <div className={`absolute top-full mt-2 w-56 bg-background dark:bg-gray-900 rounded-xl shadow-xl border border-gray-700 dark:border-white/10 overflow-hidden animate-in fade-in zoom-in-95 duration-200 z-50 ${locale === 'ar' ? 'left-0' : 'right-0'}`}>
                    <div className="p-1">

                        {/* New Supplier */}
                        <Link
                            href={isOpLocked ? "#" : "/suppliers/add"}
                            onClick={(e) => {
                                if (isOpLocked) e.preventDefault();
                                setIsSuppliersMenuOpen(false);
                            }}
                            className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors group ${isOpLocked ? 'opacity-50 cursor-not-allowed' : 'text-foreground hover:bg-black/5 dark:hover:bg-white/5'}`}
                        >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isOpLocked ? 'bg-gray-500/10 text-gray-500' : 'bg-emerald-500/10 text-emerald-600 group-hover:bg-emerald-500 group-hover:text-white'}`}>
                                {isOpLocked ? <Lock className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                            </div>
                            <div>
                                <div className="font-bold">{t('suppliers_quick.new_supplier')}</div>
                                <div className="text-[10px] text-muted-foreground">
                                    {isOpLocked ? t('locked') : 'Add new supplier'}
                                </div>
                            </div>
                        </Link>

                        {/* All Suppliers */}
                        <Link
                            href="/suppliers"
                            onClick={() => setIsSuppliersMenuOpen(false)}
                            className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-foreground hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors group"
                        >
                            <div className="w-8 h-8 rounded-lg bg-fuchsia-500/10 text-fuchsia-600 flex items-center justify-center group-hover:bg-fuchsia-500 group-hover:text-white transition-colors">
                                <Factory className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="font-bold">{t('suppliers_quick.all_suppliers')}</div>
                                <div className="text-[10px] text-muted-foreground">View all suppliers</div>
                            </div>
                        </Link>

                    </div>
                </div>
            )}
        </div>
    );

    return (
        <div className="bg-background/60 dark:bg-black/40 backdrop-blur-xl border-b border-border/50 dark:border-white/10 px-6 py-3 sticky top-0 z-50 transition-colors duration-300 print:hidden">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-6">
                    {/* License Status */}
                    <div className="flex items-center gap-2">
                        <span className="text-xl">{license.icon}</span>
                        <span className={`text-sm font-medium ${license.color}`}>
                            {license.text}
                        </span>
                        {daysRemaining !== null && (
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full bg-secondary/80 ${daysColor}`}>
                                {daysRemaining > 0
                                    ? `${daysRemaining} ${t('day_unit')}`
                                    : t('expired_license')}
                            </span>
                        )}
                    </div>

                    {/* Connection Status */}
                    <div className={`flex items-center gap-2 ${locale === 'ar' ? 'border-r' : 'border-l'} border-border/50 dark:border-white/10 ${locale === 'ar' ? 'pr-6' : 'pl-6'}`}>
                        {isSyncing ? (
                            <>
                                <RefreshCw className="text-blue-500 animate-spin" />
                                <span className="text-sm text-blue-500 font-medium">{t('syncing')}</span>
                            </>
                        ) : isOnline ? (
                            <>
                                <Wifi className="text-green-500" />
                                <span className="text-sm text-green-500 font-medium">{t('online')}</span>
                            </>
                        ) : (
                            <>
                                <WifiOff className="text-muted-foreground" />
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

                <div className="flex items-center gap-2">
                    {/* Sales Menu */}
                    {(licenseStatus === 'ACTIVE' || licenseStatus === 'EXPIRED') && <SalesMenu />}

                    {/* Purchases Menu */}
                    {(licenseStatus === 'ACTIVE' || licenseStatus === 'EXPIRED') && <PurchasesMenu />}

                    {/* Items Menu */}
                    {(licenseStatus === 'ACTIVE' || licenseStatus === 'EXPIRED') && <ItemsMenu />}

                    {/* Customers Menu */}
                    {(licenseStatus === 'ACTIVE' || licenseStatus === 'EXPIRED') && <CustomersMenu />}

                    {/* Suppliers Menu */}
                    {(licenseStatus === 'ACTIVE' || licenseStatus === 'EXPIRED') && <SuppliersMenu />}

                    <div className={`h-6 w-px bg-border/50 dark:bg-white/10 mx-1`}></div>

                    {/* Language Toggle */}
                    <LanguageToggle />

                    {/* Theme Toggle */}
                    <ThemeToggle />

                    {/* Settings Button */}
                    <Link
                        href="/settings"
                        title={t('settings')}
                        className={`p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors ${(licenseStatus !== 'ACTIVE' && licenseStatus !== 'EXPIRED') ? 'pointer-events-none opacity-50' : ''}`}
                    >
                        <Settings className={(licenseStatus === 'ACTIVE' || licenseStatus === 'EXPIRED') ? 'text-muted-foreground hover:text-foreground' : 'text-muted-foreground/50'} />
                    </Link>

                    {/* Active User Display */}
                    {currentUser && (
                        <div className={`hidden lg:flex items-center gap-2 ${locale === 'ar' ? 'border-r' : 'border-l'} border-border/50 dark:border-white/10 ${locale === 'ar' ? 'pr-3 mr-1' : 'pl-3 ml-1'}`}>
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                                <Users className="w-4 h-4 text-primary" />
                            </div>
                            <div className="flex flex-col">
                                <span className="text-[10px] text-muted-foreground leading-tight uppercase font-bold tracking-wider">{t('logged_in_as')}</span>
                                <span className="text-xs font-bold text-foreground leading-tight truncate max-w-30">{currentUser.name}</span>
                            </div>
                        </div>
                    )}

                    {/* Logout Button */}
                    {currentUser && (
                        <button
                            onClick={() => setIsLogoutModalOpen(true)}
                            title={t('logout')}
                            className="p-2 hover:bg-red-500/10 text-muted-foreground hover:text-red-600 rounded-lg transition-colors group"
                            aria-label={t('logout')}
                        >
                            <LogOut className="w-5 h-5 transition-colors" />
                        </button>
                    )}
                </div>
            </div>

            {/* Logout Confirmation Modal */}
            {isLogoutModalOpen && mounted && createPortal(
                <div className="fixed inset-0 z-9999 flex items-center justify-center bg-black/40 backdrop-blur-md animate-in fade-in duration-200" style={{ left: 0, top: 0, right: 0, bottom: 0 }}>
                    <div className="bg-background dark:bg-gray-900 border border-border/50 dark:border-white/10 rounded-2xl p-6 shadow-2xl max-w-sm w-full mx-4 animate-in zoom-in-95 duration-200 relative">
                        <h3 className="text-xl font-bold text-foreground mb-2">{t('logout_confirm_title')}</h3>
                        <p className="text-sm text-muted-foreground mb-6">{t('logout_confirm_desc')}</p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setIsLogoutModalOpen(false)}
                                className="flex-1 py-2.5 rounded-xl border border-border/50 hover:bg-secondary/60 transition-colors font-medium text-foreground"
                            >
                                {t('cancel')}
                            </button>
                            <button
                                onClick={() => {
                                    setIsLogoutModalOpen(false);
                                    logout();
                                }}
                                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors font-bold shadow-lg shadow-red-500/20"
                            >
                                {t('logout_confirm_btn')}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
