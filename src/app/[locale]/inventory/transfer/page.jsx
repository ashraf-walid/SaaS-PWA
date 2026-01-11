// src/app/[locale]/inventory/transfer/page.jsx

'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { getLocations } from '@/app/core/services/location.service';
import { getItems } from '@/app/core/services/item.service';
import { transferStock, getItemStock } from '@/app/core/services/stock.service';
import ItemSearchSelect from '@/app/components/ItemSearchSelect';
import { useTranslations, useLocale } from 'next-intl';

export default function TransferPage() {
    const t = useTranslations('StockTransfer');
    const ct = useTranslations('Common');
    const locale = useLocale();

    const [locations, setLocations] = useState([]);
    const [items, setItems] = useState([]);
    const [selectedItem, setSelectedItem] = useState(null);
    const [itemStocks, setItemStocks] = useState([]);
    const [transferData, setTransferData] = useState({
        itemId: '',
        fromLocationId: '',
        toLocationId: '',
        quantity: 0,
        description: ''
    });
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const loadInitialData = async () => {
            const [locs, its] = await Promise.all([getLocations(), getItems(false)]);
            setLocations(locs);
            setItems(its);
        };
        loadInitialData();
    }, []);

    // Load stocks for the selected item across locations
    useEffect(() => {
        if (transferData.itemId) {
            getItemStock(transferData.itemId).then(setItemStocks);
            const item = items.find(i => i.id === transferData.itemId);
            setSelectedItem(item);
        } else {
            setItemStocks([]);
            setSelectedItem(null);
        }
    }, [transferData.itemId, items]);

    const handleTransfer = async (e) => {
        e.preventDefault();
        if (transferData.fromLocationId === transferData.toLocationId) {
            alert(t('same_location_error'));
            return;
        }

        setLoading(true);
        const result = await transferStock(transferData);
        setLoading(false);

        if (result.success) {
            alert(t('success_msg'));
            setTransferData({
                itemId: '',
                fromLocationId: '',
                toLocationId: '',
                quantity: 0,
                description: ''
            });
        } else {
            alert(result.errors.join('\n'));
        }
    };

    return (
        <DashboardLayout>
            <div className="max-w-4xl mx-auto space-y-6">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center text-primary shrink-0">
                        <Icons.Truck className="w-6 h-6" />
                    </div>
                    <div>
                        <h1 className="text-3xl font-bold text-foreground">{t('title')}</h1>
                        <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                    {/* Form Side */}
                    <div className="md:col-span-3">
                        <form onSubmit={handleTransfer} className="bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/5 p-8 rounded-2xl space-y-6 shadow-sm">
                            <div className="space-y-4">
                                <div>
                                    <label className={`block text-sm font-bold text-muted-foreground mb-2 ${locale === 'ar' ? 'mr-1' : 'ml-1'}`}>{t('item_label')}</label>
                                    <ItemSearchSelect
                                        items={items}
                                        value={transferData.itemId}
                                        onSelect={(id) => setTransferData({ ...transferData, itemId: id })}
                                        required={true}
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className={`block text-sm font-bold text-muted-foreground mb-2 ${locale === 'ar' ? 'mr-1' : 'ml-1'}`}>{t('from_location')}</label>
                                        <select
                                            value={transferData.fromLocationId}
                                            onChange={e => setTransferData({ ...transferData, fromLocationId: e.target.value })}
                                            className="w-full bg-background dark:bg-black/40 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary outline-none transition-colors font-medium"
                                            required
                                        >
                                            <option value="">{t('select_source')}</option>
                                            {locations.map(loc => (
                                                <option key={loc.id} value={loc.id}>{loc.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className={`block text-sm font-bold text-muted-foreground mb-2 ${locale === 'ar' ? 'mr-1' : 'ml-1'}`}>{t('to_location')}</label>
                                        <select
                                            value={transferData.toLocationId}
                                            onChange={e => setTransferData({ ...transferData, toLocationId: e.target.value })}
                                            className="w-full bg-background dark:bg-black/40 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary outline-none transition-colors font-medium"
                                            required
                                        >
                                            <option value="">{t('select_destination')}</option>
                                            {locations.map(loc => (
                                                <option key={loc.id} value={loc.id}>{loc.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div>
                                    <label className={`block text-sm font-bold text-muted-foreground mb-2 ${locale === 'ar' ? 'mr-1' : 'ml-1'}`}>{t('quantity_label')}</label>
                                    <div className="relative">
                                        <input
                                            type="number"
                                            step="any"
                                            min="1"
                                            required
                                            value={transferData.quantity || ''}
                                            onChange={e => setTransferData({ ...transferData, quantity: parseFloat(e.target.value) })}
                                            className={`w-full bg-background dark:bg-black/40 border border-border dark:border-white/10 rounded-xl py-3 ${locale === 'ar' ? 'pr-4 pl-12' : 'pl-4 pr-12'} text-foreground focus:border-primary outline-none transition-colors font-mono font-bold`}
                                            placeholder="0"
                                        />
                                        <span className={`absolute ${locale === 'ar' ? 'left-4' : 'right-4'} top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-xs uppercase`}>{selectedItem?.unit || ''}</span>
                                    </div>
                                </div>

                                <div>
                                    <label className={`block text-sm font-bold text-muted-foreground mb-2 ${locale === 'ar' ? 'mr-1' : 'ml-1'}`}>{t('notes_label')}</label>
                                    <textarea
                                        value={transferData.description}
                                        onChange={e => setTransferData({ ...transferData, description: e.target.value })}
                                        className="w-full bg-background dark:bg-black/40 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary outline-none min-h-25 transition-colors font-medium resize-none"
                                        placeholder={t('notes_placeholder')}
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className={`w-full py-4 bg-primary hover:bg-primary/90 text-white font-black rounded-xl shadow-lg shadow-primary/20 flex items-center justify-center gap-2 transition-all ${loading ? 'opacity-50 cursor-wait' : 'hover:scale-[1.01] active:scale-95'}`}
                            >
                                {loading ? (
                                    <>
                                        <Icons.RefreshCw className="w-5 h-5 animate-spin" />
                                        {t('processing')}
                                    </>
                                ) : (
                                    <>
                                        <Icons.Truck className="w-5 h-5" />
                                        {t('submit_btn')}
                                    </>
                                )}
                            </button>
                        </form>
                    </div>

                    {/* Stock View Side */}
                    <div className="md:col-span-2 space-y-6">
                        <div className="bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/10 p-6 rounded-2xl h-full shadow-sm">
                            <h3 className="text-lg font-bold text-foreground mb-6 border-b border-border/50 dark:border-white/5 pb-4 flex items-center gap-2">
                                <Icons.MapPin className="text-primary w-5 h-5" />
                                {t('current_stock')}
                            </h3>

                            {!transferData.itemId ? (
                                <div className="text-center py-20 bg-background/30 dark:bg-black/20 rounded-xl border border-dashed border-border/50">
                                    <Icons.Package className="w-10 h-10 text-muted-foreground/30 mx-auto mb-4" />
                                    <p className="text-muted-foreground text-sm font-medium px-4">{t('select_item_hint')}</p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {itemStocks.map(stock => (
                                        <div key={stock.locationId} className={`p-4 rounded-xl border transition-all ${transferData.fromLocationId === stock.locationId ? 'bg-primary/10 border-primary/30' : 'bg-background/40 dark:bg-black/20 border-border/50 dark:border-white/5'}`}>
                                            <div className="flex justify-between items-center gap-2">
                                                <span className="text-foreground dark:text-white font-bold text-sm truncate">{stock.locationName}</span>
                                                <span className={`text-lg font-black shrink-0 ${stock.quantity > 0 ? 'text-primary' : 'text-red-400'}`}>
                                                    {stock.quantity} <span className="text-[10px] text-muted-foreground font-bold uppercase">{selectedItem?.unit}</span>
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                    {itemStocks.length === 0 && (
                                        <div className="text-center py-10 bg-background/30 dark:bg-black/20 rounded-xl border border-dashed border-border/50">
                                            <p className="text-muted-foreground text-sm font-medium">{t('no_stock_found')}</p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}
