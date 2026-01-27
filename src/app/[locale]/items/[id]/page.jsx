'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from '@/i18n/navigation';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { getItemById } from '@/app/core/services/item.service';
import { getItemStock, getStockMovements } from '@/app/core/services/stock.service';
import { getLocations } from '@/app/core/services/location.service';
import { useTranslations, useLocale } from 'next-intl';

export default function ItemDetailsPage({ params }) {
    const t = useTranslations('ItemDetails');
    const locale = useLocale();
    const isRTL = locale === 'ar';
    const { id } = use(params);
    const router = useRouter();
    const [item, setItem] = useState(null);
    const [stocks, setStocks] = useState([]);
    const [movements, setMovements] = useState([]);
    const [allLocations, setAllLocations] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadItemData = async () => {
            const [itemData, stockData, moveData, locationsData] = await Promise.all([
                getItemById(id),
                getItemStock(id),
                getStockMovements(id),
                getLocations()
            ]);

            setItem(itemData);
            setStocks(stockData);
            setMovements(moveData.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
            setAllLocations(locationsData);
            setLoading(false);
        };
        loadItemData();
    }, [id]);

    if (loading) return <DashboardLayout><p className="text-foreground">{t('loading')}</p></DashboardLayout>;
    if (!item) return <DashboardLayout><p className="text-foreground">{t('not_found')}</p></DashboardLayout>;

    const getMovementTypeLabel = (type) => {
        const types = {
            'SALE': t('ledger.types.SALE'),
            'PURCHASE': t('ledger.types.PURCHASE'),
            'TRANSFER': t('ledger.types.TRANSFER'),
            'ADJUSTMENT': t('ledger.types.ADJUSTMENT'),
            'RETURN': t('ledger.types.RETURN')
        };
        return types[type] || type;
    };

    return (
        <DashboardLayout>
            <div className="space-y-8" dir={isRTL ? 'rtl' : 'ltr'}>
                {/* Back Button */}
                <button onClick={() => router.back()} className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
                    {isRTL ? <Icons.ArrowRight className="w-5 h-5" /> : <Icons.ArrowLeft className="w-5 h-5" />}
                    {t('back_to_items')}
                </button>

                {/* Header Information */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 p-8 rounded-3xl">
                    <div className="flex items-center gap-6">
                        <div className="w-20 h-20 bg-primary/20 rounded-2xl flex items-center justify-center text-primary">
                            <Icons.Package className="w-10 h-10" />
                        </div>
                        <div>
                            <h1 className="text-4xl font-bold text-foreground mb-2">{item.name}</h1>
                            <div className="flex gap-4">
                                <span className="text-muted-foreground font-mono">SKU: {item.sku}</span>
                                <span className="text-primary font-bold">● {item.unit}</span>
                            </div>
                            {item.description && (
                                <p className="mt-4 text-muted-foreground text-sm leading-relaxed max-w-2xl bg-background/40 p-3 rounded-xl border border-border/20 italic">
                                    {item.description}
                                </p>
                            )}
                        </div>
                    </div>
                    <div className={`text-left w-full md:w-auto ${isRTL ? 'md:text-left' : 'md:text-right'}`}>
                        <p className={`text-sm text-muted-foreground mb-1 ${isRTL ? 'text-left' : 'text-right'}`}>{t('total_stock')}</p>
                        <p className={`text-5xl font-black text-foreground ${isRTL ? 'text-left' : 'text-right'}`}>
                            {stocks.reduce((acc, s) => acc + (parseFloat(s.quantity) || 0), 0)}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left: Stock per Location */}
                    <div className="lg:col-span-1 space-y-6">
                        <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 p-6 rounded-2xl">
                            <h3 className="text-lg font-bold text-foreground mb-6 flex items-center gap-2">
                                <Icons.MapPin className="w-5 h-5 text-primary" />
                                {t('warehouse_availability')}
                            </h3>
                            <div className="space-y-4">
                                {stocks.map(stock => (
                                    <div key={stock.locationId} className="flex justify-between items-center p-4 bg-background/50 dark:bg-black/20 rounded-xl border border-border/20 dark:border-white/5">
                                        <span className="text-foreground/80">{stock.locationName}</span>
                                        <span className="text-xl font-bold text-foreground">{stock.quantity}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Prices Side Info */}
                        <div className="bg-linear-to-br from-primary/10 to-transparent border border-primary/20 p-6 rounded-2xl">
                            <h3 className="text-lg font-bold text-foreground mb-4">{t('pricing_details')}</h3>
                            <div className="space-y-4">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">{t('cost_price_avg')}</span>
                                    <span className="text-foreground font-bold">{item.stocks?.[0]?.costPrice || 0} EGP</span>
                                </div>
                                <div className="flex justify-between border-t border-border/30 dark:border-white/5 pt-4">
                                    <span className="text-muted-foreground">{t('sell_price')}</span>
                                    <span className="text-foreground font-bold text-xl">{item.sellPrice || 0} EGP</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right: Movement Ledger */}
                    <div className="lg:col-span-2">
                        <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl overflow-hidden">
                            <div className="p-6 border-b border-border/50 dark:border-white/10 flex justify-between items-center bg-secondary/80 dark:bg-black/40">
                                <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                                    <Icons.Clock className="w-5 h-5 text-primary" />
                                    {t('ledger.title')}
                                </h3>
                                <span className="text-xs text-muted-foreground uppercase tracking-widest font-bold hidden sm:inline-block">{t('ledger.subtitle')}</span>
                            </div>
                            <div className="max-h-150 overflow-y-auto">
                                <table className={`w-full ${isRTL ? 'text-right' : 'text-left'}`}>
                                    <thead className="text-xs text-muted-foreground sticky top-0 bg-secondary dark:bg-gray-900 border-b border-border/50 dark:border-white/5">
                                        <tr>
                                            <th className="px-6 py-4">{t('ledger.date')}</th>
                                            <th className="px-6 py-4">{t('ledger.type')}</th>
                                            <th className="px-6 py-4">{t('ledger.route')}</th>
                                            <th className={`px-6 py-4 ${isRTL ? 'text-left' : 'text-right'}`}>{t('ledger.quantity')}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/50 dark:divide-white/5">
                                        {movements.map(move => (
                                            <tr key={move.id} className="hover:bg-secondary/40 dark:hover:bg-white/5 transition-colors">
                                                <td className="px-6 py-4 text-xs text-muted-foreground font-mono" dir="ltr">
                                                    {new Date(move.createdAt).toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-US')}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`px-2 py-1 rounded text-xs font-bold ${move.type === 'SALE' ? 'bg-red-500/10 text-red-400' :
                                                        move.type === 'PURCHASE' ? 'bg-green-500/10 text-green-400' :
                                                            move.type === 'TRANSFER' ? 'bg-blue-500/10 text-blue-400' :
                                                                'bg-muted text-muted-foreground font-medium'
                                                        }`}>
                                                        {getMovementTypeLabel(move.type)}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-sm text-foreground/90">
                                                    <div className="flex items-center gap-2">
                                                        <span>{move.fromLocationId ? allLocations.find(l => l.id === move.fromLocationId)?.name || t('ledger.warehouse') : '---'}</span>
                                                        {isRTL ? <Icons.ArrowLeft className="w-3 h-3 text-muted-foreground/30" /> : <Icons.ArrowRight className="w-3 h-3 text-muted-foreground/30" />}
                                                        <span>{move.toLocationId ? allLocations.find(l => l.id === move.toLocationId)?.name || t('ledger.warehouse') : '---'}</span>
                                                    </div>
                                                    <p className="text-[10px] text-muted-foreground mt-1">{move.description}</p>
                                                </td>
                                                <td className={`px-6 py-4 font-bold ${isRTL ? 'text-left' : 'text-right'} ${move.type === 'SALE' ? 'text-red-400' : 'text-green-400'}`} dir="ltr">
                                                    {move.type === 'SALE' ? '-' : '+'}{move.quantity}
                                                </td>
                                            </tr>
                                        ))}
                                        {movements.length === 0 && (
                                            <tr>
                                                <td colSpan="4" className="px-6 py-20 text-center text-muted-foreground italic">{t('ledger.no_movements')}</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}
