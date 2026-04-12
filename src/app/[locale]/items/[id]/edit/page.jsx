'use client';

import { useEffect, useState, use } from 'react';
import { updateItem, getItemById, getItems, getItemUsageStatus } from '@/app/core/services/item.service';
import { getSetting } from '@/app/core/services/settings.service';
import ItemSchema from '@/app/core/schemas/item.schema';
import { getCategories, getOrCreateCategoryByName } from '@/app/core/services/category.service';
import { getLocations } from '@/app/core/services/location.service';
import { useRouter } from '@/i18n/navigation';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { useTranslations, useLocale } from 'next-intl';
import { getRealIdFromUrl, ID_PATTERNS } from '@/app/utils/offlineId';
import { ITEM_UNITS } from '@/app/core/constants/units';
import ProtectedAction from '@/components/ProtectedAction';
import { useUser } from '@/app/contexts/UserContext';

export default function EditItemPage({ params }) {
    const t = useTranslations('EditItem');
    const locale = useLocale();
    const isRTL = locale === 'ar';
    const router = useRouter();
    const paramsValues = use(params);
    const itemId = getRealIdFromUrl(paramsValues, ID_PATTERNS.items);
    const { can } = useUser();

    const [formData, setFormData] = useState(null);
    const [categoryName, setCategoryName] = useState('');
    const [existingCategories, setExistingCategories] = useState([]);
    const [locations, setLocations] = useState([]);
    const [selectedLocationId, setSelectedLocationId] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState([]);
    const [usageStatus, setUsageStatus] = useState({
        isUsedInInvoices: false,
        isUsedInInventory: false,
        isLinkedToAccounting: false,
        isUsedAtAll: false
    });
    const [defaultMargin, setDefaultMargin] = useState(ItemSchema.profitMargin);

    useEffect(() => {
        const loadData = async () => {
            if (!itemId || itemId === 'OFFLINE_CACHE') {
                return;
            }
            setLoading(true);
            try {
                const [targetItem, allCats, allLocs, status] = await Promise.all([
                    getItemById(itemId),
                    getCategories(),
                    getLocations(),
                    getItemUsageStatus(itemId)
                ]);

                if (!targetItem) {
                    router.replace('/items');
                    return;
                }

                setUsageStatus(status);
                setExistingCategories(allCats);
                setLocations(allLocs);

                // Find default location or first available stock location
                const initialLocId = targetItem.stocks?.[0]?.locationId || allLocs[0]?.id || 'default';
                setSelectedLocationId(initialLocId);

                // Prepare form data with stock from the selected location
                const currentStock = targetItem.stocks?.find(s => s.locationId === initialLocId) || {};

                setFormData({
                    ...targetItem,
                    quantity: currentStock.quantity || 0,
                    costPrice: currentStock.costPrice || 0,
                    sellPrice: currentStock.sellPrice || 0,
                    minQuantity: currentStock.minQuantity || 0
                });

                // Find and set initial category name
                const currentCat = allCats.find(c => c.id === targetItem.categoryId);
                if (currentCat) setCategoryName(currentCat.name);

            } catch (err) {
                console.error("Load Error:", err);
            } finally {
                setLoading(false);
            }
        };

        const loadGlobalSettings = async () => {
            const margin = await getSetting('defaultProfitMargin', ItemSchema.profitMargin);
            setDefaultMargin(margin);
        };
        
        loadData();
        loadGlobalSettings();
    }, [itemId, router, defaultMargin]); // Added defaultMargin to dependency array

    // Handle location change: reload stock for specific location
    useEffect(() => {
        if (!formData || !selectedLocationId) return;

        const loadStockForLoc = async () => {
            const freshItemData = await getItemById(itemId, selectedLocationId);
            if (freshItemData && freshItemData.stock) {
                setFormData(prev => ({
                    ...prev,
                    quantity: freshItemData.stock.quantity,
                    costPrice: freshItemData.stock.costPrice,
                    sellPrice: freshItemData.stock.sellPrice,
                    minQuantity: freshItemData.stock.minQuantity
                }));
            } else {
                setFormData(prev => ({
                    ...prev,
                    quantity: 0,
                    costPrice: 0,
                    sellPrice: 0,
                    minQuantity: 0
                }));
            }
        };
        loadStockForLoc();
    }, [selectedLocationId]);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        let finalValue = value;

        if (type === 'number') {
            finalValue = value === '' ? 0 : parseFloat(value);
        } else if (type === 'checkbox') {
            finalValue = checked;
        }

        setFormData(prev => {
            const newState = {
                ...prev,
                [name]: finalValue
            };

            // Bidirectional Pricing Logic
            if (name === 'costPrice' || name === 'profitMargin') {
                const cost = parseFloat(name === 'costPrice' ? finalValue : prev.costPrice) || 0;
                const margin = parseFloat(name === 'profitMargin' ? finalValue : prev.profitMargin) || 0;
                
                if (cost > 0) {
                    newState.sellPrice = Math.round(cost * (1 + margin / 100) * 100) / 100;
                }
            } else if (name === 'sellPrice') {
                const sell = parseFloat(finalValue) || 0;
                const cost = parseFloat(prev.costPrice) || 0;
                
                if (cost > 0 && sell > 0) {
                    newState.profitMargin = Math.round(((sell / cost) - 1) * 100 * 100) / 100;
                }
            }

            return newState;
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setErrors([]);

        try {
            // ✅ Handle Category (Get ID for the name)
            const categoryObj = await getOrCreateCategoryByName(categoryName);
            if (!categoryObj) {
                setErrors([t('errors.invalid_category')]);
                setSaving(false);
                return;
            }

            const result = await updateItem(itemId, {
                ...formData,
                categoryId: categoryObj.id,
                locationId: selectedLocationId
            });

            if (!result.success) {
                setErrors(result.errors);
                setSaving(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
                return;
            }

            router.push('/items');
        } catch (err) {
            setErrors([t('errors.save_failed')]);
            setSaving(false);
        }
    };


    const handleDelete = async () => {
        if (!confirm(t('delete_confirm'))) return;

        setSaving(true);
        const { deleteItem } = await import('@/app/core/services/item.service');
        const result = await deleteItem(itemId);

        if (result.success) {
            router.push('/items');
        } else {
            setErrors(result.errors);
            setSaving(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    if (loading || itemId === 'OFFLINE_CACHE') {
        return (
            <DashboardLayout>
                <div className="p-8 flex items-center justify-center min-h-[400px] flex-col gap-4">
                    <Icons.RefreshCw className="w-10 h-10 text-primary animate-spin" />
                    <p className="text-muted-foreground">System is resolving offline data...</p>
                </div>
            </DashboardLayout>
        );
    }

    if (!formData) {
        return (
            <DashboardLayout>
                <div className="p-8 text-center space-y-4">
                    <p className="text-red-500 font-bold">{t('not_found')}</p>
                    <button onClick={() => router.back()} className="text-primary hover:underline">{t('back')}</button>
                </div>
            </DashboardLayout>
        );
    }

    return (
        <DashboardLayout>
            <div className="max-w-4xl mx-auto space-y-6 animate-fade-in" dir={isRTL ? 'rtl' : 'ltr'}>
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
                            <Icons.Edit className="w-8 h-8 text-primary" />
                            {t('title')}
                        </h1>
                        <p className="text-muted-foreground mt-1">{t('subtitle')}</p>
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={handleDelete}
                            disabled={saving}
                            className="p-2 hover:bg-red-500/10 rounded-full text-red-500 transition-colors disabled:opacity-50"
                            title={t('delete_title')}
                        >
                            <Icons.Trash className="w-6 h-6" />
                        </button>
                        <button
                            onClick={() => router.back()}
                            className="p-2 hover:bg-muted dark:hover:bg-white/5 rounded-full text-muted-foreground hover:text-foreground transition-colors"
                        >
                            <Icons.X className="w-6 h-6" />
                        </button>
                    </div>
                </div>

                {/* Error Alerts */}
                {errors.length > 0 && (
                    <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 space-y-2">
                        <div className="flex items-center gap-2 text-red-500 font-bold mb-1">
                            <Icons.X className="w-5 h-5" />
                            {t('errors.title')}
                        </div>
                        <ul className={`list-disc list-inside text-sm text-red-400/90 ${isRTL ? 'mr-4' : 'ml-4'}`}>
                            {errors.map((error, idx) => (
                                <li key={idx}>{error}</li>
                            ))}
                        </ul>
                    </div>
                )}

                {/* Usage Badge/Notice */}
                {usageStatus.isUsedAtAll && (
                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex items-start gap-4 animate-slide-up">
                        <Icons.AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                            <p className="text-sm font-bold text-amber-500">{t('usage_notice.title')}</p>
                            <p className="text-sm text-amber-400/90 leading-relaxed">
                                {usageStatus.isLinkedToAccounting 
                                    ? t('usage_notice.linked_accounting')
                                    : usageStatus.isUsedInInventory
                                    ? t('usage_notice.used_inventory')
                                    : t('usage_notice.used_invoice')}
                            </p>
                            <p className="text-xs text-muted-foreground italic">
                                {t('usage_notice.info')}
                            </p>
                        </div>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Main Info Section */}
                    <div className="glass-panel p-6 rounded-2xl space-y-6">
                        <h2 className="text-xl font-bold text-foreground border-b border-border/20 dark:border-white/5 pb-4">{t('sections.basic_info')}</h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className={`text-sm font-medium text-muted-foreground ${isRTL ? 'mr-1' : 'ml-1'}`}>{t('form.name_label')}</label>
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    placeholder={t('form.name_placeholder')}
                                    className="input-field"
                                    required
                                />
                            </div>

                            <div className="space-y-2">
                                <label className={`text-sm font-medium text-muted-foreground ${isRTL ? 'mr-1' : 'ml-1'}`}>{t('form.sku_label')}</label>
                                <input
                                    type="text"
                                    name="sku"
                                    value={formData.sku}
                                    onChange={handleChange}
                                    placeholder={t('form.sku_placeholder')}
                                    className="input-field font-mono"
                                    disabled={usageStatus.isUsedInInvoices || usageStatus.isUsedInInventory || usageStatus.isLinkedToAccounting}
                                />
                            </div>

                            <div className="space-y-2">
                                <label className={`text-sm font-medium text-muted-foreground ${isRTL ? 'mr-1' : 'ml-1'}`}>{t('form.category_label')}</label>
                                <div className="relative group">
                                    <input
                                        list="categories-list"
                                        name="categoryName"
                                        value={categoryName}
                                        onChange={(e) => setCategoryName(e.target.value)}
                                        placeholder={t('form.category_placeholder')}
                                        className="input-field"
                                        required
                                        disabled={usageStatus.isUsedInInvoices || usageStatus.isUsedInInventory || usageStatus.isLinkedToAccounting}
                                    />
                                    <datalist id="categories-list">
                                        {existingCategories.map(cat => (
                                            <option key={cat.id} value={cat.name} />
                                        ))}
                                    </datalist>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className={`text-sm font-medium text-muted-foreground ${isRTL ? 'mr-1' : 'ml-1'}`}>{t('form.unit_label')}</label>
                                <select
                                    name="unit"
                                    value={formData.unit}
                                    onChange={handleChange}
                                    className="input-field appearance-none"
                                    required
                                    disabled={usageStatus.isUsedInInvoices || usageStatus.isUsedInInventory || usageStatus.isLinkedToAccounting}
                                >
                                    {ITEM_UNITS.map((unit) => (
                                        <option key={unit.value} value={unit.value} className="bg-background dark:bg-gray-900">
                                            {t(unit.label)}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className={`text-sm font-medium text-muted-foreground ${isRTL ? 'mr-1' : 'ml-1'}`}>{t('form.description_label')}</label>
                            <textarea
                                name="description"
                                value={formData.description || ''}
                                onChange={handleChange}
                                rows="3"
                                placeholder={t('form.description_placeholder')}
                                className="input-field min-h-25 resize-none"
                            />
                        </div>
                    </div>

                    {/* Pricing & Stock Section */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="glass-panel p-6 rounded-2xl space-y-6">
                            <h2 className="text-xl font-bold text-foreground border-b border-border/20 dark:border-white/5 pb-4 flex items-center gap-2">
                                <Icons.CreditCard className="w-5 h-5 text-green-500 dark:text-green-400" />
                                {t('sections.pricing')}
                            </h2>

                            <div className="grid grid-cols-2 gap-4">
                                <ProtectedAction resource="items" action="view_cost">
                                    <div className="space-y-2">
                                        <label className={`text-sm font-medium text-muted-foreground ${isRTL ? 'mr-1' : 'ml-1'}`}>{t('form.cost_price_label')}</label>
                                        <input
                                            type="number"
                                            name="costPrice"
                                            value={formData.costPrice}
                                            onChange={handleChange}
                                            min="0"
                                            step="0.5"
                                            className="input-field font-mono"
                                            disabled={usageStatus.isUsedInInvoices || usageStatus.isLinkedToAccounting || !can('items', 'edit_cost')}
                                        />
                                    </div>
                                </ProtectedAction>
                                <div className="space-y-2">
                                    <label className={`text-sm font-medium text-muted-foreground ${isRTL ? 'mr-1' : 'ml-1'}`}>{t('form.sell_price_label')}</label>
                                    <input
                                        type="number"
                                        name="sellPrice"
                                        value={formData.sellPrice}
                                        onChange={handleChange}
                                        min="0"
                                        step="0.5"
                                        className="input-field font-mono"
                                    />
                                </div>
                                <ProtectedAction resource="items" action="view_cost">
                                    <div className="space-y-2">
                                        <label className={`text-sm font-medium text-muted-foreground ${isRTL ? 'mr-1' : 'ml-1'}`}>{t('form.profit_margin_label') || "Margine %"}</label>
                                        <div className="relative">
                                            <input
                                                type="number"
                                                name="profitMargin"
                                                value={formData.profitMargin !== undefined ? formData.profitMargin : defaultMargin}
                                                onChange={handleChange}
                                                step="0.5"
                                                className="input-field font-mono"
                                                disabled={!can('items', 'edit_cost')}
                                            />
                                            <span className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-muted-foreground text-sm opacity-50`}>%</span>
                                        </div>
                                    </div>
                                </ProtectedAction>
                            </div>
                        </div>

                        <div className="glass-panel p-6 rounded-2xl space-y-6">
                            <h2 className="text-xl font-bold text-foreground border-b border-border/20 dark:border-white/5 pb-4 flex items-center gap-2">
                                <Icons.Package className="w-5 h-5 text-primary" />
                                {t('sections.inventory')}
                            </h2>

                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <label className={`text-sm font-medium text-muted-foreground ${isRTL ? 'mr-1' : 'ml-1'}`}>{t('form.location_label')}</label>
                                    <select
                                        value={selectedLocationId}
                                        onChange={(e) => setSelectedLocationId(e.target.value)}
                                        className="input-field appearance-none"
                                        required
                                        disabled={usageStatus.isUsedInInvoices || usageStatus.isLinkedToAccounting}
                                    >
                                        {locations.map(loc => (
                                            <option key={loc.id} value={loc.id} className="bg-background dark:bg-gray-900">{loc.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className={`text-sm font-medium text-muted-foreground ${isRTL ? 'mr-1' : 'ml-1'}`}>{t('form.quantity_label')}</label>
                                        <input
                                            type="number"
                                            name="quantity"
                                            value={formData.quantity}
                                            onChange={handleChange}
                                            min="0"
                                            className="input-field font-mono"
                                            disabled={usageStatus.isUsedInInvoices || usageStatus.isLinkedToAccounting}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className={`text-sm font-medium text-muted-foreground ${isRTL ? 'mr-1' : 'ml-1'}`}>{t('form.min_quantity_label')}</label>
                                        <input
                                            type="number"
                                            name="minQuantity"
                                            value={formData.minQuantity}
                                            onChange={handleChange}
                                            min="0"
                                            className="input-field font-mono"
                                            disabled={usageStatus.isUsedInInvoices || usageStatus.isLinkedToAccounting}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Status Toggle */}
                    <div className="glass-panel p-6 rounded-2xl flex items-center justify-between">
                        <div>
                            <h3 className="text-lg font-bold text-foreground">{t('form.status_title')}</h3>
                            <p className="text-sm text-muted-foreground">{t('form.status_description')}</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                name="isActive"
                                className="sr-only peer"
                                checked={formData.isActive}
                                onChange={handleChange}
                            />
                            <div className={`w-14 h-7 bg-muted dark:bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 ${isRTL ? 'after:right-0.5' : 'after:left-0.5'} after:bg-white after:border-border dark:after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-primary shadow-lg`}></div>
                        </label>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-4 pt-4">
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex-1 bg-primary hover:bg-primary/90 text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-primary/20 flex items-center justify-center gap-2 group disabled:opacity-50"
                        >
                            {saving ? (
                                <div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                            ) : (
                                <>
                                    <Icons.Check className="w-6 h-6 transition-transform group-hover:scale-110" />
                                    {t('actions.save')}
                                </>
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={() => router.push('/items')}
                            className="px-8 bg-secondary/80 dark:bg-white/5 hover:bg-secondary dark:hover:bg-white/10 text-foreground dark:text-white font-bold py-4 rounded-xl transition-all border border-border/60 dark:border-white/10"
                        >
                            {t('actions.cancel')}
                        </button>
                    </div>
                </form>
            </div>
        </DashboardLayout>
    );
}
