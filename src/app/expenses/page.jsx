'use client';

import { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { getExpenses, addExpense, getExpenseCategories, addExpenseCategory, deleteExpense } from '@/app/core/services/expense.service';
import Link from 'next/link';

export default function ExpensesPage() {
    const [expenses, setExpenses] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterCategory, setFilterCategory] = useState('all');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isCatModalOpen, setIsCatModalOpen] = useState(false);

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
        } catch (err) {
            console.error("Expenses Load Error:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const totals = useMemo(() => {
        return expenses.reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);
    }, [expenses]);

    const filteredExpenses = expenses.filter(exp => {
        if (filterCategory === 'all') return true;
        return exp.categoryId === filterCategory;
    });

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
            <div className="space-y-6 animate-fade-in" dir="rtl">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-red-500/20 rounded-xl flex items-center justify-center">
                            <Icons.Receipt className="text-red-500 w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-white tracking-tight">المصروفات</h1>
                            <p className="text-sm text-gray-400">إدارة وتسجيل المصروفات النثرية والتشغيلية</p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={() => setIsCatModalOpen(true)}
                            className="px-4 py-3 bg-white/5 hover:bg-white/10 text-white rounded-lg font-bold border border-white/10 transition-all flex items-center gap-2"
                        >
                            تعديل التصنيفات
                        </button>
                        <button
                            onClick={() => setIsAddModalOpen(true)}
                            className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold transition-all shadow-lg shadow-red-600/25 flex items-center gap-2"
                        >
                            <Icons.Plus className="w-5 h-5" />
                            تسجيل مصروف جديد
                        </button>
                    </div>
                </div>

                {/* Summary Card */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div className="md:col-span-1 glass-panel p-6 rounded-2xl border border-white/10 bg-gradient-to-br from-red-500/10 to-transparent">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">إجمالي المصروفات</p>
                        <h2 className="text-3xl font-black text-red-500 font-mono">{totals.toLocaleString()} <span className="text-sm font-normal text-gray-500">EGP</span></h2>
                    </div>

                    <div className="md:col-span-3 glass-panel p-6 rounded-2xl border border-white/10 flex items-center gap-6 overflow-x-auto">
                        <div className="shrink-0 text-xs font-bold text-gray-400 uppercase tracking-widest border-l border-white/10 pl-4">حسب التصنيف:</div>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setFilterCategory('all')}
                                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${filterCategory === 'all' ? 'bg-white/10 text-white' : 'text-gray-500 hover:text-white'}`}
                            >
                                الكل
                            </button>
                            {categories.map(cat => {
                                const catTotal = expenses.filter(e => e.categoryId === cat.id).reduce((s, e) => s + e.amount, 0);
                                if (catTotal === 0 && filterCategory !== cat.id) return null;
                                return (
                                    <button
                                        key={cat.id}
                                        onClick={() => setFilterCategory(cat.id)}
                                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap border ${filterCategory === cat.id ? 'bg-primary/20 border-primary text-primary' : 'border-white/5 text-gray-500 hover:border-white/20 hover:text-white'}`}
                                    >
                                        {cat.name} ({catTotal.toLocaleString()})
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Expenses Table */}
                <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden shadow-2xl backdrop-blur-md">
                    <div className="overflow-x-auto">
                        <table className="w-full text-right">
                            <thead className="bg-black/40 text-gray-400 text-[10px] font-black uppercase tracking-widest border-b border-white/5">
                                <tr>
                                    <th className="px-6 py-4">التاريخ</th>
                                    <th className="px-6 py-4">التصنيف</th>
                                    <th className="px-6 py-4">الملاحظات</th>
                                    <th className="px-6 py-4 text-left">المبلغ</th>
                                    <th className="px-6 py-4"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {loading ? (
                                    <tr><td colSpan="5" className="px-6 py-20 text-center"><Icons.RefreshCw className="w-8 h-8 animate-spin text-primary/40 mx-auto" /></td></tr>
                                ) : filteredExpenses.length === 0 ? (
                                    <tr><td colSpan="5" className="px-6 py-20 text-center text-gray-500">لا توجد مصروفات مسجلة</td></tr>
                                ) : (
                                    filteredExpenses.map((exp) => (
                                        <tr key={exp.id} className="hover:bg-white/[0.02] transition-colors group">
                                            <td className="px-6 py-4">
                                                <span className="text-sm text-gray-300 font-mono">{new Date(exp.date).toLocaleDateString('ar-EG')}</span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="px-3 py-1 rounded-full bg-white/5 text-[10px] font-bold text-gray-400 border border-white/5">
                                                    {exp.categoryName}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="text-sm text-white">{exp.note || '---'}</span>
                                            </td>
                                            <td className="px-6 py-4 text-left">
                                                <span className="font-mono text-lg font-black text-red-400">
                                                    {exp.amount.toLocaleString()} <span className="text-[10px] font-normal opacity-50">EGP</span>
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-left">
                                                <button onClick={() => handleDelete(exp.id)} className="p-2 text-gray-600 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100">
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
                    <div className="bg-gray-900 border border-white/10 rounded-[2rem] w-full max-w-md p-8 shadow-2xl relative">
                        <button onClick={() => setIsAddModalOpen(false)} className="absolute top-6 left-6 text-gray-500 hover:text-white transition-colors"><Icons.X className="w-6 h-6" /></button>

                        <div className="flex items-center gap-3 mb-8">
                            <div className="w-10 h-10 bg-red-500/20 rounded-xl flex items-center justify-center">
                                <Icons.Plus className="text-red-500 w-5 h-5" />
                            </div>
                            <h2 className="text-2xl font-black text-white tracking-tight">تسجيل مصروف</h2>
                        </div>

                        <form onSubmit={handleAddExpense} className="space-y-5">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-2 block mr-1">المبلغ</label>
                                    <input
                                        type="number"
                                        required
                                        value={formData.amount}
                                        onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-red-500 transition-all font-mono"
                                        placeholder="0.00"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-2 block mr-1">التاريخ</label>
                                    <input
                                        type="date"
                                        required
                                        value={formData.date}
                                        onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-red-500 transition-all text-xs"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-2 block mr-1">التصنيف</label>
                                <select
                                    required
                                    value={formData.categoryId}
                                    onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-red-500 transition-all text-sm appearance-none"
                                >
                                    <option value="" className="bg-gray-900">اختر التصنيف...</option>
                                    {categories.map(c => (
                                        <option key={c.id} value={c.id} className="bg-gray-900">{c.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-2 block mr-1">ملاحظات</label>
                                <textarea
                                    value={formData.note}
                                    onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-red-500 transition-all text-sm min-h-[80px] resize-none"
                                    placeholder="أي تفاصيل تفصيلية للهزة..."
                                />
                            </div>

                            <button
                                type="submit"
                                className="w-full py-4 bg-red-600 hover:bg-red-700 text-white rounded-xl font-black shadow-xl shadow-red-600/20 transition-all hover:scale-[1.02] active:scale-95"
                            >
                                حفظ المصروف
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Category Modal */}
            {isCatModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200" dir="rtl">
                    <div className="bg-gray-900 border border-white/10 rounded-[2rem] w-full max-w-md p-8 shadow-2xl relative">
                        <button onClick={() => setIsCatModalOpen(false)} className="absolute top-6 left-6 text-gray-500 hover:text-white transition-colors"><Icons.X className="w-6 h-6" /></button>
                        <h2 className="text-xl font-black text-white mb-6">تصنيفات المصروفات</h2>

                        <form onSubmit={handleAddCategory} className="flex gap-2 mb-6">
                            <input
                                type="text"
                                value={newCatName}
                                onChange={(e) => setNewCatName(e.target.value)}
                                className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-white focus:border-primary outline-none text-sm"
                                placeholder="اسم تصنيف جديد..."
                            />
                            <button className="px-4 py-2 bg-primary text-white rounded-xl font-bold text-sm">إضافة</button>
                        </form>

                        <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                            {categories.map(cat => (
                                <div key={cat.id} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
                                    <span className="text-white text-sm font-bold">{cat.name}</span>
                                    <span className="text-[10px] text-gray-500">منذ {new Date(cat.createdAt).toLocaleDateString('ar-EG')}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </DashboardLayout>
    );
}
