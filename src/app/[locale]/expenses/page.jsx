// src/app/[locale]/expenses/page.jsx

'use client';

import { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { getExpenses, addExpense, getExpenseCategories, addExpenseCategory, deleteExpense, updateExpense } from '@/app/core/services/expense.service';
import { Link } from '@/i18n/navigation';
import { useTranslations, useLocale } from 'next-intl';
import { useUser } from '@/app/contexts/UserContext';
import { getAllUsers } from '@/app/utils/users';

export default function ExpensesPage() {
    const t = useTranslations('Expenses');
    const ct = useTranslations('Common');
    const locale = useLocale();
    const { currentUser } = useUser();

    const [expenses, setExpenses] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterCategory, setFilterCategory] = useState('all');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isCatModalOpen, setIsCatModalOpen] = useState(false);
    const [editingExpense, setEditingExpense] = useState(null);
    const [users, setUsers] = useState([]);
    const [assignedUserId, setAssignedUserId] = useState(null);

    // Helper to check if expense was created today
    const canModify = (createdAt) => {
        if (!createdAt) return false;
        const now = new Date();
        const created = new Date(createdAt);
        return now.getFullYear() === created.getFullYear() &&
               now.getMonth() === created.getMonth() &&
               now.getDate() === created.getDate() &&
               Date.now() >= (createdAt - 60000); // Check for clock rollback too
    };

    // Date Navigation State
    const [viewMode, setViewMode] = useState('all'); // 'daily', 'monthly' or 'all'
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
            const [expData, catData, allUsers] = await Promise.all([
                getExpenses(),
                getExpenseCategories(),
                getAllUsers()
            ]);
            // Role-based filtering: Admin sees everything, others see only theirs
            const filteredData = currentUser?.role === 'admin'
                ? expData
                : expData.filter(e => e.createdBy === currentUser?.userId);

            setExpenses(filteredData);
            setCategories(catData);

            // Find earliest expense date
            if (expData.length > 0) {
                const earliest = Math.min(...expData.map(e => new Date(e.date).getTime()));
                setMinDate(new Date(earliest).toISOString().split('T')[0]);
            } else {
                setMinDate(new Date().toISOString().split('T')[0]);
            }
            setUsers(allUsers.filter(u => u.isActive));
            setAssignedUserId(currentUser?.userId);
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
        return { name: cat ? cat.name : t('highest_category_none'), amount: maxAmount };
    }, [expenses, categories, t]);

    const stats = useMemo(() => {
        const total = filteredExpenses.reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);
        return { total };
    }, [filteredExpenses]);

    const handleAddExpense = async (e) => {
        e.preventDefault();
        if (!formData.amount || !formData.categoryId) return;

        const selectedCat = categories.find(c => c.id === formData.categoryId);
        const result = await addExpense({
            ...formData,
            categoryName: selectedCat ? selectedCat.name : t('uncategorized'),
            createdBy: currentUser?.userId,
            userName: currentUser?.name,
            assignedUserId: assignedUserId || currentUser?.userId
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
        setViewMode('daily');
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

    const handleUpdateExpense = async (e) => {
        e.preventDefault();
        if (!editingExpense.amount || !editingExpense.categoryId) return;

        const selectedCat = categories.find(c => c.id === editingExpense.categoryId);
        const result = await updateExpense(editingExpense.id, {
            ...editingExpense,
            categoryName: selectedCat ? selectedCat.name : t('uncategorized')
        });

        if (result.success) {
            setIsEditModalOpen(false);
            setEditingExpense(null);
            loadData();
        } else {
            alert(result.error);
        }
    };

    const handleDelete = async (id) => {
        if (confirm(t('delete_confirm'))) {
            const result = await deleteExpense(id);
            if (result.success) {
                loadData();
            } else {
                alert(result.error);
            }
        }
    };

    return (
        <DashboardLayout>
            <div className="max-w-7xl mx-auto space-y-8 animate-fade-in" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
                {/* Header */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                    <div className="flex items-center gap-5">
                        <div className="w-14 h-14 bg-linear-to-tr from-red-500 to-rose-600 rounded-2xl flex items-center justify-center text-white shadow-xl rotate-3">
                            <Icons.Receipt className="w-8 h-8" />
                        </div>
                        <div>
                            <h1 className="text-4xl font-black text-foreground tracking-tight">{t('title')}</h1>
                            <p className="text-sm text-muted-foreground font-black uppercase tracking-widest mt-1">{t('description')}</p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                        {/* View Mode & Date Navigator */}
                        <div className="flex items-center bg-secondary/30 dark:bg-white/5 p-1.5 rounded-2xl border border-border/50 dark:border-white/10 shadow-lg backdrop-blur-md">
                            <button
                                onClick={() => setViewMode('all')}
                                className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all ${viewMode === 'all' ? 'bg-red-600 text-white shadow-lg' : 'text-muted-foreground hover:text-foreground hover:bg-white/5'}`}
                            >
                                {t('view_all')}
                            </button>
                            <button
                                onClick={() => setViewMode('daily')}
                                className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all ${viewMode === 'daily' ? 'bg-red-600 text-white shadow-lg' : 'text-muted-foreground hover:text-foreground hover:bg-white/5'}`}
                            >
                                {t('view_daily')}
                            </button>
                            <button
                                onClick={() => setViewMode('monthly')}
                                className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all ${viewMode === 'monthly' ? 'bg-red-600 text-white shadow-lg' : 'text-muted-foreground hover:text-foreground hover:bg-white/5'}`}
                            >
                                {t('view_monthly')}
                            </button>

                            {(viewMode === 'daily' || viewMode === 'monthly') && (
                                <div className={`flex items-center ${locale === 'ar' ? 'border-r pr-2 mr-2' : 'border-l pl-2 ml-2'} border-border/50 dark:border-white/10`}>
                                    <button
                                        onClick={() => viewMode === 'daily' ? navigateDate(-1) : navigateMonth(-1)}
                                        className="p-2 hover:bg-white/10 rounded-lg transition-all disabled:opacity-20 text-red-500"
                                    >
                                        {locale === 'ar' ? <Icons.ArrowRight className="w-5 h-5" /> : <Icons.ArrowLeft className="w-5 h-5" />}
                                    </button>

                                    {viewMode === 'daily' ? (
                                        <input
                                            type="date"
                                            value={selectedDate}
                                            min={minDate}
                                            max={new Date().toISOString().split('T')[0]}
                                            onChange={(e) => setSelectedDate(e.target.value)}
                                            className="bg-transparent text-foreground font-black text-xs text-center outline-none cursor-pointer w-32"
                                        />
                                    ) : (
                                        <input
                                            type="month"
                                            value={selectedMonth}
                                            onChange={(e) => setSelectedMonth(e.target.value)}
                                            className="bg-transparent text-foreground font-black text-xs text-center outline-none cursor-pointer w-32"
                                        />
                                    )}

                                    <button
                                        onClick={() => viewMode === 'daily' ? navigateDate(1) : navigateMonth(1)}
                                        disabled={viewMode === 'daily' ? selectedDate === new Date().toISOString().split('T')[0] : selectedMonth === new Date().toISOString().slice(0, 7)}
                                        className="p-2 hover:bg-white/10 rounded-lg transition-all disabled:opacity-20 text-red-500"
                                    >
                                        {locale === 'ar' ? <Icons.ArrowLeft className="w-5 h-5" /> : <Icons.ArrowRight className="w-5 h-5" />}
                                    </button>
                                </div>
                            )}
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={() => setIsCatModalOpen(true)}
                                className="px-6 py-4 bg-secondary/30 dark:bg-white/5 hover:bg-secondary/50 dark:hover:bg-white/10 text-foreground rounded-2xl font-black border border-border/50 dark:border-white/10 transition-all flex items-center gap-3 text-sm shadow-sm"
                            >
                                <Icons.Settings className="w-5 h-5 text-muted-foreground" />
                                {t('categories')}
                            </button>
                            <button
                                onClick={() => setIsAddModalOpen(true)}
                                className="px-8 py-4 bg-red-600 hover:bg-red-500 text-white rounded-2xl font-black transition-all shadow-xl shadow-red-500/30 flex items-center gap-3 text-sm transform hover:scale-[1.02] active:scale-95"
                            >
                                <Icons.Plus className="w-6 h-6" />
                                {t('add_new')}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    <div className="bg-secondary/20 dark:bg-white/5 p-8 rounded-[2.5rem] border-2 border-border/50 dark:border-white/10 flex items-center gap-6 backdrop-blur-sm transition-all hover:scale-[1.02] hover:shadow-2xl group">
                        <div className="w-16 h-16 bg-red-400/10 rounded-3xl flex items-center justify-center text-red-500 group-hover:scale-110 transition-transform">
                            <Icons.TrendingDown className="w-10 h-10" />
                        </div>
                        <div>
                            <p className="text-[10px] text-muted-foreground font-black uppercase tracking-[0.2em] mb-1">{t('total_monthly')}</p>
                            <h3 className="text-3xl font-black text-foreground font-mono leading-none">
                                {totalMonthlyExpenses.toLocaleString()} <span className="text-xs font-normal opacity-50">{ct('currency_egp')}</span>
                            </h3>
                        </div>
                    </div>

                    <div className="bg-secondary/20 dark:bg-white/5 p-8 rounded-[2.5rem] border-2 border-border/50 dark:border-white/10 flex items-center gap-6 backdrop-blur-sm transition-all hover:scale-[1.02] hover:shadow-2xl group">
                        <div className="w-16 h-16 bg-blue-400/10 rounded-3xl flex items-center justify-center text-blue-500 group-hover:scale-110 transition-transform">
                            <Icons.Package className="w-10 h-10" />
                        </div>
                        <div>
                            <p className="text-[10px] text-muted-foreground font-black uppercase tracking-[0.2em] mb-1">{t('highest_category')}</p>
                            <h3 className="text-2xl font-black text-foreground leading-none mb-1">{highestCategory.name}</h3>
                            <p className="text-[10px] text-muted-foreground font-mono font-bold">{highestCategory.amount.toLocaleString()} {ct('currency_egp')}</p>
                        </div>
                    </div>

                    <div className="bg-secondary/20 dark:bg-white/5 p-8 rounded-[2.5rem] border-2 border-border/50 dark:border-white/10 flex items-center gap-6 backdrop-blur-sm transition-all hover:scale-[1.02] hover:shadow-2xl group">
                        <div className="w-16 h-16 bg-amber-400/10 rounded-3xl flex items-center justify-center text-amber-500 group-hover:scale-110 transition-transform">
                            <Icons.Calendar className="w-10 h-10" />
                        </div>
                        <div>
                            <p className="text-[10px] text-muted-foreground font-black uppercase tracking-[0.2em] mb-1">{t('daily_average')}</p>
                            <h3 className="text-2xl font-black text-foreground font-mono leading-none">
                                {(totalMonthlyExpenses / 30).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                                <span className="text-[10px] font-normal opacity-50 mr-2">{t('daily_average_unit')}</span>
                            </h3>
                        </div>
                    </div>
                </div>

                {/* Category Filter */}
                <div className="bg-secondary/10 dark:bg-white/5 p-4 rounded-3xl border border-border/50 dark:border-white/10 flex items-center gap-6 overflow-x-auto shadow-inner no-scrollbar">
                    <div className={`shrink-0 text-[10px] font-black text-muted-foreground uppercase tracking-widest ${locale === 'ar' ? 'border-l pl-6' : 'border-r pr-6'} border-border/50 dark:border-white/10`}>{t('filter_by_category')}:</div>
                    <div className="flex gap-3">
                        <button
                            onClick={() => setFilterCategory('all')}
                            className={`px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap shadow-sm ${filterCategory === 'all' ? 'bg-background dark:bg-white/10 text-foreground ring-1 ring-border shadow-md' : 'text-muted-foreground hover:text-foreground hover:bg-white/5'}`}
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
                                    className={`px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap border shadow-sm ${filterCategory === cat.id ? 'bg-red-500/10 border-red-500/50 text-red-500 ring-2 ring-red-500/5' : 'border-border/50 dark:border-white/5 text-muted-foreground hover:border-border dark:hover:border-white/20 hover:text-foreground'}`}
                                >
                                    {cat.name} <span className="opacity-50 mx-1">{catTotal.toLocaleString()}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Expenses Table */}
                <div className="bg-secondary/20 dark:bg-white/5 border-2 border-border/50 dark:border-white/10 rounded-[3rem] overflow-hidden shadow-2xl backdrop-blur-md">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-background dark:bg-black/40 text-muted-foreground text-[10px] font-black uppercase tracking-[0.2em] border-b border-border/50 dark:border-white/5">
                                <tr>
                                    <th className={`px-8 py-6 ${locale === 'ar' ? 'text-right' : 'text-left'}`}>{t('date')}</th>
                                    <th className={`px-8 py-6 ${locale === 'ar' ? 'text-right' : 'text-left'}`}>{t('category')}</th>
                                    <th className={`px-8 py-6 ${locale === 'ar' ? 'text-right' : 'text-left'}`}>{t('note')}</th>
                                    <th className={`px-8 py-6 ${locale === 'ar' ? 'text-left' : 'text-right'}`}>{t('amount')}</th>
                                    <th className="px-8 py-6 w-20"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/30 dark:divide-white/5">
                                {loading ? (
                                    <tr><td colSpan="5" className="px-8 py-32 text-center text-muted-foreground font-black animate-pulse uppercase tracking-widest">{ct('loading')}</td></tr>
                                ) : filteredExpenses.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="px-8 py-32 text-center">
                                            <Icons.Receipt className="w-20 h-20 text-muted-foreground/20 mx-auto mb-6" />
                                            <p className="text-xl font-black text-muted-foreground">{t('no_expenses')}</p>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredExpenses.map((exp) => (
                                        <tr key={exp.id} className="hover:bg-secondary/30 dark:hover:bg-white/2 transition-all group">
                                            <td className="px-8 py-6">
                                                <div className="flex flex-col">
                                                    <span className="text-sm text-foreground font-black font-mono">{new Date(exp.date).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US')}</span>
                                                    <span className="text-[10px] text-muted-foreground font-bold">{new Date(exp.createdAt).toLocaleTimeString(locale === 'ar' ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-6">
                                                <span className="px-4 py-2 rounded-xl bg-background/50 dark:bg-black/30 text-[10px] text-muted-foreground font-black uppercase tracking-widest border border-border/50 dark:border-white/5">
                                                    {categories.find(c => c.id === exp.categoryId)?.name || t('uncategorized')}
                                                </span>
                                            </td>
                                            <td className="px-8 py-6">
                                                <span className="text-sm text-foreground font-bold">{exp.description || exp.note || '---'}</span>
                                            </td>
                                            <td className={`px-8 py-6 ${locale === 'ar' ? 'text-left' : 'text-right'}`}>
                                                <span className="font-mono text-2xl font-black text-red-600 dark:text-red-400">
                                                    -{parseFloat(exp.amount).toLocaleString()} <span className="text-[10px] font-normal opacity-50 uppercase">{ct('currency_egp')}</span>
                                                </span>
                                            </td>
                                            <td className="px-8 py-6">
                                                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all">
                                                    {canModify(exp.createdAt) && (
                                                        <>
                                                            <button 
                                                                onClick={() => {
                                                                    setEditingExpense({
                                                                        ...exp,
                                                                        date: new Date(exp.date).toISOString().split('T')[0]
                                                                    });
                                                                    setIsEditModalOpen(true);
                                                                }} 
                                                                className="p-3 bg-blue-500/10 text-blue-500 hover:bg-blue-500 hover:text-white rounded-2xl transition-all shadow-lg"
                                                            >
                                                                <Icons.Edit className="w-5 h-5" />
                                                            </button>
                                                            <button 
                                                                onClick={() => handleDelete(exp.id)} 
                                                                className="p-3 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white rounded-2xl transition-all shadow-lg"
                                                            >
                                                                <Icons.Trash className="w-5 h-5" />
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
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
                <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/90 backdrop-blur-md animate-in fade-in duration-300" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
                    <div className="bg-background dark:bg-gray-950 border border-border dark:border-white/10 rounded-[3rem] w-full max-w-lg overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.5)] relative">
                        <div className="absolute top-0 left-0 w-full h-2 bg-linear-to-r from-transparent via-red-500 to-transparent opacity-50"></div>

                        <div className="p-10 border-b border-border dark:border-white/10 flex justify-between items-center">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-red-500/20 rounded-2xl flex items-center justify-center">
                                    <Icons.Plus className="text-red-500 w-6 h-6" />
                                </div>
                                <h2 className="text-3xl font-black text-foreground tracking-tight">{t('add_expense_title')}</h2>
                            </div>
                            <button onClick={() => setIsAddModalOpen(false)} className="text-muted-foreground hover:text-foreground p-2 hover:bg-secondary rounded-2xl transition-all">
                                <Icons.X className="w-8 h-8" />
                            </button>
                        </div>

                        <form onSubmit={handleAddExpense} className="p-10 space-y-8">
                            <div className="space-y-3">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest block ml-1">{t('amount_label')}</label>
                                <input
                                    type="number"
                                    required
                                    value={formData.amount}
                                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                    className="w-full bg-secondary/30 dark:bg-white/5 border border-border dark:border-white/10 rounded-3xl px-6 py-6 text-5xl font-black text-foreground focus:border-red-500 focus:ring-8 focus:ring-red-500/5 outline-none transition-all shadow-inner text-center font-mono"
                                    placeholder="0.00"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-6">
                                <div className="space-y-3">
                                    <label className="text-xs font-black text-muted-foreground uppercase tracking-widest block ml-1">{t('category')}</label>
                                    <div className="relative">
                                        <select
                                            required
                                            value={formData.categoryId}
                                            onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                                            className="w-full appearance-none bg-secondary/30 dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl px-6 py-4 text-sm font-bold text-foreground focus:border-red-500 outline-none transition-all h-14"
                                        >
                                            <option value="" className="bg-background dark:bg-gray-950 text-muted-foreground">{t('category_select_hint')}</option>
                                            {categories.map(c => (
                                                <option key={c.id} value={c.id} className="bg-background dark:bg-gray-950 text-foreground">{c.name}</option>
                                            ))}
                                        </select>
                                        <div className={`absolute inset-y-0 ${locale === 'ar' ? 'right-4' : 'left-4'} flex items-center pointer-events-none text-muted-foreground`}>
                                            <Icons.ChevronDown className="w-5 h-5" />
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    <label className="text-xs font-black text-muted-foreground uppercase tracking-widest block ml-1">{t('date')}</label>
                                    <input
                                        type="date"
                                        className="w-full bg-secondary/30 dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl px-6 py-4 text-sm font-bold text-foreground outline-none cursor-not-allowed opacity-70 h-14"
                                        value={formData.date}
                                        readOnly
                                    />
                                </div>
                            </div>
                            
                            {/* Assigned User (Admin Only) */}
                            {currentUser?.role === 'admin' && (
                                <div className="space-y-3">
                                    <label className="text-xs font-black text-muted-foreground uppercase tracking-widest block ml-1">{t('assigned_user_label') || "المسؤول عن العهدة"}</label>
                                    <div className="relative">
                                        <select
                                            value={assignedUserId || ''}
                                            onChange={(e) => setAssignedUserId(e.target.value)}
                                            className="w-full appearance-none bg-secondary/30 dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl px-6 py-4 text-sm font-bold text-foreground focus:border-red-500 outline-none transition-all h-14"
                                        >
                                            {users.map(u => (
                                                <option key={u.id} value={u.id} className="bg-background dark:bg-gray-950 text-foreground">{u.name} ({u.role})</option>
                                            ))}
                                        </select>
                                        <div className={`absolute inset-y-0 ${locale === 'ar' ? 'right-4' : 'left-4'} flex items-center pointer-events-none text-muted-foreground`}>
                                            <Icons.ChevronDown className="w-5 h-5" />
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="space-y-3">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest block ml-1">{t('note')}</label>
                                <textarea
                                    required
                                    value={formData.note}
                                    onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                                    className="w-full bg-secondary/30 dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl px-6 py-4 text-sm font-bold text-foreground focus:border-red-500 outline-none transition-all min-h-32 resize-none shadow-inner"
                                    placeholder={t('note_placeholder')}
                                />
                            </div>

                            <button
                                type="submit"
                                className="w-full py-6 bg-red-600 text-white font-black text-2xl rounded-3xl shadow-2xl shadow-red-500/30 transition-all hover:bg-red-500 hover:scale-[1.02] active:scale-95"
                            >
                                {t('save_expense')}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Expense Modal */}
            {isEditModalOpen && editingExpense && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/90 backdrop-blur-md animate-in fade-in duration-300" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
                    <div className="bg-background dark:bg-gray-950 border border-border dark:border-white/10 rounded-[3rem] w-full max-w-lg overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.5)] relative">
                        <div className="absolute top-0 left-0 w-full h-2 bg-linear-to-r from-transparent via-blue-500 to-transparent opacity-50"></div>

                        <div className="p-10 border-b border-border dark:border-white/10 flex justify-between items-center">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-blue-500/20 rounded-2xl flex items-center justify-center">
                                    <Icons.Edit className="text-blue-500 w-6 h-6" />
                                </div>
                                <h2 className="text-3xl font-black text-foreground tracking-tight">{t('edit_expense_title') || 'تعديل مصروف'}</h2>
                            </div>
                            <button onClick={() => setIsEditModalOpen(false)} className="text-muted-foreground hover:text-foreground p-2 hover:bg-secondary rounded-2xl transition-all">
                                <Icons.X className="w-8 h-8" />
                            </button>
                        </div>

                        <form onSubmit={handleUpdateExpense} className="p-10 space-y-8">
                            <div className="space-y-3">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest block ml-1">{t('amount_label')}</label>
                                <input
                                    type="number"
                                    required
                                    value={editingExpense.amount}
                                    onChange={(e) => setEditingExpense({ ...editingExpense, amount: e.target.value })}
                                    className="w-full bg-secondary/30 dark:bg-white/5 border border-border dark:border-white/10 rounded-3xl px-6 py-6 text-5xl font-black text-foreground focus:border-blue-500 focus:ring-8 focus:ring-blue-500/5 outline-none transition-all shadow-inner text-center font-mono"
                                    placeholder="0.00"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-6">
                                <div className="space-y-3">
                                    <label className="text-xs font-black text-muted-foreground uppercase tracking-widest block ml-1">{t('category')}</label>
                                    <div className="relative">
                                        <select
                                            required
                                            value={editingExpense.categoryId}
                                            onChange={(e) => setEditingExpense({ ...editingExpense, categoryId: e.target.value })}
                                            className="w-full appearance-none bg-secondary/30 dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl px-6 py-4 text-sm font-bold text-foreground focus:border-blue-500 outline-none transition-all h-14"
                                        >
                                            {categories.map(c => (
                                                <option key={c.id} value={c.id} className="bg-background dark:bg-gray-950 text-foreground">{c.name}</option>
                                            ))}
                                        </select>
                                        <div className={`absolute inset-y-0 ${locale === 'ar' ? 'right-4' : 'left-4'} flex items-center pointer-events-none text-muted-foreground`}>
                                            <Icons.ChevronDown className="w-5 h-5" />
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    <label className="text-xs font-black text-muted-foreground uppercase tracking-widest block ml-1">{t('date')}</label>
                                    <input
                                        type="date"
                                        className="w-full bg-secondary/30 dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl px-6 py-4 text-sm font-bold text-foreground outline-none cursor-not-allowed opacity-70 h-14"
                                        value={editingExpense.date}
                                        readOnly
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest block ml-1">{t('note')}</label>
                                <textarea
                                    required
                                    value={editingExpense.note || ''}
                                    onChange={(e) => setEditingExpense({ ...editingExpense, note: e.target.value })}
                                    className="w-full bg-secondary/30 dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl px-6 py-4 text-sm font-bold text-foreground focus:border-blue-500 outline-none transition-all min-h-32 resize-none shadow-inner"
                                    placeholder={t('note_placeholder')}
                                />
                            </div>

                            <button
                                type="submit"
                                className="w-full py-6 bg-blue-600 text-white font-black text-2xl rounded-3xl shadow-2xl shadow-blue-500/30 transition-all hover:bg-blue-500 hover:scale-[1.02] active:scale-95"
                            >
                                {t('save_expense') || 'حفظ التعديلات'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Category Modal */}
            {isCatModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/90 backdrop-blur-md animate-in fade-in duration-300" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
                    <div className="bg-background dark:bg-gray-950 border border-border dark:border-white/10 rounded-[3rem] w-full max-w-lg overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.5)] relative">
                        <div className="absolute top-0 left-0 w-full h-2 bg-linear-to-r from-transparent via-blue-500 to-transparent opacity-50"></div>

                        <div className="p-10 border-b border-border dark:border-white/10 flex justify-between items-center">
                            <h2 className="text-3xl font-black text-foreground tracking-tight">{t('categories')}</h2>
                            <button onClick={() => setIsCatModalOpen(false)} className="text-muted-foreground hover:text-foreground p-2 hover:bg-secondary rounded-2xl transition-all">
                                <Icons.X className="w-8 h-8" />
                            </button>
                        </div>

                        <div className="p-10 space-y-8">
                            <form onSubmit={handleAddCategory} className="flex gap-4">
                                <input
                                    type="text"
                                    value={newCatName}
                                    onChange={(e) => setNewCatName(e.target.value)}
                                    className="flex-1 bg-secondary/30 dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl px-6 py-4 text-foreground focus:border-blue-500 focus:ring-8 focus:ring-blue-500/5 outline-none transition-all shadow-inner text-sm font-bold"
                                    placeholder={t('category_name') + '...'}
                                />
                                <button className="px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-black transition-all shadow-xl shadow-blue-500/30 flex items-center gap-2 transform hover:scale-[1.02] active:scale-95">
                                    {ct('add')}
                                </button>
                            </form>

                            <div className="space-y-3 max-h-96 overflow-y-auto pr-2 no-scrollbar">
                                {categories.map(cat => (
                                    <div key={cat.id} className="flex items-center justify-between p-6 bg-secondary/30 dark:bg-white/5 rounded-2xl border border-border/50 dark:border-white/5 transition-all hover:border-blue-500/30">
                                        <div className="flex items-center gap-4">
                                            <div className="w-10 h-10 bg-blue-500/10 rounded-xl flex items-center justify-center text-blue-500">
                                                <Icons.Tag className="w-5 h-5" />
                                            </div>
                                            <span className="text-lg font-black text-foreground">{cat.name}</span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="text-[10px] font-black text-muted-foreground bg-background/50 dark:bg-black/30 px-3 py-1.5 rounded-lg border border-border/50 dark:border-white/5 uppercase tracking-widest">
                                                {expenses.filter(e => e.categoryId === cat.id).length} {t('transactions_count')}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </DashboardLayout>
        
    );
}
