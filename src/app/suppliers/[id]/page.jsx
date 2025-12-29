'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import Icons from '@/components/Icons';
import DashboardLayout from '@/app/components/DashboardLayout';
import { getSupplierById } from '@/app/core/services/supplier.service';
import { getPurchases } from '@/app/core/services/purchase.service';
import Link from 'next/link';

export default function SupplierStatementPage({ params }) {
    const { id: supplierId } = use(params);
    const router = useRouter();
    const [supplier, setSupplier] = useState(null);
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        totalPurchases: 0,
        totalPaid: 0,
        totalRemaining: 0
    });

    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            try {
                const [supData, allPurchases] = await Promise.all([
                    getSupplierById(supplierId),
                    getPurchases()
                ]);

                if (!supData) {
                    router.replace('/suppliers');
                    return;
                }

                setSupplier(supData);

                // Filter purchases for this supplier
                const supplierPurchases = allPurchases
                    .filter(p => p.supplierId === supplierId)
                    .sort((a, b) => b.createdAt - a.createdAt);

                setTransactions(supplierPurchases);

                // Calculate stats
                const totals = supplierPurchases.reduce((acc, p) => {
                    acc.totalPurchases += (p.grandTotal || 0);
                    acc.totalPaid += (p.paidAmount || 0);
                    acc.totalRemaining += (p.remainingAmount || 0);
                    return acc;
                }, { totalPurchases: 0, totalPaid: 0, totalRemaining: 0 });

                setStats(totals);

            } catch (err) {
                console.error("Load Error:", err);
            } finally {
                setLoading(false);
            }
        };

        loadData();
    }, [supplierId, router]);

    if (loading) {
        return (
            <DashboardLayout>
                <div className="flex items-center justify-center min-h-[400px]">
                    <Icons.RefreshCw className="w-10 h-10 animate-spin text-primary/50" />
                </div>
            </DashboardLayout>
        );
    }

    if (!supplier) return null;

    const balanceDisplay = supplier.currentBalance === 0
        ? { text: '0.00', color: 'text-gray-400', label: 'خالص' }
        : supplier.balanceType === 'DEBIT'
            ? { text: `${supplier.currentBalance.toLocaleString()} EGP`, color: 'text-green-400', label: 'لنا عنده (مدين)' }
            : { text: `${supplier.currentBalance.toLocaleString()} EGP`, color: 'text-red-400', label: 'له عندنا (دائن)' };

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
                            <h1 className="text-3xl font-bold text-white">{supplier.name}</h1>
                            <p className="text-sm text-gray-400">سجل التعاقدات وفواتير الشراء</p>
                        </div>
                    </div>

                    <div className="flex gap-3">
                        <Link href={`/dashboard/purchases/new?supplierId=${supplierId}`}>
                            <button className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold transition-all shadow-lg shadow-blue-600/25 flex items-center gap-2">
                                <Icons.Plus className="w-5 h-5" />
                                فاتورة شراء جديدة
                            </button>
                        </Link>
                    </div>
                </div>

                {/* Info Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Basic Info */}
                    <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-4">
                        <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest">معلومات المورد</h3>
                        <div className="space-y-3">
                            <div className="flex items-center gap-3 text-gray-200">
                                <Icons.Building className="w-5 h-5 text-primary" />
                                <span>{supplier.companyName || 'مورد فردي'}</span>
                            </div>
                            <div className="flex items-center gap-3 text-gray-200">
                                <Icons.Phone className="w-5 h-5 text-primary" />
                                <span>{supplier.phone || '---'}</span>
                            </div>
                            {supplier.email && (
                                <div className="flex items-center gap-3 text-gray-200">
                                    <Icons.Email className="w-5 h-5 text-primary" />
                                    <span>{supplier.email}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Balance */}
                    <div className="glass-panel p-6 rounded-2xl border border-white/10 flex flex-col justify-center items-center text-center space-y-2">
                        <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest">الرصيد الحالي</h3>
                        <div className={`text-3xl font-black font-mono ${balanceDisplay.color}`}>
                            {balanceDisplay.text}
                        </div>
                        <span className="text-xs text-gray-500 font-bold px-3 py-1 bg-white/5 rounded-full">
                            {balanceDisplay.label}
                        </span>
                    </div>

                    {/* Stats */}
                    <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-3">
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-gray-400">إجمالي المشتريات:</span>
                            <span className="text-white font-bold font-mono">{stats.totalPurchases.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-gray-400">إجمالي المدفوع:</span>
                            <span className="text-green-400 font-bold font-mono">{stats.totalPaid.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm border-t border-white/5 pt-2">
                            <span className="text-gray-400">المتبقي للمورد:</span>
                            <span className="text-red-400 font-bold font-mono">{stats.totalRemaining.toLocaleString()}</span>
                        </div>
                    </div>
                </div>

                {/* History */}
                <div className="space-y-4">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <Icons.ShoppingCart className="w-6 h-6 text-primary" />
                        تاريخ المشتريات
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
                                                لا توجد فواتير مشتريات مسجلة لهذا المورد.
                                            </td>
                                        </tr>
                                    ) : (
                                        transactions.map((p) => (
                                            <tr key={p.id} className="hover:bg-white/5 transition-colors group">
                                                <td className="px-6 py-4">
                                                    <Link href={`/dashboard/purchases/${p.id}`}>
                                                        <span className="font-mono text-sm font-bold text-white group-hover:text-primary transition-colors">
                                                            #{p.invoiceNumber}
                                                        </span>
                                                    </Link>
                                                </td>
                                                <td className="px-6 py-4 text-sm text-gray-400">
                                                    {new Date(p.invoiceDate).toLocaleDateString('ar-EG')}
                                                </td>
                                                <td className="px-6 py-4 text-center font-mono font-bold text-white">
                                                    {p.grandTotal.toLocaleString()}
                                                </td>
                                                <td className="px-6 py-4 text-center font-mono text-green-400/80">
                                                    {p.paidAmount.toLocaleString()}
                                                </td>
                                                <td className="px-6 py-4 text-center font-mono text-red-400/80">
                                                    {p.remainingAmount.toLocaleString()}
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className={`px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase ${p.status === 'PAID' ? 'bg-green-500/10 text-green-400' :
                                                            p.status === 'PARTIAL' ? 'bg-amber-500/10 text-amber-400' : 'bg-red-500/10 text-red-400'
                                                        }`}>
                                                        {p.status === 'PAID' ? 'مكتمل' : p.status === 'PARTIAL' ? 'جزئي' : 'مفتوح'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-left">
                                                    <Link
                                                        href={`/dashboard/purchases/${p.id}`}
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
