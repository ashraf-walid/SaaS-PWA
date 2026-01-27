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
    const isRTL = locale === 'ar';

    const [locations, setLocations] = useState([]);
    const [items, setItems] = useState([]);
    const [allStocks, setAllStocks] = useState({}); // Cache for stocks: { itemId: [stocks] }

    // Header Data
    const [fromLocationId, setFromLocationId] = useState('');
    const [toLocationId, setToLocationId] = useState('');
    const [description, setDescription] = useState('');

    // Items List
    const [selectedItems, setSelectedItems] = useState([]);

    // Current Adding Item
    const [tempItem, setTempItem] = useState({
        itemId: '',
        quantity: 0,
        unit: '',
        name: ''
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

    // Load stocks for the temp item
    useEffect(() => {
        if (tempItem.itemId && !allStocks[tempItem.itemId]) {
            getItemStock(tempItem.itemId).then(stocks => {
                setAllStocks(prev => ({ ...prev, [tempItem.itemId]: stocks }));
            });
        }
    }, [tempItem.itemId, allStocks]);

    const handleAddItem = () => {
        if (!tempItem.itemId || tempItem.quantity <= 0) return;

        // Re-check stock in UI before adding
        const sourceStock = allStocks[tempItem.itemId]?.find(s => s.locationId === fromLocationId);
        const availableQty = sourceStock ? (parseFloat(sourceStock.quantity) || 0) : 0;

        // Check if item already exists in list
        const existingIndex = selectedItems.findIndex(i => i.itemId === tempItem.itemId);
        const totalRequested = (existingIndex >= 0 ? selectedItems[existingIndex].quantity : 0) + tempItem.quantity;

        if (totalRequested > availableQty) {
            alert(t('insufficient_stock_error') || `الكمية غير متوفرة (المتوفر: ${availableQty})`);
            return;
        }

        if (existingIndex >= 0) {
            const newList = [...selectedItems];
            newList[existingIndex].quantity = totalRequested;
            setSelectedItems(newList);
        } else {
            setSelectedItems([...selectedItems, { ...tempItem }]);
        }

        setTempItem({ itemId: '', quantity: 0, unit: '', name: '' });
    };

    const removeItem = (id) => {
        setSelectedItems(selectedItems.filter(i => i.itemId !== id));
    };

    const handleTransfer = async () => {
        if (!fromLocationId || !toLocationId) {
            alert(t('select_locations_error') || "يرجى اختيار المخازن");
            return;
        }
        if (fromLocationId === toLocationId) {
            alert(t('same_location_error'));
            return;
        }
        if (selectedItems.length === 0) {
            alert(t('no_items_error') || "يرجى إضافة أصناف للتحويل");
            return;
        }

        setLoading(true);
        const result = await transferStock({
            fromLocationId,
            toLocationId,
            description,
            items: selectedItems.map(i => ({ itemId: i.itemId, quantity: i.quantity }))
        });
        setLoading(false);

        if (result.success) {
            alert(t('success_msg'));
            setSelectedItems([]);
            setDescription('');
            setAllStocks({}); // Refresh stocks
        } else {
            alert(result.errors.join('\n'));
        }
    };

    const currentItemStock = tempItem.itemId ? (allStocks[tempItem.itemId]?.find(s => s.locationId === fromLocationId)?.quantity || 0) : 0;

    return (
        <DashboardLayout>
            <div className={`max-w-6xl mx-auto space-y-6 ${isRTL ? 'rtl' : 'ltr'}`}>
                {/* Header */}
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center text-primary shrink-0">
                        <Icons.Truck className="w-6 h-6" />
                    </div>
                    <div>
                        <h1 className="text-3xl font-bold text-foreground">{t('title')}</h1>
                        <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left: General Info & List (Col 2) */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Locations Selector */}
                        <div className="bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/5 p-6 rounded-2xl grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-bold text-muted-foreground mb-2">{t('from_location')}</label>
                                <select
                                    value={fromLocationId}
                                    onChange={e => {
                                        setFromLocationId(e.target.value);
                                        setSelectedItems([]); // Reset items if source changes to avoid stock issues
                                    }}
                                    className="w-full bg-background dark:bg-black/40 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary outline-none transition-colors"
                                >
                                    <option value="">{t('select_source')}</option>
                                    {locations.map(loc => (
                                        <option key={loc.id} value={loc.id}>{loc.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-muted-foreground mb-2">{t('to_location')}</label>
                                <select
                                    value={toLocationId}
                                    onChange={e => setToLocationId(e.target.value)}
                                    className="w-full bg-background dark:bg-black/40 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary outline-none transition-colors"
                                >
                                    <option value="">{t('select_destination')}</option>
                                    {locations.map(loc => (
                                        <option key={loc.id} value={loc.id}>{loc.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Items Table */}
                        <div className="bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/5 rounded-2xl overflow-hidden shadow-sm">
                            <table className="w-full text-sm">
                                <thead className="bg-secondary/50 dark:bg-white/5 text-muted-foreground">
                                    <tr>
                                        <th className={`px-6 py-4 font-bold ${isRTL ? 'text-right' : 'text-left'}`}>{t('item_label')}</th>
                                        <th className="px-6 py-4 font-bold text-center">{t('quantity_label')}</th>
                                        <th className="px-6 py-4 font-bold text-center w-20"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/30 dark:divide-white/5">
                                    {selectedItems.map((item) => (
                                        <tr key={item.itemId} className="hover:bg-primary/5 transition-colors">
                                            <td className="px-6 py-4 text-foreground font-medium">
                                                {item.name}
                                                <span className="block text-[10px] text-muted-foreground mt-0.5">ID: {item.itemId.slice(0, 8)}...</span>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <span className="bg-background/50 px-3 py-1 rounded-lg border border-border/30 font-mono font-bold">
                                                    {item.quantity} {item.unit}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-center text-red-400 hover:text-red-500 cursor-pointer" onClick={() => removeItem(item.itemId)}>
                                                <Icons.Trash2 className="w-5 h-5 mx-auto" />
                                            </td>
                                        </tr>
                                    ))}
                                    {selectedItems.length === 0 && (
                                        <tr>
                                            <td colSpan="3" className="px-6 py-12 text-center text-muted-foreground italic">
                                                {isRTL ? "لم يتم إضافة أي أصناف بعد" : "No items added yet"}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Description */}
                        <div className="bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/5 p-6 rounded-2xl">
                            <label className="block text-sm font-bold text-muted-foreground mb-2">{t('notes_label')}</label>
                            <textarea
                                value={description}
                                onChange={e => setDescription(e.target.value)}
                                className="w-full bg-background dark:bg-black/40 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary outline-none min-h-20 transition-colors font-medium resize-none"
                                placeholder={t('notes_placeholder')}
                            />
                        </div>

                        {/* Submit */}
                        <button
                            onClick={handleTransfer}
                            disabled={loading || selectedItems.length === 0}
                            className={`w-full py-4 bg-primary hover:bg-primary/90 text-white font-black rounded-xl shadow-lg shadow-primary/20 flex items-center justify-center gap-3 transition-all ${loading || selectedItems.length === 0 ? 'opacity-50 cursor-not-allowed' : 'hover:scale-[1.01] active:scale-95'}`}
                        >
                            {loading ? <Icons.RefreshCw className="animate-spin w-6 h-6" /> : <Icons.Truck className="w-6 h-6" />}
                            {loading ? t('processing') : t('submit_btn')}
                        </button>
                    </div>

                    {/* Right: Add Item Sidebar */}
                    <div className="space-y-6">
                        <div className="bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/5 p-6 rounded-2xl shadow-sm sticky top-6">
                            <h3 className="text-lg font-bold text-foreground mb-6 flex items-center gap-2">
                                <Icons.PlusCircle className="text-primary w-5 h-5" />
                                {isRTL ? "إضافة صنف للتحويل" : "Add Item to Transfer"}
                            </h3>

                            <div className="space-y-5">
                                <div>
                                    <label className="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">{t('item_label')}</label>
                                    <ItemSearchSelect
                                        items={items}
                                        value={tempItem.itemId}
                                        onSelect={(id) => {
                                            const it = items.find(i => i.id === id);
                                            setTempItem({ ...tempItem, itemId: id, name: it?.name, unit: it?.unit });
                                        }}
                                    />
                                </div>

                                {tempItem.itemId && (
                                    <div className="bg-primary/5 p-4 rounded-xl border border-primary/10">
                                        <div className="flex justify-between items-center">
                                            <span className="text-xs text-muted-foreground">{t('current_stock')}</span>
                                            <span className={`font-black ${currentItemStock > 0 ? 'text-primary' : 'text-red-400'}`}>
                                                {currentItemStock} {tempItem.unit}
                                            </span>
                                        </div>
                                    </div>
                                )}

                                <div>
                                    <label className="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">{t('quantity_label')}</label>
                                    <div className="relative">
                                        <input
                                            type="number"
                                            step="any"
                                            min="0"
                                            value={tempItem.quantity || ''}
                                            onChange={e => setTempItem({ ...tempItem, quantity: parseFloat(e.target.value) || 0 })}
                                            className="w-full bg-background dark:bg-black/40 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary outline-none font-bold"
                                            placeholder="0"
                                        />
                                        <span className={`absolute ${isRTL ? 'left-4' : 'right-4'} top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground font-black uppercase`}>{tempItem.unit}</span>
                                    </div>
                                </div>

                                <button
                                    onClick={handleAddItem}
                                    disabled={!tempItem.itemId || tempItem.quantity <= 0 || !fromLocationId}
                                    className="w-full py-3 bg-secondary hover:bg-secondary/80 dark:bg-white/10 dark:hover:bg-white/20 text-foreground font-bold rounded-xl border border-border/50 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                                >
                                    <Icons.Plus className="w-4 h-4" />
                                    {isRTL ? "إضافة للقائمة" : "Add to List"}
                                </button>

                                {!fromLocationId && (
                                    <p className="text-[10px] text-red-400 text-center font-bold">
                                        {isRTL ? "يرجى اختيار مخزن المصدر أولاً" : "Select source warehouse first"}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}
