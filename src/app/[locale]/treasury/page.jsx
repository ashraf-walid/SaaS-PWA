// src/app/[locale]/treasury/page.jsx

'use client';

import { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { getTreasuryTransactions, addTransaction } from '@/app/core/services/treasury.service';
import { getAllUsers } from "@/app/utils/users";
import { Link, useRouter } from '@/i18n/navigation';
import { useTranslations, useLocale } from 'next-intl';
import { useUser } from '@/app/contexts/UserContext';

export default function TreasuryPage() {
    const t = useTranslations('Treasury');
    const ct = useTranslations('Common');
    const locale = useLocale();
    const router = useRouter();
    const { currentUser } = useUser();

    const [transactions, setTransactions] = useState([]);
    const [userMap, setUserMap] = useState({});
    const [loading, setLoading] = useState(true);
    const [filterType, setFilterType] = useState('all');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isClosingMode, setIsClosingMode] = useState(false);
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
            const [data, usersData] = await Promise.all([
                getTreasuryTransactions(),
                getAllUsers(),
            ]);

            // Create user map
            const uMap = {};
            usersData.forEach(u => uMap[u.id] = u.name);
            setUserMap(uMap);
            
            // Filter by user role: Admin sees all, others see their own custody
            const filteredData = currentUser?.role === 'admin'
                ? data
                : data.filter(tx => (tx.assignedTo || tx.createdBy) === currentUser?.userId);

            setTransactions(filteredData);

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
            category: isClosingMode ? 'SHIFT_CLOSE' : formData.category,
            description: formData.description,
            createdBy: currentUser?.userId // Attach user ID
        });

        if (result.success) {
            setIsAddModalOpen(false);
            setIsClosingMode(false);
            setFormData({ type: 'INCOME', amount: '', category: 'MANUAL', description: '' });
            loadData();
        }
    };

    const handleOpenClosingModal = () => {
        // Calculate daily net for the user to set as default amount
        const net = dailyTotals.income - dailyTotals.expense;
        
        setIsClosingMode(true);
        setFormData({
            type: 'EXPENSE', // Handing over cash is an expense from user's custody
            amount: Math.max(0, net).toString(),
            category: 'SHIFT_CLOSE',
            description: isRTL ? `تقفيل وردية - ${new Date().toLocaleDateString('ar-EG')}` : `Shift Closing - ${new Date().toLocaleDateString()}`
        });
        setIsAddModalOpen(true);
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

    const isRTL = locale === 'ar';

    return (
        <DashboardLayout>
            <div className="space-y-6 animate-fade-in" dir={isRTL ? 'rtl' : 'ltr'}>
                {/* Header Section */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center">
                            <Icons.Wallet className="text-primary w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-foreground tracking-tight">{t('title')}</h1>
                            <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
                        </div>
                    </div>

                    {/* Date Navigator */}
                    <div className="flex items-center bg-secondary/30 dark:bg-white/5 p-2 rounded-2xl border border-border/50 dark:border-white/10 shadow-lg backdrop-blur-md">
                        <button
                            onClick={() => navigateDate(-1)}
                            disabled={selectedDate === minDate}
                            className="p-3 hover:bg-white/10 rounded-xl transition-all disabled:opacity-20 disabled:cursor-not-allowed text-primary"
                        >
                            {isRTL ? <Icons.ArrowRight className="w-5 h-5" /> : <Icons.ArrowLeft className="w-5 h-5" />}
                        </button>

                        <div className="px-6 flex flex-col items-center min-w-40">
                            <input
                                type="date"
                                value={selectedDate}
                                min={minDate}
                                max={new Date().toISOString().split('T')[0]}
                                onChange={(e) => setSelectedDate(e.target.value)}
                                className="bg-transparent text-foreground font-bold text-center outline-none cursor-pointer"
                            />
                            <span className="text-[10px] text-muted-foreground uppercase font-black mt-1">
                                {selectedDate === new Date().toISOString().split('T')[0] ? t('today') : t('sales_history')}
                            </span>
                        </div>

                        <button
                            onClick={() => navigateDate(1)}
                            disabled={selectedDate === new Date().toISOString().split('T')[0]}
                            className="p-3 hover:bg-white/10 rounded-xl transition-all disabled:opacity-20 disabled:cursor-not-allowed text-primary"
                        >
                            {isRTL ? <Icons.ArrowLeft className="w-5 h-5" /> : <Icons.ArrowRight className="w-5 h-5" />}
                        </button>
                    </div>

                        <div className="flex gap-3">
                            <button
                                onClick={handleOpenClosingModal}
                                className="flex items-center gap-2 px-6 py-3 bg-amber-500 hover:bg-amber-600 text-white font-black rounded-2xl transition-all shadow-xl shadow-amber-500/20 active:scale-95 text-xs whitespace-nowrap"
                            >
                                <Icons.Lock className="w-4 h-4" />
                                {t('toolbar.close_btn')}
                            </button>
                            <button
                                onClick={() => { setIsClosingMode(false); setIsAddModalOpen(true); setFormData({ type: 'INCOME', amount: '', category: 'MANUAL', description: '' }); }}
                                className="flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary/90 text-white font-black rounded-2xl transition-all shadow-xl shadow-primary/20 active:scale-95 text-xs whitespace-nowrap"
                            >
                                <Icons.Plus className="w-4 h-4" />
                                {t('toolbar.add_btn')}
                            </button>
                        </div>
                    </div>

                {/* Statistics Cards */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-2xl border border-primary/30 dark:border-primary/20 flex flex-col justify-between overflow-hidden relative group">
                        <div className="relative z-10">
                            <p className="text-xs font-bold text-primary uppercase tracking-widest mb-1">{t('global_balance')}</p>
                            <h2 className="text-3xl font-black text-foreground font-mono">{globalBalance.toLocaleString()} <span className="text-sm font-normal text-muted-foreground/50">{ct('currency_egp')}</span></h2>
                        </div>
                        <div className="absolute -right-4 -bottom-4 opacity-10 group-hover:opacity-20 transition-opacity">
                            <Icons.Wallet className="w-24 h-24" />
                        </div>
                    </div>

                    <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-2xl border border-border/50 dark:border-white/10 flex flex-col justify-between overflow-hidden relative group">
                        <div className="relative z-10">
                            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1">{t('daily_net')}</p>
                            <h2 className="text-3xl font-black text-foreground font-mono">{(dailyTotals.income - dailyTotals.expense).toLocaleString()} <span className="text-sm font-normal text-muted-foreground/50">{ct('currency_egp')}</span></h2>
                        </div>
                    </div>

                    <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-2xl border border-border/50 dark:border-white/10 flex flex-col justify-between overflow-hidden relative group">
                        <div className="relative z-10">
                            <p className="text-xs font-bold text-green-600 dark:text-green-400 uppercase tracking-widest mb-1">{t('daily_income')}</p>
                            <h2 className="text-3xl font-black text-green-600 dark:text-green-400 font-mono">{dailyTotals.income.toLocaleString()} <span className="text-sm font-normal text-muted-foreground/50">{ct('currency_egp')}</span></h2>
                        </div>
                        <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
                            <Icons.TrendingUp className="w-24 h-24 text-green-500" />
                        </div>
                    </div>

                    <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-2xl border border-border/50 dark:border-white/10 flex flex-col justify-between overflow-hidden relative group">
                        <div className="relative z-10">
                            <p className="text-xs font-bold text-red-600 dark:text-red-400 uppercase tracking-widest mb-1">{t('daily_expense')}</p>
                            <h2 className="text-3xl font-black text-red-600 dark:text-red-500 font-mono">{dailyTotals.expense.toLocaleString()} <span className="text-sm font-normal text-muted-foreground/50">{ct('currency_egp')}</span></h2>
                        </div>
                        <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
                            <Icons.TrendingDown className="w-24 h-24 text-red-500" />
                        </div>
                    </div>
                </div>

                {/* Filters & Table */}
                <div className="bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl overflow-hidden shadow-lg backdrop-blur-md">
                    <div className="p-4 border-b border-border/50 dark:border-white/10 flex items-center justify-between bg-background dark:bg-black/20">
                        <h3 className="font-bold text-foreground">{t('daily_label')} {new Date(selectedDate).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US')}</h3>
                        <div className="flex gap-2">
                            {['all', 'INCOME', 'EXPENSE'].map(type => (
                                <button
                                    key={type}
                                    onClick={() => setFilterType(type)}
                                    className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${filterType === type
                                        ? 'bg-primary text-white shadow-md'
                                        : 'bg-background/50 dark:bg-white/5 text-muted-foreground hover:bg-background dark:hover:bg-white/10 border border-border dark:border-white/5'
                                        }`}
                                >
                                    {type === 'all' ? ct('all') : type === 'INCOME' ? t('income') : t('expense')}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className={`w-full ${isRTL ? 'text-right' : 'text-left'}`}>
                            <thead className="bg-background dark:bg-black/40 text-muted-foreground text-[10px] font-black uppercase tracking-widest border-b border-border/50 dark:border-white/5">
                                <tr>
                                    <th className="px-6 py-4">{t('table.type')}</th>
                                    <th className="px-6 py-4">{t('table.date')}</th>
                                    <th className="px-6 py-4">{t('table.category')}</th>
                                    <th className="px-6 py-4">{t('table.description')}</th>
                                    <th className="px-6 py-4">{t('table.accountant')}</th>
                                    <th className={`px-6 py-4 ${isRTL ? 'text-left' : 'text-right'}`}>{t('table.amount')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/30 dark:divide-white/5">
                                {loading ? (
                                    <tr>
                                        <td colSpan="6" className="px-6 py-20 text-center">
                                            <Icons.RefreshCw className="w-8 h-8 animate-spin text-primary/40 mx-auto mb-2" />
                                            <span className="text-gray-500 text-sm">{t('loading')}</span>
                                        </td>
                                    </tr>
                                ) : dailyTransactions.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="px-6 py-20 text-center">
                                            <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4 grayscale">💰</div>
                                            <p className="text-gray-500">{t('no_transactions')}</p>
                                        </td>
                                    </tr>
                                ) : (
                                    dailyTransactions.map((tx) => (
                                        <tr key={tx.id} className="hover:bg-secondary/30 dark:hover:bg-white/2 transition-colors group">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2">
                                                    <div className={`w-2 h-2 rounded-full ${tx.type === 'INCOME' ? 'bg-green-500' : 'bg-red-500 shadow-[0_0_8px_rgba(248,113,113,0.4)]'}`}></div>
                                                    <span className={`text-[10px] font-black uppercase tracking-widest ${tx.type === 'INCOME' ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                                        {tx.type === 'INCOME' ? t('income') : t('expense')}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="text-sm text-foreground font-mono">{new Date(tx.createdAt).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US')}</p>
                                                <p className="text-[10px] text-muted-foreground font-mono">{new Date(tx.createdAt).toLocaleTimeString(isRTL ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' })}</p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="px-2 py-0.5 rounded bg-secondary/50 dark:bg-white/5 text-[10px] text-muted-foreground font-bold border border-border/50 dark:border-white/5">
                                                    {tx.category === 'SALE' ? t('categories.sale') :
                                                        tx.category === 'PURCHASE' ? t('categories.purchase') :
                                                            tx.category === 'EXPENSE' ? t('categories.expense') : 
                                                                tx.category === 'SHIFT_CLOSE' ? t('categories.shift_close') : t('categories.manual')}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className="text-sm text-foreground group-hover:text-primary transition-colors">{tx.description}</span>
                                                    {tx.saleId && <Link href={`/dashboard/sales/${tx.saleId}`} className="text-[10px] text-primary/60 hover:underline">{t('view_invoice')}</Link>}
                                                    {tx.purchaseId && <Link href={`/dashboard/purchases/${tx.purchaseId}`} className="text-[10px] text-blue-500/60 hover:underline">{t('view_purchase_invoice')}</Link>}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    {userMap[tx.createdBy] || "---"}
                                                </span>
                                            </td>
                                            <td className={`px-6 py-4 ${isRTL ? 'text-left' : 'text-right'}`}>
                                                <span className={`font-mono text-lg font-black ${tx.type === 'INCOME' ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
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
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200" dir={isRTL ? 'rtl' : 'ltr'}>
                    <div className="bg-background dark:bg-gray-900 border border-border dark:border-white/10 rounded-4xl w-full max-w-md p-8 shadow-2xl relative">
                        <button
                            onClick={() => setIsAddModalOpen(false)}
                            className={`absolute top-6 ${isRTL ? 'left-6' : 'right-6'} text-muted-foreground hover:text-foreground transition-colors`}
                        >
                            <Icons.X className="w-6 h-6" />
                        </button>

                        <div className="flex items-center gap-3 mb-8">
                            <div className={`w-10 h-10 ${isClosingMode ? 'bg-amber-500/20' : 'bg-primary/20'} rounded-xl flex items-center justify-center`}>
                                {isClosingMode ? <Icons.Lock className="text-amber-500 w-5 h-5" /> : <Icons.Plus className="text-primary w-5 h-5" />}
                            </div>
                            <h2 className="text-2xl font-black text-foreground tracking-tight">
                                {isClosingMode ? (isRTL ? 'تقفيل الخزينة وتسليم عهدة' : 'Treasury Closing') : t('modal.title')}
                            </h2>
                        </div>

                        <form onSubmit={handleAddTransaction} className="space-y-6">
                            {!isClosingMode && (
                                <div className="flex bg-secondary/50 dark:bg-white/5 p-1 rounded-xl">
                                    <button
                                        type="button"
                                        onClick={() => setFormData({ ...formData, type: 'INCOME' })}
                                        className={`flex-1 py-3 rounded-lg text-sm font-black transition-all ${formData.type === 'INCOME' ? 'bg-green-500 text-white shadow-lg shadow-green-500/20' : 'text-muted-foreground hover:text-foreground'}`}
                                    >
                                        {t('modal.type_income')}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFormData({ ...formData, type: 'EXPENSE' })}
                                        className={`flex-1 py-3 rounded-lg text-sm font-black transition-all ${formData.type === 'EXPENSE' ? 'bg-red-500 text-white shadow-lg shadow-red-500/20' : 'text-muted-foreground hover:text-foreground'}`}
                                    >
                                        {t('modal.type_expense')}
                                    </button>
                                </div>
                            )}

                            {isClosingMode && (
                                <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 mb-4">
                                    <p className="text-xs font-bold text-amber-600 mb-1">{isRTL ? 'الرصيد المتوقع في درجك:' : 'Expected balance in drawer:'}</p>
                                    <p className="text-2xl font-black text-amber-500 font-mono">{dailyTotals.income - dailyTotals.expense} {ct('currency_egp')}</p>
                                </div>
                            )}

                            <div>
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest mb-2 block mx-1">{t('modal.amount_label')}</label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        required
                                        value={formData.amount}
                                        onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                        className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl px-4 py-4 text-3xl font-black text-foreground focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 text-center font-mono"
                                        placeholder="0.00"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest mb-2 block mx-1">{t('modal.description_label')}</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:outline-none focus:border-primary transition-all text-sm"
                                    placeholder={t('modal.description_placeholder')}
                                />
                            </div>

                            <button
                                type="submit"
                                className="w-full py-4 bg-primary hover:bg-primary/90 text-white rounded-2xl font-black shadow-xl shadow-primary/20 transition-all hover:scale-[1.02] active:scale-95"
                            >
                                {t('modal.submit')}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </DashboardLayout>
    );
}
