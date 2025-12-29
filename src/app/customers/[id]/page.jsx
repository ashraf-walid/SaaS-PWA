'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import Icons from '@/components/Icons';
import DashboardLayout from '@/app/components/DashboardLayout';
import { getCustomerById } from '@/app/core/services/customer.service';
import { getSales } from '@/app/core/services/sale.service';
import Link from 'next/link';

export default function CustomerTransactionsPage({ params }) {
    const { id: customerId } = use(params);
    const router = useRouter();
    const [customer, setCustomer] = useState(null);
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        totalSales: 0,
        totalPaid: 0,
        totalRemaining: 0
    });

    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            try {
                const [custData, allSales] = await Promise.all([
                    getCustomerById(customerId),
                    getSales()
                ]);

                if (!custData) {
                    router.replace('/customers');
                    return;
                }

                setCustomer(custData);

                // Filter sales for this customer
                const customerSales = allSales
                    .filter(sale => sale.customerId === customerId)
                    .sort((a, b) => b.createdAt - a.createdAt);

                setTransactions(customerSales);

                // Calculate stats
                const totals = customerSales.reduce((acc, sale) => {
                    acc.totalSales += (sale.grandTotal || 0);
                    acc.totalPaid += (sale.paidAmount || 0);
                    acc.totalRemaining += (sale.remainingAmount || 0);
                    return acc;
                }, { totalSales: 0, totalPaid: 0, totalRemaining: 0 });

                setStats(totals);

            } catch (err) {
                console.error("Load Error:", err);
            } finally {
                setLoading(false);
            }
        };

        loadData();
    }, [customerId, router]);

    if (loading) {
        return (
            <DashboardLayout>
                <div className="flex items-center justify-center min-h-[400px]">
                    <Icons.RefreshCw className="w-10 h-10 animate-spin text-primary/50" />
                </div>
            </DashboardLayout>
        );
    }

    if (!customer) return null;

    const balanceDisplay = customer.currentBalance === 0
        ? { text: '0.00', color: 'text-gray-400', label: 'خالص' }
        : customer.balanceType === 'DEBIT'
            ? { text: `${customer.currentBalance.toLocaleString()} EGP`, color: 'text-red-400', label: 'مدين (عليه)' }
            : { text: `${customer.currentBalance.toLocaleString()} EGP`, color: 'text-green-400', label: 'دائن (له)' };

    return (
        <DashboardLayout>
            <div className="space-y-6" dir="rtl">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => router.back()}
                            className="w-10 h-10 bg-white/5 hover:bg-white/10 rounded-xl flex items-center justify-center text-gray-400 transition-colors"
                        >
                            <Icons.ArrowRight className="w-6 h-6" />
                        </button>
                        <div>
                            <h1 className="text-3xl font-bold text-white">{customer.name}</h1>
                            <p className="text-sm text-gray-400">سجل المعاملات والمدفوعات</p>
                        </div>
                    </div>

                    <div className="flex gap-3">
                        <Link href={`/dashboard/sales/new?customerId=${customerId}`}>
                            <button className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-bold transition-all shadow-lg shadow-primary/25 flex items-center gap-2">
                                <Icons.Plus className="w-5 h-5" />
                                فاتورة جديدة للعميل
                            </button>
                        </Link>
                    </div>
                </div>

                {/* Customer Info Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Basic Info */}
                    <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-4">
                        <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest">معلومات الاتصال</h3>
                        <div className="space-y-3">
                            <div className="flex items-center gap-3 text-gray-200">
                                <Icons.Phone className="w-5 h-5 text-primary" />
                                <span>{customer.phone || '---'}</span>
                            </div>
                            {customer.email && (
                                <div className="flex items-center gap-3 text-gray-200">
                                    <Icons.Email className="w-5 h-5 text-primary" />
                                    <span>{customer.email}</span>
                                </div>
                            )}
                            <div className="flex items-center gap-3 text-gray-200">
                                <Icons.MapPin className="w-5 h-5 text-primary" />
                                <span className="text-sm">{customer.address || 'لا يوجد عنوان مسجل'}</span>
                            </div>
                        </div>
                    </div>

                    {/* Balance Status */}
                    <div className="glass-panel p-6 rounded-2xl border border-white/10 flex flex-col justify-center items-center text-center space-y-2">
                        <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest">الرصيد الحالي</h3>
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
                            <span className="text-gray-400">إجمالي المبيعات:</span>
                            <span className="text-white font-bold font-mono">{stats.totalSales.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-gray-400">إجمالي المدفوع:</span>
                            <span className="text-green-400 font-bold font-mono">{stats.totalPaid.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm border-t border-white/5 pt-2">
                            <span className="text-gray-400">المتبقي ذمة:</span>
                            <span className="text-red-400 font-bold font-mono">{stats.totalRemaining.toLocaleString()}</span>
                        </div>
                    </div>
                </div>

                {/* Transactions History */}
                <div className="space-y-4">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <Icons.Receipt className="w-6 h-6 text-primary" />
                        تاريخ الفواتير
                    </h2>

                    <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden shadow-xl">
                        <div className="overflow-x-auto">
                            <table className="w-full text-right border-collapse">
                                <thead className="bg-black/40 border-b border-white/10">
                                    <tr>
                                        <th className="px-6 py-4 text-sm font-bold text-gray-300">رقم الفاتورة</th>
                                        <th className="px-6 py-4 text-sm font-bold text-gray-300">التاريخ</th>
                                        <th className="px-6 py-4 text-center text-sm font-bold text-gray-300">الإجمالي</th>
                                        <th className="px-6 py-4 text-center text-sm font-bold text-gray-300">المدفوع</th>
                                        <th className="px-6 py-4 text-center text-sm font-bold text-gray-300">المتبقي</th>
                                        <th className="px-6 py-4 text-center text-sm font-bold text-gray-300">الحالة</th>
                                        <th className="px-6 py-4"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {transactions.length === 0 ? (
                                        <tr>
                                            <td colSpan="7" className="px-6 py-20 text-center text-gray-500">
                                                لا توجد فواتير مسجلة لهذا العميل بعد.
                                            </td>
                                        </tr>
                                    ) : (
                                        transactions.map((sale) => (
                                            <tr key={sale.id} className="hover:bg-white/5 transition-colors group">
                                                <td className="px-6 py-4">
                                                    <Link href={`/dashboard/sales/${sale.id}`}>
                                                        <span className="font-mono text-sm font-bold text-white group-hover:text-primary transition-colors">
                                                            #{sale.invoiceNumber}
                                                        </span>
                                                    </Link>
                                                </td>
                                                <td className="px-6 py-4 text-sm text-gray-400">
                                                    {new Date(sale.createdAt).toLocaleDateString('ar-EG')}
                                                </td>
                                                <td className="px-6 py-4 text-center font-mono font-bold text-white">
                                                    {sale.grandTotal.toLocaleString()}
                                                </td>
                                                <td className="px-6 py-4 text-center font-mono text-green-400/80">
                                                    {sale.paidAmount.toLocaleString()}
                                                </td>
                                                <td className="px-6 py-4 text-center font-mono text-red-400/80">
                                                    {sale.remainingAmount.toLocaleString()}
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className={`px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase ${sale.status === 'PAID' ? 'bg-green-500/10 text-green-400' :
                                                        sale.status === 'PARTIAL' ? 'bg-amber-500/10 text-amber-400' : 'bg-red-500/10 text-red-400'
                                                        }`}>
                                                        {sale.status === 'PAID' ? 'مكتمل' : sale.status === 'PARTIAL' ? 'جزئي' : 'مفتوح'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-left">
                                                    <Link
                                                        href={`/dashboard/sales/${sale.id}`}
                                                        className="p-2 hover:bg-primary/20 text-gray-500 hover:text-primary rounded-lg transition-all inline-flex"
                                                    >
                                                        <Icons.Eye className="w-5 h-5" />
                                                    </Link>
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
