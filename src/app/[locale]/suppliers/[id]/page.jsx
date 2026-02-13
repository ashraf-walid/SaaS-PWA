'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import DashboardLayout from '@/app/components/DashboardLayout';
import { getSupplierById } from '@/app/core/services/supplier.service';
import { getPurchases } from '@/app/core/services/purchase.service';
import { getSupplierPaymentsBySupplierId } from '@/app/core/services/supplierPayment.service';
import { Link } from '@/i18n/navigation';
import { useTranslations, useLocale } from 'next-intl';

import { useParams } from 'next/navigation';

export default function SupplierStatementPage({ params }) {
    const paramsValues = use(params);
    const clientParams = useParams();
    const id = (paramsValues?.id === 'OFFLINE_CACHE' || !paramsValues?.id)
        ? (clientParams?.id || paramsValues?.id)
        : paramsValues.id;
    const supplierId = id;
    const router = useRouter();
    const t = useTranslations('SupplierStatement');
    const commonT = useTranslations('Common');
    const locale = useLocale();
    const isRTL = locale === 'ar';

    const [supplier, setSupplier] = useState(null);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        totalPurchases: 0,
        totalPaid: 0,
        totalRemaining: 0
    });

    useEffect(() => {
        const loadData = async () => {
            if (!supplierId || supplierId === 'OFFLINE_CACHE') {
                return;
            }
            setLoading(true);
            try {
                const [supData, allPurchases, allPayments] = await Promise.all([
                    getSupplierById(supplierId),
                    getPurchases(),
                    getSupplierPaymentsBySupplierId(supplierId)
                ]);

                if (!supData) {
                    router.replace('/suppliers');
                    return;
                }

                setSupplier(supData);

                // Filter purchases for this supplier
                const supplierPurchases = allPurchases
                    .filter(p => p.supplierId === supplierId);

                // Create Unified History
                const unifiedHistory = [
                    ...supplierPurchases.map(p => ({
                        id: p.id,
                        type: 'PURCHASE',
                        date: p.invoiceDate || p.createdAt,
                        amount: p.grandTotal, // This increases debt
                        paid: p.paidAmount,
                        remaining: p.remainingAmount,
                        reference: p.invoiceNumber ? `#${p.invoiceNumber}` : '---',
                        status: p.status,
                        raw: p
                    })),
                    ...allPayments.map(p => ({
                        id: p.id,
                        type: 'PAYMENT',
                        date: p.paymentDate || p.createdAt,
                        amount: p.amount, // This decreases debt
                        paid: p.amount,
                        remaining: 0,
                        reference: p.paymentMethod === 'BANK_TRANSFER' ? t('payment_methods.bank_transfer') :
                            p.paymentMethod === 'CHECK' ? t('payment_methods.check') : t('payment_methods.cash'),
                        status: 'COMPLETED', // Payments are usually completed immediately
                        raw: p
                    }))
                ].sort((a, b) => new Date(b.date) - new Date(a.date)); // Sort Descending

                setHistory(unifiedHistory);

                // Calculate stats
                // 1. Total Purchases Value
                const totalPurchases = supplierPurchases.reduce((sum, p) => sum + (p.grandTotal || 0), 0);

                // 2. Total Paid (From Invoices + Direct Payments)
                const paymentsFromInvoices = supplierPurchases.reduce((sum, p) => sum + (p.paidAmount || 0), 0);
                const directPaymentsTotal = allPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
                const totalPaid = paymentsFromInvoices + directPaymentsTotal;

                // 3. Total Remaining (Logic: Purchases - Paid)
                // Note: This relies on the history. Ideally, supplier.currentBalance is the source of truth for debt.
                // We will sync totalRemaining with the calculated debt, but we must respect openingBalance if exists.

                // Let's use the explicit logic: "How much is remaining on these invoices?" minus "How much direct payments covered?"
                // But simplified: Total Debt = Total Purchases - Total Paid.

                // However, user specifically asked for "Total Remaining" to reflect reality.
                // If we have opening balance (debt), it adds to purchases effect.

                let calculatedRemaining = totalPurchases - totalPaid;

                // Correction based on Opening Balance logic if we wanted exact match with currentBalance
                // But for "Stats" card, simple Purchase vs Paid view is usually expected.
                // If the user wants the "Net Debt", we should probably use supplier.currentBalance directly
                // or ensure this calculatedRemaining matches.

                // Given the User Request: "Must reflect real value after payment", relying on (Purchases - All Payments) is safer 
                // than summing (p.remainingAmount) because p.remainingAmount on invoices IS NOT UPDATED when a direct payment is made.

                setStats({
                    totalPurchases,
                    totalPaid,
                    totalRemaining: calculatedRemaining > 0 ? calculatedRemaining : 0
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
                    <p className="text-muted-foreground font-medium">System is resolving offline data...</p>
                </div>
            </DashboardLayout>
        );
    }

    if (!supplier) {
        return (
            <DashboardLayout>
                <div className="p-8 text-center space-y-4">
                    <div className="bg-red-500/10 border border-red-500/20 p-6 rounded-2xl max-w-lg mx-auto">
                        <p className="text-red-500 font-bold text-xl mb-2">{t('not_found')}</p>
                        <p className="text-sm text-muted-foreground font-mono">Reference: {supplierId}</p>
                    </div>
                    <button onClick={() => router.back()} className="text-primary hover:underline font-bold transition-all px-8 py-2 bg-primary/10 rounded-full">{commonT('back')}</button>
                </div>
            </DashboardLayout>
        );
    }

    const balanceDisplay = supplier.currentBalance === 0
        ? { text: '0.00', color: 'text-gray-400', label: t('balance_status.settled') }
        : supplier.balanceType === 'DEBIT'
            ? { text: `${supplier.currentBalance.toLocaleString()} ${commonT('currency_egp')}`, color: 'text-green-400', label: t('balance_status.debit') }
            : { text: `${supplier.currentBalance.toLocaleString()} ${commonT('currency_egp')}`, color: 'text-red-400', label: t('balance_status.credit') };

    return (
        <DashboardLayout>
            <div className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => router.back()}
                            className="w-10 h-10 bg-white/5 hover:bg-white/10 dark:bg-white/5 dark:hover:bg-white/10 rounded-xl flex items-center justify-center text-muted-foreground transition-colors"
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
                            <button className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold transition-all shadow-lg shadow-blue-600/25 flex items-center gap-2">
                                <Icons.Plus className="w-5 h-5" />
                                {t('new_purchase_invoice')}
                            </button>
                        </Link>
                    </div>
                </div>

                {/* Info Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Basic Info */}
                    <div className="bg-card p-6 rounded-2xl border border-border space-y-4 shadow-sm">
                        <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-widest">{t('supplier_info')}</h3>
                        <div className="space-y-3">
                            <div className="flex items-center gap-3 text-foreground">
                                <Icons.Building className="w-5 h-5 text-primary" />
                                <span>{supplier.companyName || t('individual_supplier')}</span>
                            </div>
                            <div className="flex items-center gap-3 text-foreground">
                                <Icons.Phone className="w-5 h-5 text-primary" />
                                <span>{supplier.phone || '---'}</span>
                            </div>
                            {supplier.email && (
                                <div className="flex items-center gap-3 text-foreground">
                                    <Icons.Email className="w-5 h-5 text-primary" />
                                    <span>{supplier.email}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Balance */}
                    <div className="bg-card p-6 rounded-2xl border border-border flex flex-col justify-center items-center text-center space-y-2 shadow-sm">
                        <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-widest">{t('current_balance')}</h3>
                        <div className={`text-3xl font-black font-mono ${balanceDisplay.color}`}>
                            {balanceDisplay.text}
                        </div>
                        <span className="text-xs text-muted-foreground font-bold px-3 py-1 bg-muted rounded-full">
                            {balanceDisplay.label}
                        </span>
                    </div>

                    {/* Stats */}
                    <div className="bg-card p-6 rounded-2xl border border-border space-y-3 shadow-sm">
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-muted-foreground">{t('stats.total_purchases')}:</span>
                            <span className="text-foreground font-bold font-mono">{stats.totalPurchases.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-muted-foreground">{t('stats.total_paid')}:</span>
                            <span className="text-green-600 dark:text-green-400 font-bold font-mono">{stats.totalPaid.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm border-t border-border pt-2">
                            <span className="text-muted-foreground">{t('stats.total_remaining')}:</span>
                            <span className="text-red-500 font-bold font-mono">{stats.totalRemaining.toLocaleString()}</span>
                        </div>
                    </div>
                </div>

                {/* History */}
                <div className="space-y-4">
                    <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                        <Icons.ShoppingCart className="w-6 h-6 text-primary" />
                        {t('transaction_history_title')}
                    </h2>

                    <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
                        <div className="overflow-x-auto">
                            <table className={`w-full ${isRTL ? 'text-right' : 'text-left'} border-collapse`}>
                                <thead className="bg-muted/50 border-b border-border">
                                    <tr>
                                        <th className="px-6 py-4 text-sm font-bold text-muted-foreground">{t('table.date')}</th>
                                        <th className="px-6 py-4 text-sm font-bold text-muted-foreground">{t('table.type')}</th>
                                        <th className="px-6 py-4 text-sm font-bold text-muted-foreground">{t('table.details')}</th>
                                        <th className="px-6 py-4 text-center text-sm font-bold text-muted-foreground">{t('table.amount')}</th>
                                        <th className="px-6 py-4 text-center text-sm font-bold text-muted-foreground">{t('table.status')}</th>
                                        <th className="px-6 py-4"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {history.length === 0 ? (
                                        <tr>
                                            <td colSpan="6" className="px-6 py-20 text-center text-muted-foreground">
                                                {t('no_transactions')}
                                            </td>
                                        </tr>
                                    ) : (
                                        history.map((item) => (
                                            <tr key={`${item.type}-${item.id}`} className="hover:bg-muted/50 transition-colors group">
                                                <td className="px-6 py-4 text-sm text-foreground">
                                                    {new Date(item.date).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US')}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${item.type === 'PURCHASE' ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400' : 'bg-green-500/10 text-green-600 dark:text-green-400'
                                                            }`}>
                                                            {item.type === 'PURCHASE' ? <Icons.ShoppingCart className="w-4 h-4" /> : <Icons.Banknote className="w-4 h-4" />}
                                                        </div>
                                                        <span className={`text-sm font-bold ${item.type === 'PURCHASE' ? 'text-blue-700 dark:text-blue-100' : 'text-green-700 dark:text-green-100'
                                                            }`}>
                                                            {item.type === 'PURCHASE' ? t('types.purchase_invoice') : t('types.payment')}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    {item.type === 'PURCHASE' ? (
                                                        <Link href={`/dashboard/purchases/${item.id}`} className="font-mono text-sm font-bold text-foreground hover:text-primary transition-colors">
                                                            {item.reference}
                                                        </Link>
                                                    ) : (
                                                        <span className="font-mono text-sm text-muted-foreground">{item.reference}</span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className={`font-mono font-bold ${item.type === 'PURCHASE' ? 'text-foreground' : 'text-green-600 dark:text-green-400'
                                                        }`}>
                                                        {item.amount.toLocaleString()}
                                                    </span>
                                                    <span className="text-xs text-muted-foreground mx-1">{item.type === 'PURCHASE' ? t('amount_label.debit') : t('amount_label.credit')}</span>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className={`px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase ${item.status === 'PAID' || item.status === 'COMPLETED' ? 'bg-green-500/10 text-green-600 dark:text-green-400' :
                                                        item.status === 'PARTIAL' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' : 'bg-red-500/10 text-red-600 dark:text-red-400'
                                                        }`}>
                                                        {item.status === 'PAID' ? t('status.completed') :
                                                            item.status === 'COMPLETED' ? t('status.success') :
                                                                item.status === 'PARTIAL' ? t('status.partial') : t('status.open')}
                                                    </span>
                                                </td>
                                                <td className={`px-6 py-4 ${isRTL ? 'text-left' : 'text-right'}`}>
                                                    {item.type === 'PURCHASE' && (
                                                        <Link
                                                            href={`/dashboard/purchases/${item.id}`}
                                                            className="p-2 hover:bg-primary/20 text-muted-foreground hover:text-primary rounded-lg transition-all inline-flex"
                                                        >
                                                            <Icons.Eye className="w-5 h-5" />
                                                        </Link>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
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
