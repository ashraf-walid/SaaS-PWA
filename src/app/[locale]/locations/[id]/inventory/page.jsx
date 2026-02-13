'use client';

import { useState, useEffect, use } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { getLocationStock } from '@/app/core/services/stock.service';
import { getAllLocations } from '@/app/core/services/location.service';
import { getCategories } from '@/app/core/services/category.service';
import { useRouter, Link } from '@/i18n/navigation';
import { useTranslations, useLocale } from 'next-intl';

import { useParams } from 'next/navigation';

export default function LocationInventoryPage({ params: paramsPromise }) {
    const t = useTranslations('Inventory');
    const ct = useTranslations('Common');
    const locale = useLocale();

    const paramsValues = use(paramsPromise);
    const clientParams = useParams();
    const id = (paramsValues?.id === 'OFFLINE_CACHE' || !paramsValues?.id)
        ? (clientParams?.id || paramsValues?.id)
        : paramsValues.id;
    const locationId = id;
    const router = useRouter();

    const [location, setLocation] = useState(null);
    const [stocks, setStocks] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterCategory, setFilterCategory] = useState('all');

    useEffect(() => {
        loadData();
    }, [locationId]);

    const loadData = async () => {
        if (!locationId || locationId === 'OFFLINE_CACHE') {
            return;
        }
        setLoading(true);
        try {
            const [locations, stocksData, catsData] = await Promise.all([
                getAllLocations(),
                getLocationStock(locationId),
                getCategories()
            ]);

            const currentLoc = locations.find(l => l.id === locationId);
            if (!currentLoc) {
                router.replace('/locations');
                return;
            }

            setLocation(currentLoc);
            setStocks(stocksData);
            setCategories(catsData);
        } catch (error) {
            console.error("Failed to load inventory:", error);
        } finally {
            setLoading(false);
        }
    };

    const filteredStocks = stocks.filter(stock => {
        const matchesSearch = stock.itemName.toLowerCase().includes(searchQuery.toLowerCase()) ||
            stock.itemSku.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesCategory = filterCategory === 'all' || stock.itemCategoryId === filterCategory;
        return matchesSearch && matchesCategory;
    });

    const getStockStatus = (stock) => {
        if (stock.quantity <= 0) return { text: t('status_out'), color: 'text-red-400', bgColor: 'bg-red-500/10' };
        if (stock.quantity <= (stock.minQuantity || 0)) return { text: t('status_low'), color: 'text-yellow-400', bgColor: 'bg-yellow-500/10' };
        return { text: t('status_ok'), color: 'text-green-400', bgColor: 'bg-green-500/10' };
    };

    if (loading || locationId === 'OFFLINE_CACHE') {
        return (
            <DashboardLayout>
                <div className="flex items-center justify-center min-h-[400px] flex-col gap-4">
                    <Icons.RefreshCw className="w-8 h-8 text-primary animate-spin" />
                    <p className="text-muted-foreground">System is resolving offline data...</p>
                </div>
            </DashboardLayout>
        );
    }

    if (!location) {
        return (
            <DashboardLayout>
                <div className="p-8 text-center space-y-4">
                    <p className="text-red-500 font-bold">{t('not_found')}</p>
                    <button onClick={() => router.back()} className="text-primary hover:underline">{ct('back')}</button>
                </div>
            </DashboardLayout>
        );
    }

    return (
        <DashboardLayout>
            <div className="space-y-6" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <Link href="/locations" className="p-2 bg-secondary/80 dark:bg-white/5 hover:bg-secondary dark:hover:bg-white/10 rounded-lg transition-colors border border-border/60 dark:border-transparent">
                            {locale === 'ar' ? (
                                <Icons.ArrowRight className="w-5 h-5 text-muted-foreground" />
                            ) : (
                                <Icons.ArrowLeft className="w-5 h-5 text-muted-foreground" />
                            )}
                        </Link>
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <span className="text-primary text-xl">
                                    {location.type === 'STORE' ? '🏪' : '🏗️'}
                                </span>
                                <h1 className="text-2xl font-bold text-foreground">
                                    {t('title')}: {location.name}
                                </h1>
                            </div>
                            <p className="text-sm text-muted-foreground">{t('subtitle')}: {stocks.length}</p>
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <button
                            onClick={loadData}
                            className="p-3 bg-secondary/80 dark:bg-white/5 hover:bg-secondary dark:hover:bg-white/10 text-muted-foreground hover:text-foreground rounded-xl transition-all border border-border/60 dark:border-transparent"
                            title={ct('loading')}
                        >
                            <Icons.RefreshCw className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Filters */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 p-4 rounded-2xl">
                    <div className="relative">
                        <Icons.Search className={`absolute ${locale === 'ar' ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5`} />
                        <input
                            type="text"
                            placeholder={t('search_placeholder')}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className={`input-field ${locale === 'ar' ? 'pr-10' : 'pl-10'}`}
                        />
                    </div>
                    <select
                        value={filterCategory}
                        onChange={(e) => setFilterCategory(e.target.value)}
                        className="input-field"
                    >
                        <option value="all" className="bg-background dark:bg-gray-900">{t('all_categories')}</option>
                        {categories.map(cat => (
                            <option key={cat.id} value={cat.id} className="bg-background dark:bg-gray-900">
                                {cat.name} ({cat.itemCount || 0})
                            </option>
                        ))}
                    </select>
                </div>

                {/* Table */}
                <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl overflow-hidden shadow-2xl">
                    <div className="overflow-x-auto">
                        <table className={`w-full ${locale === 'ar' ? 'text-right' : 'text-left'} border-collapse`}>
                            <thead>
                                <tr className="bg-secondary/50 dark:bg-white/5 border-b border-border/50 dark:border-white/10">
                                    <th className="px-6 py-4 text-muted-foreground font-bold">{t('table_item')}</th>
                                    <th className="px-6 py-4 text-muted-foreground font-bold">{t('table_sku')}</th>
                                    <th className="px-6 py-4 text-muted-foreground font-bold">{t('table_qty')}</th>
                                    <th className="px-6 py-4 text-muted-foreground font-bold">{t('table_price')}</th>
                                    <th className="px-6 py-4 text-muted-foreground font-bold">{t('table_status')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50 dark:divide-white/5">
                                {filteredStocks.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="px-6 py-12 text-center text-muted-foreground italic">
                                            {t('no_results')}
                                        </td>
                                    </tr>
                                ) : (
                                    filteredStocks.map(stock => {
                                        const status = getStockStatus(stock);
                                        return (
                                            <tr key={stock.id} className="hover:bg-secondary/40 dark:hover:bg-white/5 transition-colors group">
                                                <td className="px-6 py-4">
                                                    <Link
                                                        href={`/items/${stock.itemId}`}
                                                        className="font-bold text-foreground hover:text-primary transition-colors block"
                                                    >
                                                        {stock.itemName}
                                                    </Link>
                                                </td>
                                                <td className="px-6 py-4 text-muted-foreground font-mono text-sm uppercase">
                                                    {stock.itemSku}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`text-lg font-bold ${status.color}`}>
                                                        {stock.quantity}
                                                    </span>
                                                    <span className={`text-xs text-muted-foreground ${locale === 'ar' ? 'mr-1' : 'ml-1'}`}>{stock.itemUnit}</span>
                                                </td>
                                                <td className="px-6 py-4 text-foreground font-bold">
                                                    {stock.sellPrice?.toLocaleString()} <small className="text-muted-foreground font-normal">{ct('currency_egp')}</small>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${status.bgColor} ${status.color}`}>
                                                        {status.text}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}
