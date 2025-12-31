'use client';

import { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { getTreasuryTransactions, addTransaction } from '@/app/core/services/treasury.service';
import Link from 'next/link';

export default function TreasuryPage() {
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterType, setFilterType] = useState('all');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [minDate, setMinDate] = useState('');

    // Manual Transaction Form
    const [formData, setFormData] = useState({
        type: 'INCOME',
        amount: '',
        category: 'MANUAL',
        description: ''
    });

    const loadData = async () => {
        setLoading(true);
        try {
            const data = await getTreasuryTransactions();
            setTransactions(data);

            // Find earliest transaction date
            if (data.length > 0) {
                const earliest = Math.min(...data.map(tx => tx.createdAt));
                setMinDate(new Date(earliest).toISOString().split('T')[0]);
            } else {
                setMinDate(new Date().toISOString().split('T')[0]);
            }
        } catch (err) {
            console.error("Treasury Load Error:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    // Filtered by Date AND Type
    const dailyTransactions = useMemo(() => {
        return transactions.filter(tx => {
            const txDay = new Date(tx.createdAt).toISOString().split('T')[0];
            const matchesDate = txDay === selectedDate;
            const matchesType = filterType === 'all' || tx.type === filterType;
            return matchesDate && matchesType;
        });
    }, [transactions, selectedDate, filterType]);

    const dailyTotals = useMemo(() => {
        return dailyTransactions.reduce((acc, tx) => {
            const amt = parseFloat(tx.amount) || 0;
            if (tx.type === 'INCOME') acc.income += amt;
            else if (tx.type === 'EXPENSE') acc.expense += amt;
            return acc;
        }, { income: 0, expense: 0 });
    }, [dailyTransactions]);

    const globalBalance = useMemo(() => {
        return transactions.reduce((acc, tx) => {
            const amt = parseFloat(tx.amount) || 0;
            return tx.type === 'INCOME' ? acc + amt : acc - amt;
        }, 0);
    }, [transactions]);

    const handleAddTransaction = async (e) => {
        e.preventDefault();
        if (!formData.amount || !formData.description) return;

        const result = await addTransaction({
            type: formData.type,
            amount: parseFloat(formData.amount),
            category: formData.category,
            description: formData.description
        });

        if (result.success) {
            setIsAddModalOpen(false);
            setFormData({ type: 'INCOME', amount: '', category: 'MANUAL', description: '' });
            loadData();
        }
    };

    const navigateDate = (days) => {
        const current = new Date(selectedDate);
        current.setDate(current.getDate() + days);
        const newDate = current.toISOString().split('T')[0];

        // Don't go beyond today or before minDate
        const today = new Date().toISOString().split('T')[0];
        if (newDate > today || (minDate && newDate < minDate)) return;

        setSelectedDate(newDate);
    };

    return (
        <DashboardLayout>
            <div className="space-y-6 animate-fade-in" dir="rtl">
                {/* Header Section */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center">
                            <Icons.Wallet className="text-primary w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-white tracking-tight">سجل حركة الخزينة</h1>
                            <p className="text-sm text-gray-400">تتبع المدفوعات والمقبوضات اليومية</p>
                        </div>
                    </div>

                    {/* Date Navigator */}
                    <div className="flex items-center bg-white/5 p-2 rounded-2xl border border-white/10 shadow-xl backdrop-blur-md">
                        <button
                            onClick={() => navigateDate(-1)}
                            disabled={selectedDate === minDate}
                            className="p-3 hover:bg-white/10 rounded-xl transition-all disabled:opacity-20 disabled:cursor-not-allowed text-primary"
                        >
                            <Icons.ArrowRight className="w-5 h-5" />
                        </button>

                        <div className="px-6 flex flex-col items-center min-w-[160px]">
                            <input
                                type="date"
                                value={selectedDate}
                                min={minDate}
                                max={new Date().toISOString().split('T')[0]}
                                onChange={(e) => setSelectedDate(e.target.value)}
                                className="bg-transparent text-white font-bold text-center outline-none cursor-pointer"
                            />
                            <span className="text-[10px] text-gray-500 uppercase font-black mt-1">
                                {selectedDate === new Date().toISOString().split('T')[0] ? 'اليوم' : 'تاريخ المبيعات'}
                            </span>
                        </div>

                        <button
                            onClick={() => navigateDate(1)}
                            disabled={selectedDate === new Date().toISOString().split('T')[0]}
                            className="p-3 hover:bg-white/10 rounded-xl transition-all disabled:opacity-20 disabled:cursor-not-allowed text-primary"
                        >
                            <Icons.ArrowLeft className="w-5 h-5" />
                        </button>
                    </div>

                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="px-6 py-4 bg-primary hover:bg-primary/90 text-white rounded-2xl font-black transition-all shadow-lg shadow-primary/25 flex items-center gap-2"
                    >
                        <Icons.Plus className="w-6 h-6" />
                        إجراء حركة يدوية
                    </button>
                </div>

                {/* Statistics Cards */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div className="glass-panel p-6 rounded-2xl border border-primary/20 bg-primary/5 flex flex-col justify-between overflow-hidden relative group">
                        <div className="relative z-10">
                            <p className="text-xs font-bold text-primary uppercase tracking-widest mb-1">إجمالي السيولة (الآن)</p>
                            <h2 className="text-3xl font-black text-white font-mono">{globalBalance.toLocaleString()} <span className="text-sm font-normal text-gray-500">EGP</span></h2>
                        </div>
                        <div className="absolute -right-4 -bottom-4 opacity-10 group-hover:opacity-20 transition-opacity">
                            <Icons.Wallet className="w-24 h-24" />
                        </div>
                    </div>

                    <div className="glass-panel p-6 rounded-2xl border border-white/10 flex flex-col justify-between overflow-hidden relative group">
                        <div className="relative z-10">
                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">صافي حركة اليوم</p>
                            <h2 className="text-3xl font-black text-white font-mono">{(dailyTotals.income - dailyTotals.expense).toLocaleString()} <span className="text-sm font-normal text-gray-500">EGP</span></h2>
                        </div>
                    </div>

                    <div className="glass-panel p-6 rounded-2xl border border-white/10 flex flex-col justify-between overflow-hidden relative group">
                        <div className="relative z-10">
                            <p className="text-xs font-bold text-green-400 uppercase tracking-widest mb-1">مقبوضات اليوم (+)</p>
                            <h2 className="text-3xl font-black text-green-400 font-mono">{dailyTotals.income.toLocaleString()} <span className="text-sm font-normal text-gray-500">EGP</span></h2>
                        </div>
                        <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
                            <Icons.TrendingUp className="w-24 h-24 text-green-500" />
                        </div>
                    </div>

                    <div className="glass-panel p-6 rounded-2xl border border-white/10 flex flex-col justify-between overflow-hidden relative group">
                        <div className="relative z-10">
                            <p className="text-xs font-bold text-red-400 uppercase tracking-widest mb-1">مدفوعات اليوم (-)</p>
                            <h2 className="text-3xl font-black text-red-500 font-mono">{dailyTotals.expense.toLocaleString()} <span className="text-sm font-normal text-gray-500">EGP</span></h2>
                        </div>
                        <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
                            <Icons.TrendingDown className="w-24 h-24 text-red-500" />
                        </div>
                    </div>
                </div>

                {/* Filters & Table */}
                <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden shadow-2xl backdrop-blur-md">
                    <div className="p-4 border-b border-white/10 flex items-center justify-between bg-black/20">
                        <h3 className="font-bold text-gray-300">حركات يوم {new Date(selectedDate).toLocaleDateString('ar-EG')}</h3>
                        <div className="flex gap-2">
                            {['all', 'INCOME', 'EXPENSE'].map(type => (
                                <button
                                    key={type}
                                    onClick={() => setFilterType(type)}
                                    className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${filterType === type
                                        ? 'bg-primary text-white shadow-md'
                                        : 'bg-white/5 text-gray-400 hover:bg-white/10'
                                        }`}
                                >
                                    {type === 'all' ? 'الكل' : type === 'INCOME' ? 'مقبوضات' : 'مدفوعات'}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-right">
                            <thead className="bg-black/40 text-gray-400 text-[10px] font-black uppercase tracking-widest border-b border-white/5">
                                <tr>
                                    <th className="px-6 py-4">النوع</th>
                                    <th className="px-6 py-4">التاريخ</th>
                                    <th className="px-6 py-4">التصنيف</th>
                                    <th className="px-6 py-4">البيان / الوصف</th>
                                    <th className="px-6 py-4 text-left">المبلغ</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {loading ? (
                                    <tr>
                                        <td colSpan="5" className="px-6 py-20 text-center">
                                            <Icons.RefreshCw className="w-8 h-8 animate-spin text-primary/40 mx-auto mb-2" />
                                            <span className="text-gray-500 text-sm">جاري تحميل المعاملات...</span>
                                        </td>
                                    </tr>
                                ) : dailyTransactions.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="px-6 py-20 text-center">
                                            <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4 grayscale">💰</div>
                                            <p className="text-gray-500">لا توجد حركات مالية مسجلة لهذا اليوم</p>
                                        </td>
                                    </tr>
                                ) : (
                                    dailyTransactions.map((tx) => (
                                        <tr key={tx.id} className="hover:bg-white/2 transition-colors group">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2">
                                                    <div className={`w-2 h-2 rounded-full ${tx.type === 'INCOME' ? 'bg-green-400' : 'bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.4)]'}`}></div>
                                                    <span className={`text-[10px] font-black uppercase tracking-widest ${tx.type === 'INCOME' ? 'text-green-400' : 'text-red-400'}`}>
                                                        {tx.type === 'INCOME' ? 'مقبوضات' : 'مدفوعات'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="text-sm text-gray-300 font-mono">{new Date(tx.createdAt).toLocaleDateString('ar-EG')}</p>
                                                <p className="text-[10px] text-gray-500 font-mono">{new Date(tx.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="px-2 py-0.5 rounded bg-white/5 text-[10px] text-gray-400 font-bold border border-white/5">
                                                    {tx.category === 'SALE' ? 'مبيعات' :
                                                        tx.category === 'PURCHASE' ? 'مشتريات' :
                                                            tx.category === 'EXPENSE' ? 'مصروفات' : 'يدوي'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className="text-sm text-white group-hover:text-primary transition-colors">{tx.description}</span>
                                                    {tx.saleId && <Link href={`/dashboard/sales/${tx.saleId}`} className="text-[10px] text-primary/60 hover:underline">عرض الفاتورة المرتبطة</Link>}
                                                    {tx.purchaseId && <Link href={`/dashboard/purchases/${tx.purchaseId}`} className="text-[10px] text-blue-400/60 hover:underline">عرض فاتورة الشراء المرتبطة</Link>}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-left">
                                                <span className={`font-mono text-lg font-black ${tx.type === 'INCOME' ? 'text-green-400' : 'text-red-400'}`}>
                                                    {tx.type === 'INCOME' ? '+' : '-'}{parseFloat(tx.amount).toLocaleString()}
                                                </span>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Add Transaction Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200" dir="rtl">
                    <div className="bg-gray-900 border border-white/10 rounded-4xl w-full max-w-md p-8 shadow-2xl relative">
                        <button
                            onClick={() => setIsAddModalOpen(false)}
                            className="absolute top-6 left-6 text-gray-500 hover:text-white transition-colors"
                        >
                            <Icons.X className="w-6 h-6" />
                        </button>

                        <div className="flex items-center gap-3 mb-8">
                            <div className="w-10 h-10 bg-primary/20 rounded-xl flex items-center justify-center">
                                <Icons.Plus className="text-primary w-5 h-5" />
                            </div>
                            <h2 className="text-2xl font-black text-white tracking-tight">حركة خزينة يدوية</h2>
                        </div>

                        <form onSubmit={handleAddTransaction} className="space-y-6">
                            <div className="flex bg-white/5 p-1 rounded-xl">
                                <button
                                    type="button"
                                    onClick={() => setFormData({ ...formData, type: 'INCOME' })}
                                    className={`flex-1 py-3 rounded-lg text-sm font-black transition-all ${formData.type === 'INCOME' ? 'bg-green-500 text-white shadow-lg shadow-green-500/20' : 'text-gray-500 hover:text-gray-300'}`}
                                >
                                    إيداع (مقبوضات)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setFormData({ ...formData, type: 'EXPENSE' })}
                                    className={`flex-1 py-3 rounded-lg text-sm font-black transition-all ${formData.type === 'EXPENSE' ? 'bg-red-500 text-white shadow-lg shadow-red-500/20' : 'text-gray-500 hover:text-gray-300'}`}
                                >
                                    سحب (مدفوعات)
                                </button>
                            </div>

                            <div>
                                <label className="text-xs font-black text-gray-500 uppercase tracking-widest mb-2 block mr-1">المبلغ (EGP)</label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        required
                                        value={formData.amount}
                                        onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                        className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-4 text-3xl font-black text-white focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 text-center font-mono"
                                        placeholder="0.00"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-black text-gray-500 uppercase tracking-widest mb-2 block mr-1">البيان / الوصف</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-primary transition-all text-sm"
                                    placeholder="مثلاً: دفعة مصروفات عامة، تسوية..."
                                />
                            </div>

                            <button
                                type="submit"
                                className="w-full py-4 bg-primary hover:bg-primary/90 text-white rounded-2xl font-black shadow-xl shadow-primary/20 transition-all hover:scale-[1.02] active:scale-95"
                            >
                                تنفيذ العملية
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </DashboardLayout>
    );
}
