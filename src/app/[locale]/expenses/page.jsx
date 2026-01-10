'use client';

import { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { getExpenses, addExpense, getExpenseCategories, addExpenseCategory, deleteExpense } from '@/app/core/services/expense.service';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

export default function ExpensesPage() {
    const t = useTranslations('Expenses');
    const ct = useTranslations('Common');
    const [expenses, setExpenses] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterCategory, setFilterCategory] = useState('all');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isCatModalOpen, setIsCatModalOpen] = useState(false);

    // Date Navigation State
    const [viewMode, setViewMode] = useState('all'); // 'daily' or 'all'
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7)); // YYYY-MM
    const [minDate, setMinDate] = useState('');

    // Forms
    const [formData, setFormData] = useState({
        categoryId: '',
        categoryName: '',
        amount: '',
        date: new Date().toISOString().split('T')[0],
        note: ''
    });

    const [newCatName, setNewCatName] = useState('');

    const loadData = async () => {
        setLoading(true);
        try {
            const [expData, catData] = await Promise.all([
                getExpenses(),
                getExpenseCategories()
            ]);
            setExpenses(expData);
            setCategories(catData);

            // Find earliest expense date
            if (expData.length > 0) {
                const earliest = Math.min(...expData.map(e => new Date(e.date).getTime()));
                setMinDate(new Date(earliest).toISOString().split('T')[0]);
            } else {
                setMinDate(new Date().toISOString().split('T')[0]);
            }
        } catch (err) {
            console.error("Expenses Load Error:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    // Filter logic: View Mode AND Category
    const filteredExpenses = useMemo(() => {
        return expenses.filter(exp => {
            const matchesCategory = filterCategory === 'all' || exp.categoryId === filterCategory;

            if (viewMode === 'all') return matchesCategory;

            if (viewMode === 'daily') {
                const expDay = new Date(exp.date).toISOString().split('T')[0];
                return matchesCategory && expDay === selectedDate;
            }

            if (viewMode === 'monthly') {
                const expMonth = new Date(exp.date).toISOString().slice(0, 7);
                return matchesCategory && expMonth === selectedMonth;
            }

            return matchesCategory;
        });
    }, [expenses, viewMode, selectedDate, selectedMonth, filterCategory]);

    const totalMonthlyExpenses = useMemo(() => {
        const currentMonth = new Date().toISOString().slice(0, 7);
        return expenses
            .filter(e => new Date(e.date).toISOString().slice(0, 7) === currentMonth)
            .reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);
    }, [expenses]);

    const highestCategory = useMemo(() => {
        const catTotals = {};
        expenses.forEach(exp => {
            catTotals[exp.categoryId] = (catTotals[exp.categoryId] || 0) + (parseFloat(exp.amount) || 0);
        });

        let highestId = null;
        let maxAmount = 0;

        Object.entries(catTotals).forEach(([id, amount]) => {
            if (amount > maxAmount) {
                maxAmount = amount;
                highestId = id;
            }
        });

        const cat = categories.find(c => c.id === highestId);
        return { name: cat ? cat.name : 'لا يوجد', amount: maxAmount };
    }, [expenses, categories]);

    const stats = useMemo(() => {
        const total = filteredExpenses.reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);
        return { total };
    }, [filteredExpenses]);

    const globalTotal = useMemo(() => {
        return expenses.reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);
    }, [expenses]);

    const handleAddExpense = async (e) => {
        e.preventDefault();
        if (!formData.amount || !formData.categoryId) return;

        const selectedCat = categories.find(c => c.id === formData.categoryId);
        const result = await addExpense({
            ...formData,
            categoryName: selectedCat ? selectedCat.name : 'أخرى'
        });

        if (result.success) {
            setIsAddModalOpen(false);
            setFormData({ categoryId: '', categoryName: '', amount: '', date: new Date().toISOString().split('T')[0], note: '' });
            loadData();
        }
    };

    const navigateDate = (days) => {
        const current = new Date(selectedDate);
        current.setDate(current.getDate() + days);
        const newDate = current.toISOString().split('T')[0];

        const today = new Date().toISOString().split('T')[0];
        if (newDate > today || (minDate && newDate < minDate)) return;

        setSelectedDate(newDate);
        setViewMode('daily'); // Switching to daily mode on navigation
    };

    const navigateMonth = (months) => {
        const [year, month] = selectedMonth.split('-').map(Number);
        const currentZone = new Date(year, month - 1 + months, 1);
        const newMonth = `${currentZone.getFullYear()}-${String(currentZone.getMonth() + 1).padStart(2, '0')}`;

        const todayMonth = new Date().toISOString().slice(0, 7);
        if (newMonth > todayMonth) return;

        setSelectedMonth(newMonth);
        setViewMode('monthly');
    };

    const handleAddCategory = async (e) => {
        e.preventDefault();
        if (!newCatName) return;

        const result = await addExpenseCategory(newCatName);
        if (result.success) {
            setIsCatModalOpen(false);
            setNewCatName('');
            const updatedCats = await getExpenseCategories();
            setCategories(updatedCats);
        }
    };

    const handleDelete = async (id) => {
        if (confirm('هل أنت متأكد من حذف هذا المصروف؟')) {
            await deleteExpense(id);
            loadData();
        }
    };

    return (
        <DashboardLayout>
            <div className="space-y-6 animate-fade-in">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-red-500/20 rounded-xl flex items-center justify-center">
                            <Icons.Receipt className="text-red-500 w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-foreground tracking-tight">{t('title')}</h1>
                            <p className="text-muted-foreground">{t('description')}</p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                        {/* View Mode & Date Navigator */}
                        <div className="flex items-center bg-secondary/30 dark:bg-white/5 p-1.5 rounded-2xl border border-border/50 dark:border-white/10 shadow-lg backdrop-blur-md">
                            <button
                                onClick={() => setViewMode('all')}
                                className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${viewMode === 'all' ? 'bg-primary text-white shadow-lg' : 'text-muted-foreground hover:text-foreground'}`}
                            >
                                {t('view_all')}
                            </button>
                            <button
                                onClick={() => setViewMode('daily')}
                                className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${viewMode === 'daily' ? 'bg-primary text-white shadow-lg' : 'text-muted-foreground hover:text-foreground'}`}
                            >
                                {t('view_daily')}
                            </button>
                            <button
                                onClick={() => setViewMode('monthly')}
                                className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${viewMode === 'monthly' ? 'bg-primary text-white shadow-lg' : 'text-muted-foreground hover:text-foreground'}`}
                            >
                                {t('view_monthly')}
                            </button>

                            {viewMode === 'daily' && (
                                <div className="flex items-center border-r border-border/50 dark:border-white/10 mr-1 pr-1">
                                    <button
                                        onClick={() => navigateDate(-1)}
                                        disabled={selectedDate === minDate}
                                        className="p-2 hover:bg-white/10 rounded-lg transition-all disabled:opacity-20 text-primary"
                                    >
                                        <Icons.ArrowRight className="w-4 h-4" />
                                    </button>
                                    <input
                                        type="date"
                                        value={selectedDate}
                                        min={minDate}
                                        max={new Date().toISOString().split('T')[0]}
                                        onChange={(e) => setSelectedDate(e.target.value)}
                                        className="bg-transparent text-foreground font-bold text-[10px] text-center outline-none cursor-pointer w-24"
                                    />
                                    <button
                                        onClick={() => navigateDate(1)}
                                        disabled={selectedDate === new Date().toISOString().split('T')[0]}
                                        className="p-2 hover:bg-white/10 rounded-lg transition-all disabled:opacity-20 text-primary"
                                    >
                                        <Icons.ArrowLeft className="w-4 h-4" />
                                    </button>
                                </div>
                            )}

                            {viewMode === 'monthly' && (
                                <div className="flex items-center border-r border-border/50 dark:border-white/10 mr-1 pr-1">
                                    <button
                                        onClick={() => navigateMonth(-1)}
                                        className="p-2 hover:bg-white/10 rounded-lg transition-all text-primary"
                                    >
                                        <Icons.ArrowRight className="w-4 h-4" />
                                    </button>
                                    <input
                                        type="month"
                                        value={selectedMonth}
                                        onChange={(e) => setSelectedMonth(e.target.value)}
                                        className="bg-transparent text-foreground font-bold px-4 py-1 outline-none cursor-pointer"
                                    />
                                    <button
                                        onClick={() => navigateMonth(1)}
                                        className="p-2 hover:bg-white/10 rounded-lg transition-all text-primary"
                                    >
                                        <Icons.ArrowLeft className="w-4 h-4" />
                                    </button>
                                </div>
                            )}
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={() => setIsCatModalOpen(true)}
                                className="px-5 py-3.5 bg-secondary/30 dark:bg-white/5 hover:bg-secondary/50 dark:hover:bg-white/10 text-foreground rounded-2xl font-black border border-border/50 dark:border-white/10 transition-all flex items-center gap-2 text-sm"
                            >
                                <Icons.Settings className="w-4 h-4 text-muted-foreground" />
                                {t('categories')}
                            </button>
                            <button
                                onClick={() => setIsAddModalOpen(true)}
                                className="px-6 py-3.5 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-black transition-all shadow-lg shadow-red-600/25 flex items-center gap-2 text-sm"
                            >
                                <Icons.Plus className="w-5 h-5" />
                                {t('add_new')}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-2xl border border-border/50 dark:border-white/10 flex items-center gap-5">
                        <div className="w-14 h-14 bg-red-400/20 rounded-2xl flex items-center justify-center text-red-500">
                            <Icons.TrendingDown className="w-8 h-8" />
                        </div>
                        <div>
                            <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest mb-1">{t('total_monthly')}</p>
                            <h3 className="text-3xl font-black text-foreground font-mono">{totalMonthlyExpenses.toLocaleString()} <span className="text-sm font-normal text-muted-foreground/50">EGP</span></h3>
                        </div>
                    </div>

                    <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-2xl border border-border/50 dark:border-white/10 flex items-center gap-5">
                        <div className="w-14 h-14 bg-primary/20 rounded-2xl flex items-center justify-center text-primary">
                            <Icons.Package className="w-8 h-8" />
                        </div>
                        <div>
                            <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest mb-1">{t('highest_category')}</p>
                            <h3 className="text-xl font-black text-foreground">{highestCategory.name}</h3>
                            <p className="text-xs text-muted-foreground font-mono">{highestCategory.amount.toLocaleString()} EGP</p>
                        </div>
                    </div>

                    <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-2xl border border-border/50 dark:border-white/10 flex items-center gap-5">
                        <div className="w-14 h-14 bg-blue-400/20 rounded-2xl flex items-center justify-center text-blue-500">
                            <Icons.Calendar className="w-8 h-8" />
                        </div>
                        <div>
                            <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest mb-1">{t('daily_average')}</p>
                            <h3 className="text-xl font-black text-foreground">{(totalMonthlyExpenses / 30).toLocaleString(undefined, { maximumFractionDigits: 0 })} <span className="text-sm font-normal">EGP/يوم</span></h3>
                        </div>
                    </div>
                </div>

                {/* Category Filter */}
                <div className="glass-panel p-6 rounded-2xl border border-border/50 dark:border-white/10 flex items-center gap-6 overflow-x-auto">
                    <div className="shrink-0 text-xs font-bold text-muted-foreground uppercase tracking-widest border-l border-border/50 dark:border-white/10 pl-4">{t('filter_by_category')}:</div>
                    <div className="flex gap-3">
                        <button
                            onClick={() => setFilterCategory('all')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${filterCategory === 'all' ? 'bg-white/10 text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                        >
                            {ct('all')}
                        </button>
                        {categories.map(cat => {
                            const catTotal = filteredExpenses.filter(e => e.categoryId === cat.id).reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
                            if (catTotal === 0 && filterCategory !== cat.id) return null;
                            return (
                                <button
                                    key={cat.id}
                                    onClick={() => setFilterCategory(cat.id)}
                                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap border ${filterCategory === cat.id ? 'bg-primary/20 border-primary text-primary' : 'border-border/50 dark:border-white/5 text-muted-foreground hover:border-border dark:hover:border-white/20 hover:text-foreground'}`}
                                >
                                    {cat.name} ({catTotal.toLocaleString()})
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Expenses Table */}
                <div className="bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl overflow-hidden shadow-lg">
                    <div className="overflow-x-auto">
                        <table className="w-full text-right">
                            <thead className="bg-background dark:bg-black/40 text-muted-foreground text-[10px] font-black uppercase tracking-widest border-b border-border/50 dark:border-white/5">
                                <tr>
                                    <th className="px-6 py-4">{t('date')}</th>
                                    <th className="px-6 py-4">{t('category')}</th>
                                    <th className="px-6 py-4">{t('note')}</th>
                                    <th className="px-6 py-4 text-left">{t('amount')}</th>
                                    <th className="px-6 py-4 w-16"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/30 dark:divide-white/5">
                                {loading ? (
                                    <tr><td colSpan="5" className="px-6 py-20 text-center text-muted-foreground">{ct('loading')}</td></tr>
                                ) : filteredExpenses.length === 0 ? (
                                    <tr><td colSpan="5" className="px-6 py-20 text-center text-muted-foreground">{t('no_expenses')}</td></tr>
                                ) : (
                                    filteredExpenses.map((exp) => (
                                        <tr key={exp.id} className="hover:bg-secondary/30 dark:hover:bg-white/2 transition-colors group">
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className="text-sm text-foreground font-mono">{new Date(exp.date).toLocaleDateString('ar-EG')}</span>
                                                    <span className="text-[10px] text-muted-foreground">{new Date(exp.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="px-2 py-0.5 rounded bg-secondary/50 dark:bg-white/5 text-[10px] text-muted-foreground font-bold border border-border/50 dark:border-white/5">
                                                    {categories.find(c => c.id === exp.categoryId)?.name || 'غير مصنف'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="text-sm text-foreground">{exp.description || exp.note || '---'}</span>
                                            </td>
                                            <td className="px-6 py-4 text-left">
                                                <span className="font-mono text-lg font-black text-red-600 dark:text-red-400">
                                                    -{parseFloat(exp.amount).toLocaleString()} <span className="text-[10px] font-normal opacity-50">EGP</span>
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-left">
                                                <button onClick={() => handleDelete(exp.id)} className="p-2 text-muted-foreground hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100">
                                                    <Icons.X className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Add Expense Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200" dir="rtl">
                    <div className="bg-background dark:bg-gray-900 border border-border dark:border-white/10 rounded-4xl w-full max-w-md p-8 shadow-2xl relative">
                        <button
                            onClick={() => setIsAddModalOpen(false)}
                            className="absolute top-6 left-6 text-muted-foreground hover:text-foreground transition-colors"
                        >
                            <Icons.X className="w-6 h-6" />
                        </button>

                        <div className="flex items-center gap-3 mb-8">
                            <div className="w-10 h-10 bg-red-500/20 rounded-xl flex items-center justify-center">
                                <Icons.TrendingDown className="text-red-500 w-5 h-5" />
                            </div>
                            <h2 className="text-2xl font-black text-foreground tracking-tight">{t('add_expense_title')}</h2>
                        </div>

                        <form onSubmit={handleAddExpense} className="space-y-5">
                            <div>
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest mb-2 block mr-1">المبلغ (EGP)</label>
                                <input
                                    type="number"
                                    required
                                    value={formData.amount}
                                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                    className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl px-4 py-4 text-3xl font-black text-foreground focus:outline-none focus:border-red-500 focus:ring-4 focus:ring-red-500/10 text-center font-mono"
                                    placeholder="0.00"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-black text-muted-foreground uppercase tracking-widest mb-2 block mr-1">التصنيف</label>
                                    <select
                                        required
                                        value={formData.categoryId}
                                        onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                                        className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:outline-none focus:border-primary text-sm appearance-none h-11"
                                    >
                                        <option value="" className="bg-background dark:bg-gray-900 text-muted-foreground">اختر التصنيف</option>
                                        {categories.map(c => (
                                            <option key={c.id} value={c.id} className="bg-background dark:bg-gray-900 text-foreground">{c.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-black text-muted-foreground uppercase tracking-widest mb-2 block mr-1">التاريخ</label>
                                    <input
                                        type="date"
                                        required
                                        value={formData.date}
                                        onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                        className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:outline-none focus:border-primary text-sm h-11"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest mb-2 block mr-1">البيان / الوصف</label>
                                <textarea
                                    required
                                    value={formData.note}
                                    onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                                    className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:outline-none focus:border-primary text-sm min-h-20 resize-none"
                                    placeholder="اكتب تفاصيل المصروف هنا..."
                                />
                            </div>

                            <button
                                type="submit"
                                className="w-full py-4 bg-red-600 hover:bg-red-700 text-white rounded-xl font-black shadow-xl shadow-red-600/20 transition-all hover:scale-[1.02] active:scale-95"
                            >
                                {t('save_expense')}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Category Modal */}
            {isCatModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200" dir="rtl">
                    <div className="bg-background dark:bg-gray-900 border border-border dark:border-white/10 rounded-4xl w-full max-w-md p-8 shadow-2xl relative">
                        <button
                            onClick={() => setIsCatModalOpen(false)}
                            className="absolute top-6 left-6 text-muted-foreground hover:text-foreground transition-colors"
                        >
                            <Icons.X className="w-6 h-6" />
                        </button>
                        <h2 className="text-xl font-black text-foreground mb-6">{t('categories')}</h2>

                        <form onSubmit={handleAddCategory} className="flex gap-2 mb-6">
                            <input
                                type="text"
                                value={newCatName}
                                onChange={(e) => setNewCatName(e.target.value)}
                                className="flex-1 bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-2 text-foreground focus:border-primary outline-none text-sm"
                                placeholder={t('category_name') + '...'}
                            />
                            <button className="px-4 py-2 bg-primary text-white rounded-xl font-bold text-sm">{ct('add')}</button>
                        </form>

                        <div className="space-y-2 max-h-75 overflow-y-auto pr-2">
                            {categories.map(cat => (
                                <div key={cat.id} className="flex items-center justify-between p-3 bg-secondary/30 dark:bg-white/5 rounded-xl border border-border/50 dark:border-white/5">
                                    <span className="text-sm font-bold text-foreground">{cat.name}</span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[10px] text-muted-foreground bg-background dark:bg-black/20 px-2 py-0.5 rounded">
                                            {expenses.filter(e => e.categoryId === cat.id).length} حركة
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </DashboardLayout>
    );
}
