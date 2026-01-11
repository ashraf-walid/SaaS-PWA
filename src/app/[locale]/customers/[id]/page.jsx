'use client';

import { useState, useEffect, use, Fragment } from 'react';
import { useRouter, Link } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import DashboardLayout from '@/app/components/DashboardLayout';
import { getCustomerById } from '@/app/core/services/customer.service';
import { getSales } from '@/app/core/services/sale.service';
import { getCustomerPaymentsByCustomerId } from '@/app/core/services/customerPayment.service';
import { useTranslations, useLocale } from 'next-intl';

export default function CustomerTransactionsPage({ params }) {
    const t = useTranslations('CustomerDetails');
    const locale = useLocale();
    const isRTL = locale === 'ar';

    const { id: customerId } = use(params);
    const router = useRouter();
    const [customer, setCustomer] = useState(null);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [expandedItemId, setExpandedItemId] = useState(null);
    const [stats, setStats] = useState({
        totalSales: 0,
        totalPaid: 0,
        totalRemaining: 0
    });

    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            try {
                const [custData, allSales, allPayments] = await Promise.all([
                    getCustomerById(customerId),
                    getSales(),
                    getCustomerPaymentsByCustomerId(customerId)
                ]);

                if (!custData) {
                    router.replace('/customers');
                    return;
                }

                setCustomer(custData);

                // Filter sales for this customer
                const customerSales = allSales
                    .filter(sale => sale.customerId === customerId);

                // Create Unified History
                const unifiedHistory = [
                    ...customerSales.map(s => ({
                        id: s.id,
                        type: 'SALE',
                        date: s.invoiceDate || s.createdAt,
                        amount: s.grandTotal,
                        paid: s.paidAmount,
                        remaining: s.remainingAmount,
                        reference: `#${s.invoiceNumber}`,
                        status: s.status,
                        raw: s
                    })),
                    ...allPayments.map(p => ({
                        id: p.id,
                        type: 'COLLECTION',
                        date: p.paymentDate || p.createdAt,
                        amount: p.amount,
                        paid: p.amount,
                        remaining: 0,
                        reference: p.paymentMethod === 'BANK_TRANSFER' ? t('ref_bank') :
                            p.paymentMethod === 'CHECK' ? t('ref_check') : t('ref_cash'),
                        status: 'COMPLETED',
                        raw: p
                    }))
                ].sort((a, b) => new Date(b.date) - new Date(a.date));

                setHistory(unifiedHistory);

                // Calculate stats
                const totalSales = customerSales.reduce((sum, s) => sum + (s.grandTotal || 0), 0);
                const paidOnInvoices = customerSales.reduce((sum, s) => sum + (s.paidAmount || 0), 0);
                const directCollectionsTotal = allPayments.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);

                const totalPaid = paidOnInvoices + directCollectionsTotal;
                const totalRemaining = totalSales - totalPaid;

                setStats({
                    totalSales,
                    totalPaid,
                    totalRemaining: totalRemaining > 0 ? totalRemaining : 0
                });

            } catch (err) {
                console.error("Load Error:", err);
            } finally {
                setLoading(false);
            }
        };

        loadData();
    }, [customerId, router, t]);

    if (loading) {
        return (
            <DashboardLayout>
                <div className="flex items-center justify-center min-h-[400px] flex-col gap-4">
                    <Icons.RefreshCw className="w-10 h-10 animate-spin text-primary/50" />
                    <p className="text-muted-foreground animate-pulse">{t('loading')}</p>
                </div>
            </DashboardLayout>
        );
    }

    if (!customer) return null;

    const balanceDisplay = customer.currentBalance === 0
        ? { text: '0.00', color: 'text-gray-400', label: t('balance_status.settled') }
        : customer.balanceType === 'DEBIT'
            ? { text: `${customer.currentBalance.toLocaleString()} EGP`, color: 'text-red-400', label: t('balance_status.debit') }
            : { text: `${customer.currentBalance.toLocaleString()} EGP`, color: 'text-green-400', label: t('balance_status.credit') };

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
                            <h1 className="text-3xl font-bold text-white">{customer.name}</h1>
                            <p className="text-sm text-gray-400">{t('subtitle')}</p>
                        </div>
                    </div>

                    <div className="flex gap-3">
                        <Link href={`/dashboard/sales/new?customerId=${customerId}`}>
                            <button className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-bold transition-all shadow-lg shadow-primary/25 flex items-center gap-2">
                                <Icons.Plus className="w-5 h-5" />
                                {t('new_invoice')}
                            </button>
                        </Link>
                    </div>
                </div>

                {/* Customer Info Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Basic Info */}
                    <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-4">
                        <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest">{t('contact_info')}</h3>
                        <div className="space-y-3">
                            <div className="flex items-center gap-3 text-gray-200">
                                <Icons.Phone className="w-5 h-5 text-primary" />
                                <span className="font-mono">{customer.phone || '---'}</span>
                            </div>
                            {customer.email && (
                                <div className="flex items-center gap-3 text-gray-200">
                                    <Icons.Email className="w-5 h-5 text-primary" />
                                    <span className="font-mono">{customer.email}</span>
                                </div>
                            )}
                            <div className="flex items-center gap-3 text-gray-200">
                                <Icons.MapPin className="w-5 h-5 text-primary" />
                                <span className="text-sm">{customer.address || t('address_none')}</span>
                            </div>
                        </div>
                    </div>

                    {/* Balance Status */}
                    <div className="glass-panel p-6 rounded-2xl border border-white/10 flex flex-col justify-center items-center text-center space-y-2">
                        <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest">{t('current_balance')}</h3>
                        <div className={`text-3xl font-black font-mono ${balanceDisplay.color}`}>
                            {balanceDisplay.text}
                        </div>
                        <span className="text-xs text-gray-500 font-bold px-3 py-1 bg-white/5 rounded-full">
                            {balanceDisplay.label}
                        </span>
                    </div>

                    {/* Stats Summary */}
                    <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-3">
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-gray-400">{t('stats.total_sales')}</span>
                            <span className="text-white font-bold font-mono">{stats.totalSales.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-gray-400">{t('stats.total_paid')}</span>
                            <span className="text-green-400 font-bold font-mono">{stats.totalPaid.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm border-t border-white/5 pt-2">
                            <span className="text-gray-400">{t('stats.total_remaining')}</span>
                            <span className="text-red-400 font-bold font-mono">{stats.totalRemaining.toLocaleString()}</span>
                        </div>
                    </div>
                </div>

                {/* Transactions History */}
                <div className="space-y-4">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <Icons.Receipt className="w-6 h-6 text-primary" />
                        {t('transactions_title')}
                    </h2>

                    <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden shadow-xl">
                        <div className="overflow-x-auto">
                            <table className={`w-full ${isRTL ? 'text-right' : 'text-left'} border-collapse`}>
                                <thead className="bg-black/40 border-b border-white/10">
                                    <tr>
                                        <th className="px-6 py-4 text-sm font-bold text-gray-300">{t('table.date')}</th>
                                        <th className="px-6 py-4 text-sm font-bold text-gray-300">{t('table.type')}</th>
                                        <th className="px-6 py-4 text-sm font-bold text-gray-300">{t('table.reference')}</th>
                                        <th className="px-6 py-4 text-center text-sm font-bold text-gray-300">{t('table.amount')}</th>
                                        <th className="px-6 py-4 text-center text-sm font-bold text-gray-300">{t('table.status')}</th>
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
                                            const isSale = item.type === 'SALE';
                                            const sale = item.raw;
                                            const hasItems = isSale && sale.items && sale.items.length > 0;
                                            const hasDiscount = isSale && sale.discount && sale.discount > 0;
                                            const hasTax = isSale && sale.tax && sale.tax > 0;

                                            return (
                                                <Fragment key={`${item.type}-${item.id}`}>
                                                    <tr
                                                        onClick={() => item.type === 'SALE' && toggleItem(item.id)}
                                                        className={`hover:bg-white/5 transition-all duration-200 ${item.type === 'SALE' ? 'cursor-pointer' : ''} ${isRTL ? 'border-r-4' : 'border-l-4'} ${isExpanded ? 'bg-white/5 border-primary shadow-lg' : 'border-transparent'
                                                            }`}
                                                    >
                                                        <td className="px-6 py-4 text-sm text-gray-400 font-mono">
                                                            {new Date(item.date).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US')}
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <div className="flex items-center gap-2">
                                                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isSale ? 'bg-blue-500/10 text-blue-400' : 'bg-green-500/10 text-green-400'
                                                                    }`}>
                                                                    {isSale ? <Icons.Receipt className="w-4 h-4" /> : <Icons.Banknote className="w-4 h-4" />}
                                                                </div>
                                                                <span className={`text-sm font-bold ${isSale ? 'text-blue-100' : 'text-green-100'
                                                                    }`}>
                                                                    {isSale ? t('type_sale') : t('type_collection')}
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            {isSale ? (
                                                                <span className="font-mono text-sm font-bold text-white">
                                                                    {item.reference}
                                                                </span>
                                                            ) : (
                                                                <span className="font-mono text-sm text-gray-300">{item.reference}</span>
                                                            )}
                                                        </td>
                                                        <td className="px-6 py-4 text-center font-mono font-bold text-white">
                                                            {item.amount.toLocaleString()}
                                                            <span className="text-[10px] text-gray-500 mx-1">{isSale ? t('amount_label.debit') : t('amount_label.credit')}</span>
                                                        </td>
                                                        <td className="px-6 py-4 text-center">
                                                            <span className={`px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase ${item.status === 'PAID' || item.status === 'COMPLETED' ? 'bg-green-500/10 text-green-400' :
                                                                item.status === 'PARTIAL' ? 'bg-amber-500/10 text-amber-400' :
                                                                    'bg-red-500/10 text-red-400'
                                                                }`}>
                                                                {item.status === 'PAID' ? t('status.completed') :
                                                                    item.status === 'COMPLETED' ? t('status.success') :
                                                                        item.status === 'PARTIAL' ? t('status.partial') : t('status.open')}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 text-left">
                                                            {isSale && (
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

                                                    {/* Expanded Details Row (For Sales Only) */}
                                                    {isExpanded && isSale && (
                                                        <tr className="bg-black/20">
                                                            <td colSpan="7" className="p-0 overflow-hidden">
                                                                <div
                                                                    className="animate-in slide-in-from-top-1 fade-in duration-500 ease-out"
                                                                    style={{
                                                                        animation: 'expandHeight 0.4s ease-out, fadeIn 0.3s ease-out'
                                                                    }}
                                                                >
                                                                    <div className="p-6 bg-gradient-to-br from-black/30 to-black/50 border-t border-b border-primary/20 backdrop-blur-sm">
                                                                        {/* Items Table */}
                                                                        {hasItems ? (
                                                                            <div className="space-y-4">
                                                                                <h4
                                                                                    className="font-bold text-gray-300 mb-3 flex items-center gap-2 text-base animate-in fade-in slide-in-from-left-2 duration-300"
                                                                                    style={{ animationDelay: '50ms' }}
                                                                                >
                                                                                    <Icons.ShoppingCart className="w-5 h-5 text-primary animate-in zoom-in duration-300" style={{ animationDelay: '100ms' }} />
                                                                                    {t('expanded.items_title', { count: sale.items.length })}
                                                                                </h4>

                                                                                <div
                                                                                    className="bg-black/40 rounded-xl overflow-hidden border border-white/5 shadow-xl animate-in fade-in zoom-in-95 duration-400"
                                                                                    style={{ animationDelay: '100ms' }}
                                                                                >
                                                                                    <table className="w-full">
                                                                                        <thead className="bg-black/60 border-b border-white/10">
                                                                                            <tr className="text-xs text-gray-400">
                                                                                                <th className={`px-4 py-3 ${isRTL ? 'text-right' : 'text-left'} font-bold`}>{t('expanded.item_name')}</th>
                                                                                                <th className="px-4 py-3 text-center font-bold">{t('expanded.item_qty')}</th>
                                                                                                <th className="px-4 py-3 text-center font-bold">{t('expanded.item_price')}</th>
                                                                                                <th className={`px-4 py-3 ${isRTL ? 'text-right' : 'text-left'} font-bold`}>{t('expanded.item_total')}</th>
                                                                                            </tr>
                                                                                        </thead>
                                                                                        <tbody className="divide-y divide-white/5">
                                                                                            {sale.items.map((item, idx) => (
                                                                                                <tr
                                                                                                    key={idx}
                                                                                                    className="hover:bg-white/5 transition-all duration-200 animate-in fade-in slide-in-from-right-1"
                                                                                                    style={{ animationDelay: `${150 + idx * 50}ms` }}
                                                                                                >
                                                                                                    <td className={`px-4 py-3 text-white font-medium ${isRTL ? 'text-right' : 'text-left'}`}>{item.name || t('expanded.unknown_item')}</td>
                                                                                                    <td className="px-4 py-3 text-center">
                                                                                                        <span className="font-mono text-gray-300 bg-white/5 px-2 py-1 rounded transition-colors hover:bg-white/10">
                                                                                                            {item.quantity || 0}
                                                                                                        </span>
                                                                                                    </td>
                                                                                                    <td className="px-4 py-3 text-center font-mono text-gray-300">
                                                                                                        {(item.unitPrice || 0).toLocaleString()}
                                                                                                    </td>
                                                                                                    <td className={`px-4 py-3 ${isRTL ? 'text-right' : 'text-left'} font-mono text-primary font-bold`}>
                                                                                                        {(item.total || 0).toLocaleString()}
                                                                                                    </td>
                                                                                                </tr>
                                                                                            ))}
                                                                                        </tbody>
                                                                                    </table>
                                                                                </div>

                                                                                {/* Financial Summary */}
                                                                                <div
                                                                                    className="bg-black/40 rounded-xl p-4 border border-white/5 shadow-lg animate-in fade-in slide-in-from-bottom-2 duration-400"
                                                                                    style={{ animationDelay: `${200 + sale.items.length * 50}ms` }}
                                                                                >
                                                                                    <div className="space-y-2 text-sm">
                                                                                        <div className="flex justify-between items-center transition-all hover:translate-x-1 duration-200">
                                                                                            <span className="text-gray-400">{t('expanded.subtotal')}</span>
                                                                                            <span className="font-mono text-white">{(sale.subTotal || 0).toLocaleString()} EGP</span>
                                                                                        </div>

                                                                                        {hasDiscount && (
                                                                                            <div className="flex justify-between items-center text-amber-400/80 transition-all hover:translate-x-1 duration-200">
                                                                                                <span className="flex items-center gap-1">
                                                                                                    <Icons.Tag className="w-3 h-3 animate-pulse" /> {t('expanded.discount')}
                                                                                                </span>
                                                                                                <span className="font-mono">- {sale.discount.toLocaleString()} EGP</span>
                                                                                            </div>
                                                                                        )}

                                                                                        {hasTax && (
                                                                                            <div className="flex justify-between items-center text-blue-400/80 transition-all hover:translate-x-1 duration-200">
                                                                                                <span>{t('expanded.tax')}</span>
                                                                                                <span className="font-mono">+ {sale.tax.toLocaleString()} EGP</span>
                                                                                            </div>
                                                                                        )}

                                                                                        <div className="flex justify-between items-center pt-2 border-t border-white/10 transition-all hover:translate-x-1 duration-200">
                                                                                            <span className="font-bold text-gray-300">{t('expanded.grand_total')}</span>
                                                                                            <span className="font-mono font-bold text-white text-lg">
                                                                                                {(sale.grandTotal || 0).toLocaleString()} EGP
                                                                                            </span>
                                                                                        </div>

                                                                                        <div className="flex justify-between items-center text-green-400/80 transition-all hover:translate-x-1 duration-200">
                                                                                            <span>{t('expanded.paid')}</span>
                                                                                            <span className="font-mono">{(sale.paidAmount || 0).toLocaleString()} EGP</span>
                                                                                        </div>

                                                                                        {sale.remainingAmount > 0 && (
                                                                                            <div className="flex justify-between items-center text-red-400/80 transition-all hover:translate-x-1 duration-200 animate-pulse">
                                                                                                <span>{t('expanded.remaining')}</span>
                                                                                                <span className="font-mono font-bold">{sale.remainingAmount.toLocaleString()} EGP</span>
                                                                                            </div>
                                                                                        )}
                                                                                    </div>
                                                                                </div>

                                                                                {/* Notes Section */}
                                                                                {sale.notes && (
                                                                                    <div
                                                                                        className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-3 animate-in fade-in zoom-in-95 duration-400"
                                                                                        style={{ animationDelay: `${250 + sale.items.length * 50}ms` }}
                                                                                    >
                                                                                        <div className="flex items-start gap-2">
                                                                                            <Icons.FileText className="w-4 h-4 text-amber-400 mt-0.5 shrink-0 animate-bounce" style={{ animationDuration: '2s' }} />
                                                                                            <div>
                                                                                                <p className="text-xs text-amber-400/70 font-bold mb-1">{t('expanded.notes')}</p>
                                                                                                <p className="text-sm text-gray-300">{sale.notes}</p>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                )}

                                                                                {/* Actions */}
                                                                                <div
                                                                                    className="flex justify-end gap-2 pt-2 animate-in fade-in slide-in-from-bottom-1 duration-400"
                                                                                    style={{ animationDelay: `${300 + sale.items.length * 50}ms` }}
                                                                                >
                                                                                    <Link
                                                                                        href={`/dashboard/sales/${sale.id}`}
                                                                                        className="text-xs bg-primary/10 hover:bg-primary/20 hover:scale-105 px-4 py-2 rounded-lg text-primary transition-all duration-200 flex items-center gap-2 border border-primary/30 font-bold shadow-lg hover:shadow-primary/20"
                                                                                        onClick={(e) => e.stopPropagation()}
                                                                                    >
                                                                                        <Icons.Eye className="w-3 h-3" />
                                                                                        {t('expanded.view_full')}
                                                                                    </Link>
                                                                                </div>
                                                                            </div>
                                                                        ) : (
                                                                            <div className="text-center py-8 text-gray-500 animate-in fade-in zoom-in duration-400">
                                                                                <Icons.AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-50 animate-pulse" />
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

