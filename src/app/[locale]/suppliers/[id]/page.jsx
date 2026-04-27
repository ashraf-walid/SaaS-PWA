'use client';

import { useState, useEffect, use, Fragment } from 'react';
import { useRouter, Link } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import DashboardLayout from '@/app/components/DashboardLayout';
import { getSupplierById } from '@/app/core/services/supplier.service';
import { getPurchases } from '@/app/core/services/purchase.service';
import { getPurchaseReturns } from '@/app/core/services/purchaseReturn.service';
import { getSupplierPaymentsBySupplierId } from '@/app/core/services/supplierPayment.service';
import { useTranslations, useLocale } from 'next-intl';
import { getRealIdFromUrl, ID_PATTERNS } from '@/app/utils/offlineId';

export default function SupplierTransactionsPage({ params }) {
    const t = useTranslations('SupplierStatement');
    const commonT = useTranslations('Common');
    const locale = useLocale();
    const isRTL = locale === 'ar';
    const paramsValues = use(params);
    const supplierId = getRealIdFromUrl(paramsValues, ID_PATTERNS.suppliers);
    const router = useRouter();

    const [supplier, setSupplier] = useState(null);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [expandedItemId, setExpandedItemId] = useState(null);
    const [stats, setStats] = useState({
        totalPurchases: 0,
        grossPurchases: 0,
        totalReturns: 0,
        totalPaid: 0,
        totalRefunded: 0,
        totalRemaining: 0
    });

    useEffect(() => {
        const loadData = async () => {
            if (!supplierId || supplierId === 'OFFLINE_CACHE') {
                return;
            }
            setLoading(true);
            try {
                const [supData, allPurchases, allReturns, allPayments] = await Promise.all([
                    getSupplierById(supplierId),
                    getPurchases(),
                    getPurchaseReturns(),
                    getSupplierPaymentsBySupplierId(supplierId)
                ]);

                if (!supData) {
                    router.replace('/suppliers');
                    return;
                }

                setSupplier(supData);

                // Filter purchases and returns for this supplier
                const supplierPurchases = allPurchases.filter(p => p.supplierId === supplierId);
                const supplierReturns = (allReturns || []).filter(r => r.supplierId === supplierId);

                // Create Unified History
                const unifiedHistory = [
                    ...supplierPurchases.map(p => ({
                        id: p.id,
                        type: 'PURCHASE',
                        date: p.invoiceDate || p.createdAt,
                        amount: p.grandTotal,
                        paid: p.paidAmount,
                        remaining: p.remainingAmount,
                        reference: `#${p.invoiceNumber || '---'}`,
                        status: p.status,
                        raw: p
                    })),
                    ...supplierReturns.map(r => ({
                        id: r.id,
                        type: 'RETURN',
                        date: r.returnDate || r.createdAt,
                        amount: -r.grandTotal,
                        paid: -r.refundedAmount,
                        remaining: 0,
                        reference: `#${r.returnNumber || '---'}`,
                        status: 'RETURNED',
                        raw: r
                    })),
                    ...allPayments.map(p => ({
                        id: p.id,
                        type: 'PAYMENT',
                        date: p.paymentDate || p.createdAt,
                        amount: p.amount,
                        paid: p.amount,
                        remaining: 0,
                        reference: p.paymentMethod === 'BANK_TRANSFER' ? t('payment_methods.bank_transfer') :
                            p.paymentMethod === 'CHECK' ? t('payment_methods.check') : t('payment_methods.cash'),
                        status: 'COMPLETED',
                        raw: p
                    }))
                ].sort((a, b) => new Date(b.date) - new Date(a.date));

                setHistory(unifiedHistory);

                // Calculate stats
                const grossPurchases = supplierPurchases.reduce((sum, p) => sum + (p.grandTotal || 0), 0);
                const totalReturns = supplierReturns.reduce((sum, r) => sum + (r.grandTotal || 0), 0);
                const totalPurchasesValue = grossPurchases - totalReturns;

                const paidOnPurchases = supplierPurchases.reduce((sum, p) => sum + (p.paidAmount || 0), 0);
                const refundedOnReturns = supplierReturns.reduce((sum, r) => sum + (r.refundedAmount || 0), 0);
                const directPaymentsTotal = allPayments.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);

                const totalPaid = (paidOnPurchases - refundedOnReturns) + directPaymentsTotal;
                let totalRemaining = totalPurchasesValue - totalPaid;
                
                if (supData.balanceType === 'CREDIT') {
                    totalRemaining += (parseFloat(supData.openingBalance) || 0);
                } else if (supData.balanceType === 'DEBIT') {
                    totalRemaining -= (parseFloat(supData.openingBalance) || 0);
                }

                setStats({
                    totalPurchases: totalPurchasesValue, // Net
                    grossPurchases,
                    totalReturns,
                    totalPaid,
                    totalRefunded: refundedOnReturns,
                    totalRemaining: Math.abs(totalRemaining) < 0.01 ? 0 : totalRemaining
                });

            } catch (err) {
                console.error("Load Error:", err);
            } finally {
                setLoading(false);
            }
        };

        loadData();
    }, [supplierId, router, t]);

    if (loading || supplierId === 'OFFLINE_CACHE') {
        return (
            <DashboardLayout>
                <div className="flex items-center justify-center min-h-[400px] flex-col gap-4">
                    <Icons.RefreshCw className="w-10 h-10 text-primary animate-spin" />
                    <p className="text-muted-foreground font-medium italic">System is resolving offline data...</p>
                </div>
            </DashboardLayout>
        );
    }

    if (!supplier) {
        return (
            <DashboardLayout>
                <div className="p-12 text-center space-y-4">
                    <div className="bg-red-500/10 border border-red-500/20 p-6 rounded-4xl max-w-md mx-auto">
                        <Icons.AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-4" />
                        <p className="text-red-500 font-bold text-xl">Supplier Not Found</p>
                        <p className="text-sm text-muted-foreground mt-2 font-mono">Reference: {supplierId}</p>
                    </div>
                    <button onClick={() => router.back()} className="text-primary hover:underline font-bold transition-all px-8 py-2 bg-primary/10 rounded-full">{commonT('back')}</button>
                </div>
            </DashboardLayout>
        );
    }

    const netBalance = stats.totalRemaining;
    const balanceDisplay = Math.abs(netBalance) < 0.01
        ? { text: '0.00 EGP', color: 'text-gray-400', label: t('balance_status.settled') }
        : netBalance > 0
            ? { text: `${Math.abs(netBalance).toLocaleString()} EGP`, color: 'text-red-400', label: t('balance_status.credit') }
            : { text: `${Math.abs(netBalance).toLocaleString()} EGP`, color: 'text-green-400', label: t('balance_status.debit') };

    const toggleItem = (id) => {
        setExpandedItemId(prev => prev === id ? null : id);
    };

    return (
        <DashboardLayout>
            <div className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => router.back()}
                            className="w-10 h-10 bg-white/5 hover:bg-white/10 rounded-xl flex items-center justify-center text-gray-400 transition-colors"
                        >
                            {isRTL ? <Icons.ArrowRight className="w-6 h-6" /> : <Icons.ArrowLeft className="w-6 h-6" />}
                        </button>
                        <div>
                            <h1 className="text-3xl font-bold text-foreground">{supplier.name}</h1>
                            <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
                        </div>
                    </div>

                    <div className="flex gap-3">
                        <Link href={`/dashboard/purchases/new?supplierId=${supplierId}`}>
                            <button className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-bold transition-all shadow-lg shadow-primary/25 flex items-center gap-2">
                                <Icons.Plus className="w-5 h-5" />
                                {t('new_purchase_invoice')}
                            </button>
                        </Link>
                    </div>
                </div>

                {/* Info Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Basic Info */}
                    <div className="bg-card glass-panel p-6 rounded-2xl border border-white/10 space-y-4 shadow-sm">
                        <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-widest">{t('supplier_info')}</h3>
                        <div className="space-y-3">
                            <div className="flex items-center gap-3 text-foreground font-medium">
                                <Icons.Building className="w-5 h-5 text-primary" />
                                <span>{supplier.companyName || t('individual_supplier')}</span>
                            </div>
                            <div className="flex items-center gap-3 text-foreground font-medium">
                                <Icons.Phone className="w-5 h-5 text-primary" />
                                <span className="font-mono">{supplier.phone || '---'}</span>
                            </div>
                            {supplier.email && (
                                <div className="flex items-center gap-3 text-foreground font-medium">
                                    <Icons.Email className="w-5 h-5 text-primary" />
                                    <span className="font-mono">{supplier.email}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Balance */}
                    <div className="bg-card glass-panel p-6 rounded-2xl border border-white/10 flex flex-col justify-center items-center text-center space-y-2 shadow-sm">
                        <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-widest">{t('current_balance')}</h3>
                        <div className={`text-3xl font-black font-mono ${balanceDisplay.color}`}>
                            {balanceDisplay.text}
                        </div>
                        <span className="text-xs text-muted-foreground font-bold px-3 py-1 bg-white/5 rounded-full">
                            {balanceDisplay.label}
                        </span>
                    </div>

                    {/* Stats Summary */}
                    <div className="bg-card glass-panel p-6 rounded-2xl border border-white/10 space-y-3 shadow-sm">
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-muted-foreground">{t('stats.gross_purchases')}</span>
                            <span className="text-foreground font-bold font-mono">{stats.grossPurchases.toLocaleString()}</span>
                        </div>
                        {stats.totalReturns > 0 && (
                            <div className="flex justify-between items-center text-xs text-red-400/80">
                                <span className="flex items-center gap-1">
                                    <Icons.CornerUpLeft className="w-3 h-3" /> {t('stats.total_returns')}
                                </span>
                                <span className="font-mono">-{stats.totalReturns.toLocaleString()}</span>
                            </div>
                        )}
                        <div className="flex justify-between items-center text-xs border-t border-white/5 pt-1 mt-1 opacity-80">
                            <span className="text-muted-foreground italic">{t('stats.total_purchases')}</span>
                            <span className="text-foreground font-bold font-mono">{stats.totalPurchases.toLocaleString()}</span>
                        </div>

                        <div className="flex justify-between items-center text-sm mt-2">
                            <span className="text-muted-foreground">{t('stats.total_paid')}</span>
                            <span className="text-green-500 font-bold font-mono">{stats.totalPaid.toLocaleString()}</span>
                        </div>
                        {stats.totalRefunded > 0 && (
                            <div className="flex justify-between items-center text-xs text-amber-400/80">
                                <span>{t('stats.total_refunded')}</span>
                                <span className="font-mono">-{stats.totalRefunded.toLocaleString()}</span>
                            </div>
                        )}
                        <div className="flex justify-between items-center text-sm border-t border-white/5 pt-2">
                            <span className="text-muted-foreground">{t('stats.total_remaining')}</span>
                            <span className={`font-bold font-mono ${stats.totalRemaining > 0 ? 'text-red-400' : stats.totalRemaining < 0 ? 'text-green-400' : 'text-gray-400'}`}>
                                {Math.abs(stats.totalRemaining).toLocaleString()}
                                <span className="text-[10px] mx-1 opacity-70 italic">
                                    {stats.totalRemaining > 0 ? t('balance_status.credit') : stats.totalRemaining < 0 ? t('balance_status.debit') : ''}
                                </span>
                            </span>
                        </div>
                    </div>
                </div>

                {/* Transactions History */}
                <div className="space-y-4">
                    <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                        <Icons.Receipt className="w-6 h-6 text-primary" />
                        {t('transaction_history_title')}
                    </h2>

                    <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden shadow-xl">
                        <div className="overflow-x-auto">
                            <table className={`w-full ${isRTL ? 'text-right' : 'text-left'} border-collapse`}>
                                <thead className="bg-black/40 border-b border-white/10 text-muted-foreground">
                                    <tr>
                                        <th className="px-6 py-4 text-sm font-bold">{t('table.date')}</th>
                                        <th className="px-6 py-4 text-sm font-bold">{t('table.type')}</th>
                                        <th className="px-6 py-4 text-sm font-bold">{t('table.details')}</th>
                                        <th className="px-6 py-4 text-center text-sm font-bold">{t('table.amount')}</th>
                                        <th className="px-6 py-4 text-center text-sm font-bold">{t('table.status')}</th>
                                        <th className="px-6 py-4"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {history.length === 0 ? (
                                        <tr>
                                            <td colSpan="6" className="px-6 py-20 text-center text-gray-500">
                                                {t('no_transactions')}
                                            </td>
                                        </tr>
                                    ) : (
                                        history.map((item) => {
                                            const isExpanded = expandedItemId === item.id;
                                            const isPurchase = item.type === 'PURCHASE';
                                            const isReturn = item.type === 'RETURN';
                                            const isPayment = item.type === 'PAYMENT';
                                            const rawData = item.raw;
                                            const hasItems = (isPurchase || isReturn) && rawData.items && rawData.items.length > 0;
                                            const hasDiscount = isPurchase && rawData.discount && rawData.discount > 0;
                                            const hasTax = isPurchase && rawData.tax && rawData.tax > 0;

                                            return (
                                                <Fragment key={`${item.type}-${item.id}`}>
                                                    <tr
                                                        onClick={() => (isPurchase || isReturn) && toggleItem(item.id)}
                                                        className={`hover:bg-white/5 transition-all duration-200 ${(isPurchase || isReturn) ? 'cursor-pointer' : ''} ${isRTL ? 'border-r-4' : 'border-l-4'} ${isExpanded ? 'bg-white/5 border-primary shadow-lg' : 'border-transparent'}`}
                                                    >
                                                        <td className="px-6 py-4 text-sm text-muted-foreground font-mono">
                                                            {new Date(item.date).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US')}
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <div className="flex items-center gap-2">
                                                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isPurchase ? 'bg-blue-500/10 text-blue-400' :
                                                                    isReturn ? 'bg-red-500/10 text-red-400' :
                                                                        'bg-green-500/10 text-green-400'
                                                                    }`}>
                                                                    {isPurchase ? <Icons.ShoppingCart className="w-4 h-4" /> :
                                                                        isReturn ? <Icons.CornerUpLeft className="w-4 h-4" /> :
                                                                            <Icons.Banknote className="w-4 h-4" />}
                                                                </div>
                                                                <span className={`text-sm font-bold ${isPurchase ? 'text-blue-100' :
                                                                    isReturn ? 'text-red-100' :
                                                                        'text-green-100'
                                                                    }`}>
                                                                    {isPurchase ? t('types.purchase_invoice') :
                                                                        isReturn ? t('types.return') :
                                                                            t('types.payment')}
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            {(isPurchase || isReturn) ? (
                                                                <Link
                                                                    href={isPurchase ? `/dashboard/purchases/${item.id}` : `/dashboard/purchases/return/${item.id}`}
                                                                    className={`font-mono text-sm font-bold hover:underline ${isReturn ? 'text-red-400' : 'text-foreground'}`}
                                                                    onClick={(e) => e.stopPropagation()}
                                                                >
                                                                    {item.reference}
                                                                </Link>
                                                            ) : (
                                                                <span className="font-mono text-sm text-muted-foreground">{item.reference}</span>
                                                            )}
                                                        </td>
                                                        <td className={`px-6 py-4 text-center font-mono font-bold ${isReturn ? 'text-red-400' : 'text-foreground'}`}>
                                                            {item.amount.toLocaleString()}
                                                            <span className="text-[10px] text-muted-foreground mx-1">
                                                                {isPurchase ? t('amount_label.credit') :
                                                                    isReturn ? t('amount_label.debit') :
                                                                        t('amount_label.debit')}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 text-center">
                                                            <span className={`px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase ${(item.status === 'PAID' || item.status === 'COMPLETED') ? 'bg-green-500/10 text-green-400' :
                                                                item.status === 'PARTIAL' ? 'bg-amber-500/10 text-amber-400' :
                                                                    item.status === 'RETURNED' ? 'bg-red-500/10 text-red-400' :
                                                                        'bg-red-500/10 text-red-400'
                                                                }`}>
                                                                {item.status === 'PAID' ? t('status.completed') :
                                                                    item.status === 'COMPLETED' ? t('status.success') :
                                                                        item.status === 'PARTIAL' ? t('status.partial') :
                                                                            item.status === 'RETURNED' ? t('status.returned') :
                                                                                t('status.open')}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 text-left">
                                                            {(isPurchase || isReturn) && (
                                                                isRTL ? (
                                                                    <Icons.ChevronLeft
                                                                        className={`w-5 h-5 text-gray-500 transition-transform duration-200 ${isExpanded ? '-rotate-90 text-primary' : ''}`}
                                                                    />
                                                                ) : (
                                                                    <Icons.ChevronRight
                                                                        className={`w-5 h-5 text-gray-500 transition-transform duration-200 ${isExpanded ? 'rotate-90 text-primary' : ''}`}
                                                                    />
                                                                )
                                                            )}
                                                        </td>
                                                    </tr>

                                                    {/* Expanded Details Row */}
                                                    {isExpanded && (isPurchase || isReturn) && (
                                                        <tr className="bg-black/20">
                                                            <td colSpan="6" className="p-0 overflow-hidden text-foreground">
                                                                <div className="animate-in slide-in-from-top-1 fade-in duration-500 ease-out">
                                                                    <div className="p-6 bg-gradient-to-br from-black/30 to-black/50 border-t border-b border-primary/20 backdrop-blur-sm">
                                                                        {hasItems ? (
                                                                            <div className="space-y-4">
                                                                                <h4 className="font-bold text-gray-300 mb-3 flex items-center gap-2 text-base">
                                                                                    <Icons.ShoppingCart className="w-5 h-5 text-primary" />
                                                                                    {t('expanded.items_title', { count: rawData.items.length })}
                                                                                </h4>

                                                                                <div className="bg-black/40 rounded-xl overflow-hidden border border-white/5 shadow-xl">
                                                                                    <table className="w-full text-sm">
                                                                                        <thead className="bg-black/60 border-b border-white/10 text-muted-foreground font-bold">
                                                                                            <tr className="text-xs">
                                                                                                <th className={`px-4 py-3 ${isRTL ? 'text-right' : 'text-left'}`}>{t('expanded.item_name')}</th>
                                                                                                <th className="px-4 py-3 text-center">{t('expanded.item_qty')}</th>
                                                                                                <th className="px-4 py-3 text-center">{t('expanded.item_price')}</th>
                                                                                                <th className={`px-4 py-3 ${isRTL ? 'text-right' : 'text-left'}`}>{t('expanded.item_total')}</th>
                                                                                            </tr>
                                                                                        </thead>
                                                                                        <tbody className="divide-y divide-white/5">
                                                                                            {rawData.items.map((it, idx) => (
                                                                                                <tr key={idx} className="hover:bg-white/5 transition-all duration-200">
                                                                                                    <td className={`px-4 py-3 text-white font-medium ${isRTL ? 'text-right' : 'text-left'}`}>{it.name || t('expanded.unknown_item')}</td>
                                                                                                    <td className="px-4 py-3 text-center">
                                                                                                        <span className="font-mono text-gray-300 bg-white/5 px-2 py-1 rounded">
                                                                                                            {it.quantity || 0}
                                                                                                        </span>
                                                                                                    </td>
                                                                                                    <td className="px-4 py-3 text-center font-mono text-gray-300">
                                                                                                        {(it.unitPrice || 0).toLocaleString()}
                                                                                                    </td>
                                                                                                    <td className={`px-4 py-3 ${isRTL ? 'text-right' : 'text-left'} font-mono text-primary font-bold`}>
                                                                                                        {(it.quantity * it.unitPrice || 0).toLocaleString()}
                                                                                                    </td>
                                                                                                </tr>
                                                                                            ))}
                                                                                        </tbody>
                                                                                    </table>
                                                                                </div>

                                                                                {/* Financial Summary */}
                                                                                <div className="bg-black/40 rounded-xl p-4 border border-white/5 shadow-lg">
                                                                                    <div className="space-y-2 text-sm">
                                                                                        <div className="flex justify-between items-center transition-all hover:translate-x-1 duration-200">
                                                                                            <span className="text-muted-foreground">{t('expanded.subtotal')}</span>
                                                                                            <span className="font-mono text-foreground font-medium">{(rawData.subTotal || rawData.grandTotal || 0).toLocaleString()} EGP</span>
                                                                                        </div>

                                                                                        {hasDiscount && (
                                                                                            <div className="flex justify-between items-center text-amber-400/80 transition-all hover:translate-x-1 duration-200">
                                                                                                <span className="flex items-center gap-1">
                                                                                                    <Icons.Tag className="w-3 h-3" /> {t('expanded.discount')}
                                                                                                </span>
                                                                                                <span className="font-mono">- {rawData.discount.toLocaleString()} EGP</span>
                                                                                            </div>
                                                                                        )}

                                                                                        {hasTax && (
                                                                                            <div className="flex justify-between items-center text-blue-400/80 transition-all hover:translate-x-1 duration-200">
                                                                                                <span>{t('expanded.tax')}</span>
                                                                                                <span className="font-mono">+ {rawData.tax.toLocaleString()} EGP</span>
                                                                                            </div>
                                                                                        )}

                                                                                        <div className="flex justify-between items-center pt-2 border-t border-white/10 transition-all hover:translate-x-1 duration-200">
                                                                                            <span className={`font-bold ${isReturn ? 'text-red-400' : 'text-gray-300'}`}>{t('expanded.grand_total')}</span>
                                                                                            <span className={`font-mono font-bold text-lg ${isReturn ? 'text-red-400' : 'text-white'}`}>
                                                                                                {isReturn && '-'}
                                                                                                {(rawData.grandTotal || 0).toLocaleString()} EGP
                                                                                            </span>
                                                                                        </div>

                                                                                        <div className="flex justify-between items-center text-green-400/80 transition-all hover:translate-x-1 duration-200">
                                                                                            <span>{isReturn ? t('expanded.refunded') : t('expanded.paid')}</span>
                                                                                            <span className="font-mono">{(isReturn ? rawData.refundedAmount : rawData.paidAmount || 0).toLocaleString()} EGP</span>
                                                                                        </div>

                                                                                        {isPurchase && rawData.remainingAmount > 0 && (
                                                                                            <div className="flex justify-between items-center text-red-400/80 transition-all hover:translate-x-1 duration-200 animate-pulse">
                                                                                                <span>{t('expanded.remaining')}</span>
                                                                                                <span className="font-mono font-bold">{rawData.remainingAmount.toLocaleString()} EGP</span>
                                                                                            </div>
                                                                                        )}
                                                                                    </div>
                                                                                </div>

                                                                                {/* Notes Section */}
                                                                                {rawData.notes && (
                                                                                    <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-3">
                                                                                        <div className="flex items-start gap-2">
                                                                                            <Icons.FileText className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                                                                                            <div>
                                                                                                <p className="text-xs text-amber-400/70 font-bold mb-1">{t('expanded.notes')}</p>
                                                                                                <p className="text-sm text-gray-300">{rawData.notes}</p>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                )}

                                                                                {/* Actions */}
                                                                                <div className="flex justify-end gap-2 pt-2">
                                                                                    <Link
                                                                                        href={isPurchase ? `/dashboard/purchases/${rawData.id}` : `/dashboard/purchases/return/${rawData.id}`}
                                                                                        className="text-xs bg-primary/10 hover:bg-primary/20 hover:scale-105 px-4 py-2 rounded-lg text-primary transition-all duration-200 flex items-center gap-2 border border-primary/30 font-bold shadow-lg"
                                                                                        onClick={(e) => e.stopPropagation()}
                                                                                    >
                                                                                        <Icons.Eye className="w-3 h-3" />
                                                                                        {isReturn ? t('expanded.view_return') : t('expanded.view_full')}
                                                                                    </Link>
                                                                                </div>
                                                                            </div>
                                                                        ) : (
                                                                            <div className="text-center py-8 text-gray-500">
                                                                                <Icons.AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                                                                <p>{t('expanded.no_items')}</p>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </Fragment>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}
