'use client';

import { useState, useEffect, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import Icons from '@/components/Icons';
import { getProfitReport } from '@/app/core/services/profit.service';
import ProtectedRoute from '@/components/ProtectedRoute';

export default function ProfitReportPage() {
    const t = useTranslations('Reports.profit');
    const ct = useTranslations('Common');

    const [loading, setLoading] = useState(true);
    const [reportData, setReportData] = useState(null);
    const [period, setPeriod] = useState('this_month');
    const [customRange, setCustomRange] = useState({ start: '', end: '' });

    // Date calculations
    const getDateRange = () => {
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth(), 1);
        const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

        if (period === 'this_month') {
            return {
                startMs: start.getTime(),
                endMs: end.getTime()
            };
        } else if (period === 'last_month') {
            const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
            return {
                startMs: lastMonthStart.getTime(),
                endMs: lastMonthEnd.getTime()
            };
        } else if (period === 'this_year') {
            const thisYearStart = new Date(now.getFullYear(), 0, 1);
            const thisYearEnd = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
            return {
                startMs: thisYearStart.getTime(),
                endMs: thisYearEnd.getTime()
            };
        } else if (period === 'custom' && customRange.start && customRange.end) {
            const startD = new Date(customRange.start);
            const endD = new Date(customRange.end);
            endD.setHours(23, 59, 59, 999);
            return {
                startMs: startD.getTime(),
                endMs: endD.getTime()
            };
        }
        
        return { startMs: start.getTime(), endMs: end.getTime() };
    };

    const loadData = async () => {
        setLoading(true);
        const { startMs, endMs } = getDateRange();
        const result = await getProfitReport(startMs, endMs);
        if (result.success) {
            setReportData(result.data);
        }
        setLoading(false);
    };

    useEffect(() => {
        if (period !== 'custom') {
            loadData();
        }
    }, [period]);

    const formatCurrency = (value) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'EGP'
        }).format(value || 0).replace('EGP', 'EGP ');
    };

    return (
        <ProtectedRoute resource="reports" action="view">
            <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-black text-foreground">{t('title')}</h1>
                    <p className="text-muted-foreground mt-1">{t('description')}</p>
                </div>
            </div>

            {/* Filter */}
            <div className="bg-card border border-border/50 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row flex-wrap items-center gap-4">
                <div className="flex bg-muted/30 p-1 rounded-xl">
                    {['this_month', 'last_month', 'this_year', 'custom'].map((p) => (
                        <button
                            key={p}
                            onClick={() => setPeriod(p)}
                            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                                period === p
                                    ? 'bg-primary text-primary-foreground shadow-md'
                                    : 'text-muted-foreground hover:bg-black/5 dark:hover:bg-white/5'
                            }`}
                        >
                            {t(p)}
                        </button>
                    ))}
                </div>

                {period === 'custom' && (
                    <div className="flex items-center gap-2">
                        <input
                            type="date"
                            value={customRange.start}
                            onChange={(e) => setCustomRange({ ...customRange, start: e.target.value })}
                            className="bg-transparent border border-border/50 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary"
                        />
                        <span className="text-muted-foreground">-</span>
                        <input
                            type="date"
                            value={customRange.end}
                            onChange={(e) => setCustomRange({ ...customRange, end: e.target.value })}
                            className="bg-transparent border border-border/50 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary"
                        />
                        <button
                            onClick={loadData}
                            disabled={!customRange.start || !customRange.end}
                            className="px-4 py-2 bg-secondary text-secondary-foreground rounded-lg font-bold hover:brightness-110 disabled:opacity-50"
                        >
                            {ct('search')}
                        </button>
                    </div>
                )}
            </div>

            {loading ? (
                <div className="flex items-center justify-center p-20">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                </div>
            ) : reportData ? (
                <div className="space-y-6">
                    {/* Main Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* Gross Profit */}
                        <div className="bg-card border border-border/50 rounded-2xl p-5 shadow-sm relative overflow-hidden group">
                            <div className="absolute top-0 right-0 p-4 opacity-10 transform translate-x-4 -translate-y-4 group-hover:scale-110 transition-transform">
                                <Icons.TrendingUp size={80} />
                            </div>
                            <h3 className="text-muted-foreground font-medium mb-1">{t('gross_profit')}</h3>
                            <p className="text-2xl font-black text-emerald-500" dir="ltr">{formatCurrency(reportData.grossProfit)}</p>
                            <p className="text-xs text-muted-foreground mt-3 flex justify-between">
                                <span>{t('total_sales_amount')}:</span>
                                <strong className="text-foreground">{formatCurrency(reportData.totalSalesAmount)}</strong>
                            </p>
                        </div>

                        {/* Expenses */}
                        <div className="bg-card border border-border/50 rounded-2xl p-5 shadow-sm relative overflow-hidden group">
                            <div className="absolute top-0 right-0 p-4 opacity-10 transform translate-x-4 -translate-y-4 group-hover:scale-110 transition-transform">
                                <Icons.Receipt size={80} />
                            </div>
                            <h3 className="text-muted-foreground font-medium mb-1">{t('total_expenses')}</h3>
                            <p className="text-2xl font-black text-rose-500" dir="ltr">{formatCurrency(reportData.totalExpenses)}</p>
                            <p className="text-xs text-muted-foreground mt-3 flex justify-between">
                                <span>{t('total_returns_amount')}:</span>
                                <strong className="text-foreground">{formatCurrency(reportData.totalReturnsAmount)}</strong>
                            </p>
                        </div>

                        {/* Net Profit - Highlighted */}
                        <div className="bg-linear-to-br from-primary/70 to-primary/10 lg:col-span-2 text-primary-foreground border border-gray-800 rounded-2xl p-6 relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-4 opacity-20 transform translate-x-4 -translate-y-4">
                                <Icons.Activity size={100} />
                            </div>
                            <h3 className="text-primary-foreground/80 font-medium mb-1 flex items-center gap-2">
                                <Icons.Wallet size={18} />
                                {t('net_profit')}
                            </h3>
                            <div className="mt-2 text-4xl font-black" dir="ltr">
                                {formatCurrency(reportData.netProfit)}
                            </div>
                            <div className="mt-4 flex gap-4 text-sm font-medium">
                                <div className="bg-black/10 px-3 py-1.5 rounded-lg backdrop-blur-sm">
                                    {t('profit_margin')}: {reportData.totalSalesAmount > 0 ? ((reportData.netProfit / reportData.totalSalesAmount) * 100).toFixed(1) : 0}%
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Meta Stats */}
                    <h3 className="text-lg font-bold text-foreground mt-4 mb-2">{t('summary')}</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                        <div className="bg-card border border-border/50 rounded-xl p-4 flex items-center gap-4">
                            <div className="p-3 bg-blue-500/10 text-blue-500 rounded-lg">
                                <Icons.ShoppingCart size={24} />
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground">{t('sales_count')}</p>
                                <p className="text-lg font-black">{reportData.counts.sales}</p>
                            </div>
                        </div>
                        <div className="bg-card border border-border/50 rounded-xl p-4 flex items-center gap-4">
                            <div className="p-3 bg-amber-500/10 text-amber-500 rounded-lg">
                                <Icons.CornerUpLeft size={24} />
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground">{t('returns_count')}</p>
                                <p className="text-lg font-black">{reportData.counts.returns}</p>
                            </div>
                        </div>
                        <div className="bg-card border border-border/50 rounded-xl p-4 flex items-center gap-4">
                            <div className="p-3 bg-rose-500/10 text-rose-500 rounded-lg">
                                <Icons.Receipt size={24} />
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground">{t('total_expenses')}</p>
                                <p className="text-lg font-black">{reportData.counts.expenses}</p>
                            </div>
                        </div>
                        {reportData.counts.reconciliations > 0 && (
                            <div className="bg-card border border-border/50 rounded-xl p-4 flex items-center gap-4 sm:col-span-3">
                                <div className={`p-3 rounded-lg ${reportData.reconciliationNetImpact >= 0 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'}`}>
                                    <Icons.ClipboardList size={24} />
                                </div>
                                <div className="flex-1">
                                    <p className="text-xs text-muted-foreground">{t('reconciliation_impact')}</p>
                                    <p className="text-lg font-black">{reportData.counts.reconciliations} {t('reconciliation_count_unit')}</p>
                                </div>
                                <div className="text-right" dir="ltr">
                                    <p className={`text-sm font-black ${reportData.reconciliationNetImpact >= 0 ? 'text-emerald-500' : 'text-amber-500'}`}>
                                        {reportData.reconciliationNetImpact >= 0 ? '+' : ''}{formatCurrency(reportData.reconciliationNetImpact)}
                                    </p>
                                    <p className="text-[10px] text-muted-foreground">
                                        +{formatCurrency(reportData.reconciliationGains)} / -{formatCurrency(reportData.reconciliationLosses)}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Calculation Breakdown Table */}
                    <div className="bg-card border border-border/50 rounded-2xl overflow-hidden shadow-sm">
                        <div className="px-6 py-4 bg-muted/20 border-b border-border/50">
                            <h3 className="font-bold text-foreground flex items-center gap-2">
                                <Icons.Calculator size={18} className="text-primary" />
                                {t('calculation_breakdown')}
                            </h3>
                        </div>
                        <div className="p-0 overflow-x-auto">
                            <table className="w-full text-sm text-right rtl">
                                <thead className="bg-muted/30 text-muted-foreground text-xs uppercase font-black tracking-widest border-b border-border/30">
                                    <tr>
                                        <th className="px-6 py-3 font-bold">{ct('name') || 'Item'}</th>
                                        <th className="px-6 py-3 font-bold">{ct('amount') || 'Amount'}</th>
                                        <th className="px-6 py-3 font-bold text-center">+/-</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/20">
                                    <tr className="hover:bg-muted/10 transition-colors">
                                        <td className="px-6 py-4 font-medium text-foreground">{t('total_sales_profit')}</td>
                                        <td className="px-6 py-4 font-mono font-bold text-emerald-600" dir="ltr">{formatCurrency(reportData.totalSalesProfit)}</td>
                                        <td className="px-6 py-4 text-center font-black text-emerald-500 text-lg">+</td>
                                    </tr>
                                    <tr className="hover:bg-muted/10 transition-colors">
                                        <td className="px-6 py-4 font-medium text-foreground">{t('total_returns_profit_reversed')}</td>
                                        <td className="px-6 py-4 font-mono font-bold text-rose-600" dir="ltr">{formatCurrency(reportData.totalReturnsProfitReversed)}</td>
                                        <td className="px-6 py-4 text-center font-black text-rose-500 text-lg">-</td>
                                    </tr>
                                    <tr className="bg-muted/10">
                                        <td className="px-6 py-4 font-black text-foreground">{t('gross_profit')}</td>
                                        <td className="px-6 py-4 font-mono font-black text-foreground text-lg" dir="ltr">{formatCurrency(reportData.grossProfit)}</td>
                                        <td className="px-6 py-4 text-center font-black text-foreground text-lg">=</td>
                                    </tr>
                                    <tr className="hover:bg-muted/10 transition-colors">
                                        <td className="px-6 py-4 font-medium text-foreground">{t('total_expenses')}</td>
                                        <td className="px-6 py-4 font-mono font-bold text-rose-600" dir="ltr">{formatCurrency(reportData.totalExpenses)}</td>
                                        <td className="px-6 py-4 text-center font-black text-rose-500 text-lg">-</td>
                                    </tr>
                                    {reportData.reconciliationNetImpact !== 0 && (
                                        <tr className="hover:bg-muted/10 transition-colors">
                                            <td className="px-6 py-4 font-medium text-foreground">
                                                {t('reconciliation_impact')}
                                                <span className="ms-2 text-[10px] text-muted-foreground font-normal">
                                                    (+{formatCurrency(reportData.reconciliationGains)} / -{formatCurrency(reportData.reconciliationLosses)})
                                                </span>
                                            </td>
                                            <td className={`px-6 py-4 font-mono font-bold ${reportData.reconciliationNetImpact >= 0 ? 'text-emerald-600' : 'text-amber-600'}`} dir="ltr">
                                                {formatCurrency(Math.abs(reportData.reconciliationNetImpact))}
                                            </td>
                                            <td className={`px-6 py-4 text-center font-black text-lg ${reportData.reconciliationNetImpact >= 0 ? 'text-emerald-500' : 'text-amber-500'}`}>
                                                {reportData.reconciliationNetImpact >= 0 ? '+' : '-'}
                                            </td>
                                        </tr>
                                    )}
                                    <tr className="bg-primary/5 border-primary/20">
                                        <td className="px-6 py-5 font-black text-primary text-lg">{t('net_profit')}</td>
                                        <td className="px-6 py-5 font-mono font-black text-primary text-2xl" dir="ltr">{formatCurrency(reportData.netProfit)}</td>
                                        <td className="px-6 py-5 text-center font-black text-primary text-xl">=</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <div className="px-6 py-3 bg-muted/5 text-[10px] text-muted-foreground italic">
                            * {t('gross_profit')} = {t('total_sales_profit')} - {t('total_returns_profit_reversed')}
                            {reportData.reconciliationNetImpact !== 0 && (
                                <span> &nbsp;|&nbsp; {t('net_profit')} = {t('gross_profit')} {reportData.reconciliationNetImpact >= 0 ? '+' : '-'} {t('reconciliation_impact')} - {t('total_expenses')}</span>
                            )}
                        </div>
                    </div>
                </div>
            ) : (
                <div className="text-center py-20 text-muted-foreground">
                    <Icons.Inbox className="mx-auto w-12 h-12 mb-4 opacity-20" />
                    <p>{t('no_data')}</p>
                </div>
            )}
        </div>
      </ProtectedRoute>
    );
}

