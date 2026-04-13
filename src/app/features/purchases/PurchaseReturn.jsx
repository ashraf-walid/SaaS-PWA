// src/app/features/purchases/PurchaseReturn.jsx

'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useSearchParams } from 'next/navigation';
import { RefreshCw, CornerUpRight, Search, Users, Package, X, Check, Wallet } from '../../../components/Icons';
import { addPurchaseReturn, getPurchaseReturnsByPurchaseId } from "@/app/core/services/purchaseReturn.service";
import { getPurchaseById, getPurchases } from "@/app/core/services/purchase.service";
import { getSuppliers } from "@/app/core/services/supplier.service";
import { getItems } from "@/app/core/services/item.service";
import { getLocations } from "@/app/core/services/location.service";
import { getStock } from "@/app/core/services/stock.service";
import { useTranslations, useLocale } from 'next-intl';
import { useUser } from '@/app/contexts/UserContext';

export default function PurchaseReturn() {
    const t = useTranslations('Purchases');
    const ct = useTranslations('Common');
    const locale = useLocale();
    const router = useRouter();
    const { currentUser } = useUser();
    const searchParams = useSearchParams();
    const preSelectedPurchaseId = searchParams.get('purchaseId');

    const [suppliers, setSuppliers] = useState([]);
    const [availableItems, setAvailableItems] = useState([]);
    const [locations, setLocations] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState([]);
    const [searchInvoice, setSearchInvoice] = useState('');

    const [formData, setFormData] = useState({
        purchaseId: '',
        supplierId: '',
        supplierName: '',
        locationId: 'default',
        returnNumber: `PR-${Math.floor(100000 + Math.random() * 900000)}`,
        returnDate: new Date().toISOString().split('T')[0],
        items: [],
        discount: 0,
        tax: 0,
        refundedAmount: 0,
        notes: ''
    });

    useEffect(() => {
        const fetchData = async () => {
            setIsLoading(true);
            setErrors([]);
            try {
                const [suppliersData, itemsData, locationsData] = await Promise.all([
                    getSuppliers(),
                    getItems(false),
                    getLocations()
                ]);

                const activeSuppliers = suppliersData.filter(s => s.isActive);
                setSuppliers(activeSuppliers);
                setLocations(locationsData);

                const locId = locationsData.length > 0 ? locationsData[0].id : 'default';

                setFormData(prev => ({
                    ...prev,
                    locationId: locId
                }));

                setAvailableItems(itemsData.filter(i => i.isActive));

                // If we have a pre-selected purchase ID, load it after basic data is ready
                if (preSelectedPurchaseId) {
                    console.log("Loading pre-selected purchase:", preSelectedPurchaseId);
                    await loadPurchase(preSelectedPurchaseId, activeSuppliers);
                }

            } catch (error) {
                console.error("Fetch Error:", error);
                setErrors([t('errors.load_data')]);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [preSelectedPurchaseId, locale]);

    const loadPurchase = async (purchaseId, suppliersList = null) => {
        if (!purchaseId) return;

        try {
            const [purchase, previousReturns] = await Promise.all([
                getPurchaseById(purchaseId),
                getPurchaseReturnsByPurchaseId(purchaseId)
            ]);

            if (purchase) {
                let foundSupplier = (suppliersList || suppliers).find(s => s.id === purchase.supplierId);

                // Fallback 1: If not in current list (maybe inactive), try fetching directly
                if (!foundSupplier && purchase.supplierId) {
                    try {
                        const { getSupplierById } = await import("@/app/core/services/supplier.service");
                        foundSupplier = await getSupplierById(purchase.supplierId);
                    } catch (err) {
                        console.error("Error fetching supplier by ID:", err);
                    }
                }

                // Fallback 2: Robust name resolution
                let supplierNameLabel = '';
                if (foundSupplier) {
                    supplierNameLabel = foundSupplier.companyName || foundSupplier.name;
                }

                // If still no label or it's generic, use stored name if valid
                const isGeneric = (name) => !name || name === t('supplier') || name === '(المورد)';

                if (isGeneric(supplierNameLabel)) {
                    if (!isGeneric(purchase.supplierName)) {
                        supplierNameLabel = purchase.supplierName;
                    } else {
                        supplierNameLabel = t('supplier');
                    }
                }

                const returnedMap = {};
                if (Array.isArray(previousReturns)) {
                    previousReturns.forEach(ret => {
                        if (ret && ret.items) {
                            ret.items.forEach(item => {
                                returnedMap[item.itemId] = (returnedMap[item.itemId] || 0) + (parseFloat(item.quantity) || 0);
                            });
                        }
                    });
                }

                const returnableItems = (purchase.items || []).map(item => {
                    const alreadyReturned = returnedMap[item.itemId] || 0;
                    const remainingQty = Math.max(0, item.quantity - alreadyReturned);

                    return {
                        ...item,
                        maxReturnQty: remainingQty,
                        maxReturnPrice: item.purchasePrice,
                        quantity: remainingQty > 0 ? (remainingQty < 1 ? remainingQty : 1) : 0,
                        unitPrice: item.purchasePrice,
                        originalQuantity: item.quantity,
                        alreadyReturned,
                        total: (remainingQty > 0 ? (remainingQty < 1 ? remainingQty * item.purchasePrice : item.purchasePrice) : 0)
                    };
                }).filter(item => item.maxReturnQty > 0);

                if (returnableItems.length === 0) {
                    setErrors([t('errors.already_returned')]);
                    setFormData(prev => ({ ...prev, purchaseId: '', items: [] }));
                    return;
                }

                setFormData(prev => ({
                    ...prev,
                    purchaseId: purchase.id,
                    supplierId: purchase.supplierId,
                    supplierName: supplierNameLabel,
                    locationId: purchase.locationId || prev.locationId,
                    items: returnableItems,
                    discount: 0,
                    tax: purchase.taxRate || 0,
                    refundedAmount: 0,
                    notes: `${t('return_title')} - ${purchase.invoiceNumber}`
                }));
                setSearchInvoice(purchase.invoiceNumber);
                setErrors([]); // Clear errors if invoice found
            } else {
                setErrors([t('errors.invoice_not_found')]);
                setFormData(prev => ({ ...prev, purchaseId: '', items: [] }));
            }
        } catch (e) {
            console.error("Load Purchase Error:", e);
            setErrors([t('errors.load_invoice')]);
        }
    };

    const handleSearchInvoice = async () => {
        if (!searchInvoice) return;
        try {
            const purchases = await getPurchases();
            const found = purchases.find(p => p.invoiceNumber === searchInvoice);
            if (found) {
                // IMPORTANT: Pass the current suppliers state to ensure it's available
                loadPurchase(found.id, suppliers);
            } else {
                setErrors([t('errors.not_found_by_number')]);
            }
        } catch (error) {
            console.error("Search Invoice Error:", error);
            setErrors([t('errors.unexpected_error')]);
        }
    };

    const stats = useMemo(() => {
        const subTotal = formData.items.reduce((sum, item) => sum + (parseFloat(item.total) || 0), 0);
        const grandTotal = subTotal - (parseFloat(formData.discount) || 0) + (parseFloat(formData.tax) || 0);
        const refunded = parseFloat(formData.refundedAmount) || 0;

        const remaining = grandTotal - refunded;

        return { subTotal, grandTotal, remaining };
    }, [formData.items, formData.discount, formData.tax, formData.refundedAmount]);

    const handleItemChange = (index, field, value) => {
        const newItems = [...formData.items];
        const item = { ...newItems[index] };

        if (field === 'quantity') {
            let val = parseFloat(value);
            if (val < 0) val = 0;
            if (item.maxReturnQty && val > item.maxReturnQty) {
                val = item.maxReturnQty;
            }
            item[field] = isNaN(parseFloat(value)) ? value : val;
        } else if (field === 'unitPrice') {
            let val = parseFloat(value);
            if (val < 0) val = 0;
            if (item.maxReturnPrice && val > item.maxReturnPrice) {
                val = item.maxReturnPrice;
            }
            item[field] = isNaN(parseFloat(value)) ? value : val;
        } else {
            item[field] = value;
        }

        const qty = parseFloat(item.quantity) || 0;
        const price = parseFloat(item.unitPrice) || 0;
        item.total = qty * price;

        newItems[index] = item;
        setFormData(prev => ({ ...prev, items: newItems }));
    };

    const removeItemRow = (index) => {
        if (formData.items.length === 1) {
            setErrors([t('errors.empty_list')]);
            return;
        }
        setFormData(prev => ({
            ...prev,
            items: prev.items.filter((_, i) => i !== index)
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrors([]);

        if (!formData.purchaseId) {
            setErrors([t('errors.must_link_invoice')]);
            return;
        }

        const validItems = formData.items.filter(item => parseFloat(item.quantity) > 0);
        if (validItems.length === 0) {
            setErrors([t('errors.min_one_item')]);
            return;
        }

        setIsSubmitting(true);
        try {
            const returnData = {
                ...formData,
                items: validItems.map(i => ({
                    ...i,
                    quantity: parseFloat(i.quantity),
                    unitPrice: parseFloat(i.unitPrice),
                    total: parseFloat(i.total)
                })),
                returnDate: new Date(formData.returnDate).getTime(),
                subTotal: stats.subTotal,
                grandTotal: stats.grandTotal,
                refundedAmount: parseFloat(formData.refundedAmount) || 0,
                remainingAmount: stats.remaining,
                discount: parseFloat(formData.discount) || 0,
                tax: parseFloat(formData.tax) || 0,
                userId: currentUser?.userId // Track who made the return
            };

            const result = await addPurchaseReturn(returnData);

            if (result.success) {
                router.push(`/dashboard/purchases/return/${result.data.id}`);
            } else {
                setErrors(result.errors || [t('errors.process_error')]);
                setIsSubmitting(false);
            }
        } catch (error) {
            console.error("Submit Error:", error);
            setErrors([t('errors.unexpected_error')]);
            setIsSubmitting(false);
        }
    };

    if (isLoading) return (
        <div className="flex flex-col items-center justify-center min-h-100 text-muted-foreground">
            <RefreshCw className="w-10 h-10 animate-spin mb-4 text-primary" />
            <p>{ct('loading')}</p>
        </div>
    );

    return (
        <div className="max-w-6xl mx-auto pb-24">
            {/* Header Area */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-10">
                <div className="animate-fade-in">
                    <div className="flex items-center gap-4 mb-3">
                        <div className="w-14 h-14 bg-linear-to-tr from-amber-500 to-orange-600 rounded-2xl flex items-center justify-center shadow-lg shadow-amber-500/20 rotate-3 transition-transform">
                            <CornerUpRight className="text-white w-8 h-8" />
                        </div>
                        <div>
                            <h1 className="text-4xl font-black text-foreground tracking-tight">{t('return_title')}</h1>
                            <div className="flex items-center gap-2 text-muted-foreground mt-1">
                                <span className="w-2 h-2 bg-amber-500 rounded-full animate-pulse"></span>
                                <p className="text-sm">{t('return_subtitle')}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap gap-4 p-3 bg-secondary/30 dark:bg-white/5 backdrop-blur-md rounded-2xl border border-border/50 dark:border-white/10 shadow-2xl animate-fade-in delay-100">
                    <div className={`px-4 ${locale === 'ar' ? 'border-l' : 'border-r'} border-border/50 dark:border-white/10 font-bold`}>
                        <label className="block text-[10px] text-muted-foreground uppercase mb-1">{t('location')}</label>
                        <div className="text-foreground font-bold text-sm bg-transparent py-1">
                            {locations.find(l => l.id === formData.locationId)?.name || '---'}
                        </div>
                    </div>
                    <div className={`px-4 ${locale === 'ar' ? 'border-l' : 'border-r'} border-border/50 dark:border-white/10`}>
                        <label className="block text-[10px] text-muted-foreground uppercase mb-1">{t('return_date')}</label>
                        <input
                            type="date"
                            className="bg-transparent text-foreground font-mono text-sm outline-none cursor-not-allowed opacity-70"
                            value={formData.returnDate}
                            readOnly
                        />
                    </div>
                    <div className="px-4">
                        <label className="block text-[10px] text-muted-foreground uppercase mb-1">{t('return_number')}</label>
                        <input
                            type="text"
                            className="bg-transparent text-foreground font-mono text-sm outline-none w-24 cursor-not-allowed opacity-70"
                            value={formData.returnNumber}
                            readOnly
                        />
                    </div>
                </div>
            </div>

            {/* Invoice Search Bar */}
            <div className={`glass-panel p-6 mb-8 rounded-2xl border border-border/50 dark:border-white/5 flex flex-col md:flex-row items-center gap-4 transition-all duration-500 ${!formData.purchaseId ? 'scale-105 shadow-2xl border-amber-500/30' : ''}`}>
                <div className="flex-1 w-full relative">
                    <Search className={`absolute ${locale === 'ar' ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5`} />
                    <input
                        type="text"
                        placeholder={t('search_placeholder')}
                        className={`w-full bg-background dark:bg-black/30 border-2 border-border dark:border-white/10 focus:border-amber-500/50 rounded-xl py-4 ${locale === 'ar' ? 'pr-12 pl-4' : 'pl-12 pr-4'} text-foreground font-bold outline-none transition-all placeholder-muted-foreground`}
                        value={searchInvoice}
                        onChange={(e) => setSearchInvoice(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleSearchInvoice()}
                    />
                </div>
                <button
                    onClick={handleSearchInvoice}
                    className="w-full md:w-auto px-8 py-4 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold transition-all shadow-lg shadow-amber-600/20 flex items-center justify-center gap-2"
                >
                    <Search className="w-5 h-5" />
                    {ct('search')}
                </button>
            </div>

            {errors.length > 0 && (
                <div className="mb-8 p-4 bg-red-500/10 border border-red-500/30 rounded-2xl animate-fade-in">
                    {errors.map((err, i) => (
                        <div key={i} className="flex items-center gap-2 text-red-400 text-sm">
                            <span className="text-lg">⚠️</span> {err}
                        </div>
                    ))}
                </div>
            )}

            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                <div className="lg:col-span-3 space-y-6">
                    {/* Supplier Info */}
                    <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-4xl border border-border/50 dark:border-white/5 relative">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-foreground flex items-center gap-3">
                                <Users className="text-amber-500" />
                                {t('supplier_info')}
                            </h2>
                            {!formData.purchaseId && (
                                <span className="text-xs text-amber-400 bg-amber-500/10 px-3 py-1 rounded-full">{t('waiting_invoice')}</span>
                            )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="bg-background dark:bg-white/5 rounded-xl p-4 border border-border dark:border-white/5">
                                <span className="text-[10px] text-muted-foreground font-bold uppercase mb-1">{t('supplier')}</span>
                                <div className="text-foreground font-bold text-lg">{formData.supplierName || '---'}</div>
                            </div>
                            <div className="bg-background dark:bg-white/5 rounded-xl p-4 border border-border dark:border-white/5">
                                <span className="text-[10px] text-muted-foreground font-bold uppercase mb-1">{t('original_invoice_no')}</span>
                                <div className="text-foreground font-bold text-lg font-mono tracking-wider">{formData.purchaseId ? searchInvoice || t('invoice_selected') : '---'}</div>
                            </div>
                        </div>
                    </div>

                    {/* Items Grid */}
                    <div className="bg-secondary/20 dark:bg-white/5 rounded-4xl border border-border/50 dark:border-white/5 overflow-hidden">
                        <div className="p-8 border-b border-border/50 dark:border-white/5 flex items-center justify-between bg-background dark:bg-white/2">
                            <h2 className="text-xl font-bold text-foreground flex items-center gap-3">
                                <Package className="text-amber-500" />
                                {t('returned_items')}
                            </h2>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-start border-collapse">
                                <thead className="bg-secondary/50 dark:bg-white/5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                                    <tr>
                                        <th className="px-8 py-4 text-start">{t('item_column')}</th>
                                        <th className="px-4 py-4 w-28 text-center">{t('qty_column')}</th>
                                        <th className="px-4 py-4 w-32 text-center">{t('price_column')}</th>
                                        <th className="px-4 py-4 w-32 text-center">{t('total_column')}</th>
                                        <th className="px-4 py-4 w-20"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/30 dark:divide-white/5">
                                    {formData.items.map((item, index) => (
                                        <tr key={index} className="group hover:bg-white/1 transition-colors">
                                            <td className="px-8 py-5">
                                                <div className="text-foreground font-bold text-lg">{item.name}</div>
                                                {item.maxReturnQty && (
                                                    <div className="text-[10px] text-muted-foreground mt-1 uppercase font-bold tracking-tighter">
                                                        {t('available_qty')}: {item.maxReturnQty}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-5">
                                                <input
                                                    type="number"
                                                    className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-lg px-3 py-2 text-center text-foreground font-mono font-bold focus:ring-1 focus:ring-amber-500 outline-none"
                                                    value={item.quantity}
                                                    onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                                                    max={item.maxReturnQty}
                                                    min="0"
                                                />
                                            </td>
                                            <td className="px-4 py-5">
                                                <input
                                                    type="number"
                                                    className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-lg px-3 py-2 text-center text-foreground font-mono font-bold focus:ring-1 focus:ring-amber-500 outline-none"
                                                    value={item.unitPrice}
                                                    onChange={(e) => handleItemChange(index, 'unitPrice', e.target.value)}
                                                />
                                            </td>
                                            <td className="px-4 py-5 text-center font-mono font-black text-foreground">
                                                {parseFloat(item.total).toLocaleString()}
                                            </td>
                                            <td className="px-4 py-5 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => removeItemRow(index)}
                                                    className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-red-500/10 hover:text-red-500 transition-all opacity-0 group-hover:opacity-100"
                                                >
                                                    <X className="w-5 h-5" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-4xl border border-border/50 dark:border-white/10">
                        <label className={`text-sm font-bold text-muted-foreground ${locale === 'ar' ? 'mr-2' : 'ml-2'} mb-2 block uppercase`}>{t('return_notes')}</label>
                        <textarea
                            className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-xl px-4 py-4 text-foreground outline-none focus:border-amber-500 transition-all min-h-20 resize-none"
                            placeholder={t('notes_placeholder')}
                            value={formData.notes}
                            onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                        ></textarea>
                    </div>
                </div>

                <div className="lg:col-span-1">
                    <div className="sticky top-6 space-y-6">
                        <div className="bg-secondary/20 dark:bg-white/5 p-8 rounded-[2.5rem] border border-amber-500/20 bg-linear-to-b from-amber-500/[0.05] to-transparent shadow-2xl relative overflow-hidden">
                            <div className="mb-8 text-center relative">
                                <div className="text-[10px] text-muted-foreground font-bold uppercase mb-1 tracking-tighter">{t('total_return')}</div>
                                <div className="text-5xl font-black text-foreground font-mono leading-none tracking-tight">
                                    {stats.grandTotal.toLocaleString()}
                                </div>
                            </div>

                            <div className="space-y-4 mb-10">
                                <div className="flex justify-between items-center text-xs font-bold px-2">
                                    <span className="text-muted-foreground">{t('subtotal')}</span>
                                    <span className="text-foreground font-mono tracking-wider">{stats.subTotal.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between items-center text-xs font-bold px-2">
                                    <span className="text-muted-foreground">{t('recovered_tax')}</span>
                                    <input
                                        type="number"
                                        className="bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-lg px-3 py-1.5 w-24 text-center text-foreground font-mono outline-none"
                                        value={formData.tax}
                                        onChange={(e) => setFormData(prev => ({ ...prev, tax: e.target.value }))}
                                    />
                                </div>
                                <div className="h-px bg-border/50 dark:bg-white/10 my-4 shadow-sm"></div>

                                <div className="space-y-3 pt-2">
                                    <label className="text-sm font-black text-amber-500 uppercase tracking-widest text-center block">{t('refunded_amount')}</label>
                                    <div className="relative group">
                                        <input
                                            type="number"
                                            className="w-full bg-background dark:bg-white/5 border-2 border-border dark:border-white/10 group-focus-within:border-amber-500 group-focus-within:bg-amber-500/5 rounded-2xl px-6 py-5 text-3xl font-black text-foreground text-center font-mono transition-all outline-none"
                                            value={formData.refundedAmount}
                                            onChange={(e) => setFormData(prev => ({ ...prev, refundedAmount: e.target.value }))}
                                        />
                                        <Wallet className={`absolute ${locale === 'ar' ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 text-amber-500/30 group-focus-within:text-amber-500 transition-colors`} />
                                    </div>
                                </div>

                                {stats.remaining > 0 && (
                                    <div className="flex flex-col items-center p-4 bg-blue-500/5 rounded-2xl border border-blue-500/20 animate-fade-in">
                                        <span className="text-[10px] text-blue-500/70 font-black uppercase mb-1">{t('deduct_from_debt')}</span>
                                        <span className="text-2xl font-black text-blue-400 font-mono tracking-tighter">{stats.remaining.toLocaleString()}</span>
                                    </div>
                                )}
                            </div>

                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full bg-amber-600 hover:bg-amber-500 text-white py-6 rounded-2xl font-black text-xl shadow-2xl shadow-amber-500/30 flex items-center justify-center gap-4 transition-all hover:scale-[1.02] active:scale-95 disabled:grayscale disabled:opacity-50"
                            >
                                {isSubmitting ? (
                                    <RefreshCw className="w-7 h-7 animate-spin" />
                                ) : (
                                    <>
                                        <Check className="w-8 h-8" />
                                        {t('confirm_return')}
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </form>
        </div>
    );
}
