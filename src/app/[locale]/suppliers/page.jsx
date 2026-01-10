// src/app/suppliers/page.jsx

'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import Link from 'next/link';
import { getSuppliers, toggleSupplierStatus } from '@/app/core/services/supplier.service';
import { useRouter } from 'next/navigation';

export default function SuppliersPage() {
    const router = useRouter();
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState('all');
    const [filterBalance, setFilterBalance] = useState('all');
    const [sortBy, setSortBy] = useState('name');
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            try {
                const data = await getSuppliers();
                setSuppliers(data);
            } catch (err) {
                console.error("Load Error:", err);
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, []);

    const handleToggleStatus = async (id) => {
        const result = await toggleSupplierStatus(id);
        if (result.success) {
            setSuppliers(prev => prev.map(s => s.id === id ? result.data : s));
        }
    };

    const filteredSuppliers = suppliers
        .filter(s => {
            const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (s.companyName && s.companyName.toLowerCase().includes(searchQuery.toLowerCase()));

            let matchesStatus = true;
            if (filterStatus === 'active') matchesStatus = s.isActive;
            if (filterStatus === 'inactive') matchesStatus = !s.isActive;

            let matchesBalance = true;
            if (filterBalance === 'debt') matchesBalance = s.balanceType === 'DEBIT' && s.currentBalance > 0;
            if (filterBalance === 'credit') matchesBalance = s.balanceType === 'CREDIT' && s.currentBalance > 0;
            if (filterBalance === 'zero') matchesBalance = s.currentBalance === 0;

            return matchesSearch && matchesStatus && matchesBalance;
        })
        .sort((a, b) => {
            if (sortBy === 'name') return a.name.localeCompare(b.name, 'ar');
            return 0;
        });

    const getBalanceDisplay = (s) => {
        let amount = s.currentBalance;
        let type = s.balanceType;

        // Auto-correct mechanism: If balance is negative, flip the type
        if (amount < 0) {
            amount = Math.abs(amount);
            type = type === 'CREDIT' ? 'DEBIT' : 'CREDIT';
        }

        if (amount === 0) return { text: '0.00', color: 'text-muted-foreground', label: 'خالص', rawType: 'ZERO', rawAmount: 0 };

        // In Suppliers Contect:
        // DEBIT usually means we paid in advance (Asset) -> Green
        // CREDIT usually means we owe them (Liability) -> Red

        // HOWEVER, User sees "Green" for "Owe them" which is wrong. 
        // User wants: Debt on us (Credit) = RED, Money for us (Debit) = GREEN.

        // If the data is coming as DEBIT but represents Debt, we need to swap UI.

        if (type === 'CREDIT') {
            return {
                text: `${amount.toLocaleString()} EGP`,
                color: 'text-red-400', // Changed to RED
                label: 'له عندنا (دائن)', // Swapped Label
                rawType: 'CREDIT',
                rawAmount: amount
            };
        }

        // CREDIT (Liability)
        return {
            text: `${amount.toLocaleString()} EGP`,
            color: 'text-green-400', // Changed to GREEN
            label: 'لنا عنده (مدين)', // Swapped Label
            rawType: 'DEBIT',
            rawAmount: amount
        };
    };

    return (
        <DashboardLayout>
            <div className="space-y-6" dir="rtl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center">
                            <Icons.Factory className="text-primary w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-foreground">الموردين</h1>
                            <p className="text-sm text-muted-foreground">إجمالي الموردين: <span className="text-primary font-bold">{suppliers.length}</span></p>
                        </div>
                    </div>
                    <Link href="/suppliers/add">
                        <button className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-bold transition-all shadow-lg shadow-primary/25 flex items-center gap-2">
                            <Icons.Plus className="w-5 h-5" />
                            إضافة مورد جديد
                        </button>
                    </Link>
                </div>

                <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 p-5 rounded-xl grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="md:col-span-2">
                        <label className="text-xs text-muted-foreground mb-2 block mr-1">البحث</label>
                        <div className="relative">
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="ابحث باسم المورد أو الشركة..."
                                className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg px-4 py-2.5 pr-10 text-foreground placeholder-muted-foreground focus:border-primary/50 outline-none"
                            />
                            <Icons.Search className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
                        </div>
                    </div>
                    <div>
                        <label className="text-xs text-muted-foreground mb-2 block mr-1">الحالة</label>
                        <select
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                            className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg px-4 py-2.5 text-foreground outline-none"
                        >
                            <option value="all">الكل</option>
                            <option value="active">نشط</option>
                            <option value="inactive">معطل</option>
                        </select>
                    </div>
                    <div>
                        <label className="text-xs text-muted-foreground mb-2 block mr-1">الرصيد</label>
                        <select
                            value={filterBalance}
                            onChange={(e) => setFilterBalance(e.target.value)}
                            className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg px-4 py-2.5 text-foreground outline-none"
                        >
                            <option value="all">كل الأرصدة</option>
                            <option value="debt">رصيد لنا لديه</option>
                            <option value="credit">رصيد له علينا</option>
                            <option value="zero">رصيد صفر</option>
                        </select>
                    </div>
                </div>

                <div className="bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-xl overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-secondary/50 dark:bg-black/40 border-b border-border dark:border-white/10">
                                <tr>
                                    <th className="px-6 py-4 text-right text-sm font-bold text-muted-foreground">المورد / الشركة</th>
                                    <th className="px-6 py-4 text-right text-sm font-bold text-muted-foreground">الاتصال</th>
                                    <th className="px-6 py-4 text-right text-sm font-bold text-muted-foreground">الرصيد الحالي</th>
                                    <th className="px-6 py-4 text-right text-sm font-bold text-muted-foreground">الحالة</th>
                                    <th className="px-6 py-4 text-center text-sm font-bold text-muted-foreground">إجراءات</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/30 dark:divide-white/5">
                                {loading ? (
                                    <tr><td colSpan="5" className="px-6 py-20 text-center text-muted-foreground"><Icons.RefreshCw className="w-10 h-10 text-primary animate-spin mx-auto" /><p className="mt-4">جاري التحميل...</p></td></tr>
                                ) : filteredSuppliers.length === 0 ? (
                                    <tr><td colSpan="5" className="px-6 py-20 text-center text-muted-foreground"><Icons.Factory className="w-12 h-12 mx-auto mb-4 opacity-20" />لا يوجد موردين</td></tr>
                                ) : (
                                    filteredSuppliers.map(s => {
                                        const balance = getBalanceDisplay(s);
                                        return (
                                            <tr key={s.id} className="hover:bg-secondary/30 dark:hover:bg-white/5 transition-colors group">
                                                <td className="px-6 py-4">
                                                    <Link href={`/suppliers/${s.id}`} className="flex items-center gap-3 group/link">
                                                        <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center text-primary font-bold group-hover/link:bg-primary/20 transition-colors">{s.name.charAt(0)}</div>
                                                        <div>
                                                            <p className="font-bold text-foreground group-hover/link:text-primary transition-colors underline-offset-4 decoration-primary/30 group-hover/link:underline">{s.name}</p>
                                                            <p className="text-xs text-blue-500">{s.companyName || 'فردي'}</p>
                                                        </div>
                                                    </Link>
                                                </td>
                                                <td className="px-6 py-4 text-sm text-foreground">
                                                    <p className="flex items-center gap-2"><Icons.Phone className="w-3 h-3 text-muted-foreground" />{s.phone || '---'}</p>
                                                    <p className="flex items-center gap-2 text-xs text-muted-foreground"><Icons.Email className="w-3 h-3" />{s.email || '---'}</p>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col">
                                                        <span className={`font-mono text-lg font-bold ${balance.color}`}>{balance.text}</span>
                                                        <span className="text-[10px] text-muted-foreground uppercase font-bold">{balance.label}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium ${s.isActive ? 'bg-green-500/10 text-green-400' : 'bg-gray-500/10 text-gray-400'}`}>
                                                        <span className={`w-2 h-2 rounded-full ${s.isActive ? 'bg-green-400 animate-pulse' : 'bg-gray-400'}`}></span>
                                                        {s.isActive ? 'نشط' : 'معطل'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <Link
                                                            href={`/suppliers/${s.id}/payment`}
                                                            className="p-2 hover:bg-green-500/10 text-green-400 rounded-lg transition-colors border border-transparent hover:border-green-500/20"
                                                            title="تسجيل دفعة للمورد"
                                                        >
                                                            <Icons.Banknote className="w-4 h-4" />
                                                        </Link>
                                                        <Link
                                                            href={`/suppliers/${s.id}`}
                                                            className="p-2 hover:bg-secondary text-foreground rounded-lg transition-colors border border-transparent hover:border-border"
                                                            title="كشف حساب المورد"
                                                        >
                                                            <Icons.Receipt className="w-4 h-4" />
                                                        </Link>
                                                        <button onClick={() => router.push(`/suppliers/${s.id}/edit`)} className="p-2 hover:bg-secondary text-foreground rounded-lg transition-colors border border-transparent hover:border-border"><Icons.Edit className="w-4 h-4" /></button>
                                                        <button onClick={() => handleToggleStatus(s.id)} className={`p-2 rounded-lg ${s.isActive ? 'text-red-400 hover:bg-red-500/10' : 'text-green-400 hover:bg-green-500/10'}`}>
                                                            {s.isActive ? <Icons.EyeOff className="w-4 h-4" /> : <Icons.Eye className="w-4 h-4" />}
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Summary Section */}
                {!loading && suppliers.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="bg-secondary/20 dark:bg-white/5 p-4 rounded-xl border border-border/10 flex items-center justify-between">
                            <div>
                                <p className="text-xs text-muted-foreground mb-1">صافي له عندنا (دائن)</p>
                                <p className="text-xl font-bold text-red-600 dark:text-red-500">
                                    {suppliers.reduce((acc, s) => {
                                        const { rawType, rawAmount } = getBalanceDisplay(s);
                                        // Since we swapped visually: CREDIT represents "Red/Liability" now
                                        return acc + (rawType === 'CREDIT' ? rawAmount : 0);
                                    }, 0).toLocaleString()} EGP
                                </p>
                            </div>
                            <div className="w-10 h-10 bg-red-500/10 rounded-lg flex items-center justify-center text-red-500">
                                <Icons.TrendingDown className="w-5 h-5" />
                            </div>
                        </div>
                        <div className="bg-secondary/20 dark:bg-white/5 p-4 rounded-xl border border-border/10 flex items-center justify-between">
                            <div>
                                <p className="text-xs text-muted-foreground mb-1">صافي لنا عنده (مدين)</p>
                                <p className="text-xl font-bold text-green-600 dark:text-green-400">
                                    {suppliers.reduce((acc, s) => {
                                        const { rawType, rawAmount } = getBalanceDisplay(s);
                                        // Since we swapped visually: DEBIT represents "Green/Asset" now
                                        return acc + (rawType === 'DEBIT' ? rawAmount : 0);
                                    }, 0).toLocaleString()} EGP
                                </p>
                            </div>
                            <div className="w-10 h-10 bg-green-500/10 rounded-lg flex items-center justify-center text-green-400">
                                <Icons.TrendingUp className="w-5 h-5" />
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </DashboardLayout>
    );
}
