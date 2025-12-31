'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Icons from '@/components/Icons';
import { addPurchaseReturn, getPurchaseReturnsByPurchaseId } from "@/app/core/services/purchaseReturn.service"; // Ensure service exists
import { getPurchaseById, getPurchases } from "@/app/core/services/purchase.service";
import { getSuppliers } from "@/app/core/services/supplier.service";
import { getItems } from "@/app/core/services/item.service";
import { getLocations } from "@/app/core/services/location.service";
import { getStock } from "@/app/core/services/stock.service";
import DashboardLayout from '@/app/components/DashboardLayout';

export default function PurchaseReturn() {
    const router = useRouter();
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

                // For purchases, available items are theoretically all items, 
                // but for return validation we rely on the invoice items. 
                // Still good to have item details.
                setAvailableItems(itemsData.filter(i => i.isActive));

                if (preSelectedPurchaseId) {
                    await loadPurchase(preSelectedPurchaseId);
                }

            } catch (error) {
                console.error("Fetch Error:", error);
                setErrors(["حدث خطأ أثناء تحميل البيانات"]);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [preSelectedPurchaseId]);

    const loadPurchase = async (purchaseId) => {
        try {
            const [purchase, previousReturns] = await Promise.all([
                getPurchaseById(purchaseId),
                getPurchaseReturnsByPurchaseId(purchaseId)
            ]);

            if (purchase) {
                // Calculate previously returned quantities per item
                const returnedMap = {};
                previousReturns.forEach(ret => {
                    ret.items.forEach(item => {
                        returnedMap[item.itemId] = (returnedMap[item.itemId] || 0) + (parseFloat(item.quantity) || 0);
                    });
                });

                // Map items with updated available quantity
                const returnableItems = purchase.items.map(item => {
                    const alreadyReturned = returnedMap[item.itemId] || 0;
                    const remainingQty = Math.max(0, item.quantity - alreadyReturned);

                    return {
                        ...item,
                        maxReturnQty: remainingQty,
                        maxReturnPrice: item.purchasePrice, // Max price is original purchase price
                        quantity: remainingQty > 0 ? (remainingQty < 1 ? remainingQty : 1) : 0,
                        unitPrice: item.purchasePrice,
                        originalQuantity: item.quantity,
                        alreadyReturned
                    };
                }).filter(item => item.maxReturnQty > 0);

                if (returnableItems.length === 0) {
                    setErrors(["تم إرجاع جميع أصناف هذه الفاتورة بالكامل مسبقاً."]);
                    setFormData(prev => ({ ...prev, purchaseId: '', items: [] }));
                    return;
                }

                setFormData(prev => ({
                    ...prev,
                    purchaseId: purchase.id,
                    supplierId: purchase.supplierId,
                    // Find supplier name from list or use cached logic if stored (assuming we fetch suppliers list)
                    // Simplified: We try to match ID, or if purchase has supplierName ideally.
                    // The Purchase Schema doesn't explicitly show supplierName cached but highly likely in real usage or fetched.
                    // Let's assume we match against `suppliers` state.
                    supplierName: suppliers.find(s => s.id === purchase.supplierId)?.name || 'مورد',
                    locationId: purchase.locationId || prev.locationId,
                    items: returnableItems,
                    discount: 0,
                    tax: 0,
                    refundedAmount: 0, // Default 0
                    notes: `مرتجع مشتريات للفاتورة رقم ${purchase.invoiceNumber}`
                }));
                setSearchInvoice(purchase.invoiceNumber);
            } else {
                setErrors(["الفاتورة غير موجودة"]);
            }
        } catch (e) {
            console.error(e);
            setErrors(["خطأ في تحميل بيانات الفاتورة"]);
        }
    };

    const handleSearchInvoice = async () => {
        if (!searchInvoice) return;
        const purchases = await getPurchases();
        const found = purchases.find(p => p.invoiceNumber === searchInvoice);
        if (found) {
            loadPurchase(found.id);
        } else {
            setErrors(["لم يتم العثور على فاتورة بهذا الرقم"]);
        }
    };

    const stats = useMemo(() => {
        const subTotal = formData.items.reduce((sum, item) => sum + (parseFloat(item.total) || 0), 0);
        const grandTotal = subTotal - (parseFloat(formData.discount) || 0) + (parseFloat(formData.tax) || 0);
        const refunded = parseFloat(formData.refundedAmount) || 0;

        const remaining = grandTotal - refunded; // Deducted from Debt

        return { subTotal, grandTotal, remaining };
    }, [formData.items, formData.discount, formData.tax, formData.refundedAmount]);

    const handleItemChange = (index, field, value) => {
        const newItems = [...formData.items];
        const item = { ...newItems[index] };

        if (field === 'quantity') {
            // Clamp quantity
            let val = parseFloat(value);
            if (val < 0) val = 0;
            if (item.maxReturnQty && val > item.maxReturnQty) {
                val = item.maxReturnQty;
            }
            item[field] = isNaN(parseFloat(value)) ? value : val;
        } else if (field === 'unitPrice') {
            // Clamp price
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
        // Only allow removing if we have multiple, or essentially "unselecting" an item from return
        // Since items are strictly from invoice, "removing" just means removing from return list.
        if (formData.items.length === 1) {
            setErrors(["لا يمكن إفراغ القائمة تماماً، يجب إرجاع صنف واحد على الأقل أو إلغاء العملية"]);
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
            setErrors(["يجب ربط المرتجع بفاتورة مشتريات أصلية"]);
            return;
        }

        const validItems = formData.items.filter(item => parseFloat(item.quantity) > 0);
        if (validItems.length === 0) {
            setErrors(["يرجى تحديد كمية مستردة لصنف واحد على الأقل"]);
            return;
        }

        setIsSubmitting(true);
        try {
            const returnData = {
                ...formData,
                items: validItems.map(i => ({
                    ...i,
                    quantity: parseFloat(i.quantity),
                    unitPrice: parseFloat(i.unitPrice), // This is actually purchasePrice context
                    total: parseFloat(i.total)
                })),
                returnDate: new Date(formData.returnDate).getTime(),
                subTotal: stats.subTotal,
                grandTotal: stats.grandTotal,
                refundedAmount: parseFloat(formData.refundedAmount) || 0,
                remainingAmount: stats.remaining,
                discount: parseFloat(formData.discount) || 0,
                tax: parseFloat(formData.tax) || 0
            };

            const result = await addPurchaseReturn(returnData);

            if (result.success) {
                router.push('/dashboard'); // Or to purchases list
            } else {
                setErrors(result.errors || ["خطأ في معالجة المرتجع"]);
                setIsSubmitting(false);
            }
        } catch (error) {
            console.error("Submit Error:", error);
            setErrors(["خطأ غير متوقع"]);
            setIsSubmitting(false);
        }
    };

    if (isLoading) return (
        <DashboardLayout>
            <div className="flex flex-col items-center justify-center min-h-[400px] text-gray-400">
                <Icons.RefreshCw className="w-10 h-10 animate-spin mb-4 text-primary" />
                <p>تحميل البيانات...</p>
            </div>
        </DashboardLayout>
    );

    return (
        <DashboardLayout>
            <div className="max-w-7xl mx-auto pb-24" dir="rtl">
                {/* Header Area */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-10">
                    <div className="animate-fade-in">
                        <div className="flex items-center gap-4 mb-3">
                            <div className="w-14 h-14 bg-gradient-to-tr from-amber-500 to-orange-600 rounded-2xl flex items-center justify-center shadow-lg shadow-amber-500/20 rotate-3 transition-transform">
                                <Icons.CornerUpRight className="text-white w-8 h-8" />
                            </div>
                            <div>
                                <h1 className="text-4xl font-black text-white tracking-tight">مرتجع مشتريات</h1>
                                <div className="flex items-center gap-2 text-gray-400 mt-1">
                                    <span className="w-2 h-2 bg-amber-500 rounded-full animate-pulse"></span>
                                    <p className="text-sm">إرجاع بضاعة للمورد</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-4 p-3 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 shadow-2xl animate-fade-in delay-100">
                        <div className="px-4 border-l border-white/10">
                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">الموقع (المخزن)</label>
                            <div className="text-white font-bold text-sm bg-transparent py-1">
                                {locations.find(l => l.id === formData.locationId)?.name || '---'}
                            </div>
                        </div>
                        <div className="px-4 border-l border-white/10">
                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">تاريخ المرتجع</label>
                            <input
                                type="date"
                                className="bg-transparent text-white font-mono text-sm outline-none"
                                value={formData.returnDate}
                                onChange={(e) => setFormData(prev => ({ ...prev, returnDate: e.target.value }))}
                            />
                        </div>
                        <div className="px-4">
                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">رقم المرتجع</label>
                            <input
                                type="text"
                                className="bg-transparent text-white font-mono text-sm outline-none w-24"
                                value={formData.returnNumber}
                                onChange={(e) => setFormData(prev => ({ ...prev, returnNumber: e.target.value }))}
                            />
                        </div>
                    </div>
                </div>

                {/* Invoice Search Bar */}
                <div className={`glass-panel p-6 mb-8 rounded-2xl border-white/5 flex flex-col md:flex-row items-center gap-4 transition-all duration-500 ${!formData.purchaseId ? 'scale-105 shadow-2xl border-amber-500/30' : ''}`}>
                    <div className="flex-1 w-full relative">
                        <Icons.Search className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                        <input
                            type="text"
                            placeholder="ابحث برقم فاتورة الشراء (مثال: INV-1001)..."
                            className="w-full bg-black/30 border-2 border-white/10 focus:border-amber-500/50 rounded-xl py-4 pr-12 pl-4 text-white font-bold outline-none transition-all placeholder-gray-600"
                            value={searchInvoice}
                            onChange={(e) => setSearchInvoice(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleSearchInvoice()}
                        />
                    </div>
                    <button
                        onClick={handleSearchInvoice}
                        className="w-full md:w-auto px-8 py-4 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold transition-all shadow-lg shadow-amber-600/20 flex items-center justify-center gap-2"
                    >
                        <Icons.Search className="w-5 h-5" />
                        بحث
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
                        <div className="glass-panel p-6 rounded-[2rem] border-white/5 relative">
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-xl font-bold text-white flex items-center gap-3">
                                    <Icons.Users className="text-amber-500" />
                                    بيانات المورد (من الفاتورة)
                                </h2>
                                {!formData.purchaseId && (
                                    <span className="text-xs text-amber-400 bg-amber-500/10 px-3 py-1 rounded-full">بانتظار تحديد الفاتورة</span>
                                )}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="bg-white/5 rounded-xl p-4 border border-white/5">
                                    <span className="text-[10px] text-gray-500 font-bold uppercase mb-1">المورد</span>
                                    <div className="text-white font-bold text-lg">{formData.supplierName || '---'}</div>
                                </div>
                                <div className="bg-white/5 rounded-xl p-4 border border-white/5">
                                    <span className="text-[10px] text-gray-500 font-bold uppercase mb-1">رقم فاتورة الشراء</span>
                                    <div className="text-white font-bold text-lg font-mono tracking-wider">{formData.purchaseId ? searchInvoice || 'تم التحديد' : '---'}</div>
                                </div>
                            </div>
                        </div>

                        {/* Items Grid */}
                        <div className="glass-panel rounded-[2rem] border-white/5 overflow-hidden">
                            <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
                                <h2 className="text-xl font-bold text-white flex items-center gap-3">
                                    <Icons.Package className="text-amber-500" />
                                    الأصناف المرتجعة
                                </h2>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-right border-collapse">
                                    <thead className="bg-white/5 text-[10px] font-black uppercase tracking-widest text-gray-500">
                                        <tr>
                                            <th className="px-8 py-4">الصنف</th>
                                            <th className="px-4 py-4 w-28 text-center">الكمية</th>
                                            <th className="px-4 py-4 w-32 text-center">سعر الشراء</th>
                                            <th className="px-4 py-4 w-32 text-center">الإجمالي</th>
                                            <th className="px-4 py-4 w-20"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {formData.items.map((item, index) => (
                                            <tr key={index} className="group hover:bg-white/[0.01] transition-colors">
                                                <td className="px-8 py-5">
                                                    <div className="text-white font-bold text-lg">{item.name}</div>
                                                    {item.maxReturnQty && (
                                                        <div className="text-[10px] text-gray-500 mt-1 uppercase font-bold tracking-tighter">
                                                            الكمية المتاحة للإرجاع: {item.maxReturnQty}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-5">
                                                    <input
                                                        type="number"
                                                        className="w-full bg-white/5 rounded-lg px-3 py-2 text-center text-white font-mono font-bold focus:ring-1 focus:ring-amber-500 outline-none"
                                                        value={item.quantity}
                                                        onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                                                        max={item.maxReturnQty}
                                                        min="0"
                                                    />
                                                </td>
                                                <td className="px-4 py-5">
                                                    <input
                                                        type="number"
                                                        className="w-full bg-white/5 rounded-lg px-3 py-2 text-center text-white font-mono font-bold focus:ring-1 focus:ring-amber-500 outline-none"
                                                        value={item.unitPrice}
                                                        onChange={(e) => handleItemChange(index, 'unitPrice', e.target.value)}
                                                    // min="0" 
                                                    // max logic handled in function
                                                    />
                                                </td>
                                                <td className="px-4 py-5 text-center font-mono font-black text-gray-200">
                                                    {parseFloat(item.total).toLocaleString()}
                                                </td>
                                                <td className="px-4 py-5 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => removeItemRow(index)}
                                                        className="w-8 h-8 rounded-full flex items-center justify-center text-gray-600 hover:bg-red-500/10 hover:text-red-500 transition-all opacity-0 group-hover:opacity-100"
                                                    >
                                                        <Icons.X className="w-5 h-5" />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="glass-panel p-6 rounded-[2rem] border-white/5">
                            <label className="text-sm font-bold text-gray-500 mr-2 mb-2 block uppercase">ملاحظات المرتجع</label>
                            <textarea
                                className="input-field min-h-[80px] py-4 resize-none"
                                placeholder="اكتب هنا سبب الارتجاع أو أي ملاحظات ثانية..."
                                value={formData.notes}
                                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                            ></textarea>
                        </div>
                    </div>

                    <div className="lg:col-span-1">
                        <div className="sticky top-6 space-y-6">
                            <div className="glass-panel p-8 rounded-[2.5rem] border-amber-500/20 bg-gradient-to-b from-amber-500/[0.05] to-transparent shadow-2xl relative overflow-hidden">
                                <div className="mb-8 text-center relative">
                                    <div className="text-[10px] text-gray-500 font-bold uppercase mb-1 tracking-tighter">إجمالي المرتجع</div>
                                    <div className="text-5xl font-black text-white font-mono leading-none tracking-tight">
                                        {stats.grandTotal.toLocaleString()}
                                    </div>
                                </div>

                                <div className="space-y-4 mb-10">
                                    <div className="flex justify-between items-center text-xs font-bold px-2">
                                        <span className="text-gray-500">المجموع</span>
                                        <span className="text-gray-300 font-mono tracking-wider">{stats.subTotal.toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between items-center text-xs font-bold px-2">
                                        <span className="text-gray-500">الضريبة المستردة</span>
                                        <input
                                            type="number"
                                            className="bg-white/5 rounded-lg px-3 py-1.5 w-24 text-center text-white font-mono outline-none"
                                            value={formData.tax}
                                            onChange={(e) => setFormData(prev => ({ ...prev, tax: e.target.value }))}
                                        />
                                    </div>
                                    <div className="h-px bg-white/10 my-4 shadow-sm"></div>

                                    <div className="space-y-3 pt-2">
                                        <label className="text-sm font-black text-amber-500 uppercase tracking-widest text-center block">مسترد نقدي (للخزينة)</label>
                                        <div className="relative group">
                                            <input
                                                type="number"
                                                className="w-full bg-white/5 border-2 border-white/10 group-focus-within:border-amber-500 group-focus-within:bg-amber-500/5 rounded-2xl px-6 py-5 text-3xl font-black text-white text-center font-mono transition-all outline-none"
                                                value={formData.refundedAmount}
                                                onChange={(e) => setFormData(prev => ({ ...prev, refundedAmount: e.target.value }))}
                                            />
                                            <Icons.Wallet className="absolute left-4 top-1/2 -translate-y-1/2 text-amber-500/30 group-focus-within:text-amber-500 transition-colors" />
                                        </div>
                                    </div>

                                    {stats.remaining > 0 && (
                                        <div className="flex flex-col items-center p-4 bg-blue-500/5 rounded-2xl border border-blue-500/20 animate-fade-in">
                                            <span className="text-[10px] text-blue-500/70 font-black uppercase mb-1">يخصم من المديونية للمورد</span>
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
                                        <Icons.RefreshCw className="w-7 h-7 animate-spin" />
                                    ) : (
                                        <>
                                            <Icons.Check className="w-8 h-8" />
                                            تأكيد المرتجع
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </form>
            </div>
        </DashboardLayout>
    );
}
