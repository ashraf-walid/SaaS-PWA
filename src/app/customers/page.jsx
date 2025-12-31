// src/app/customers/page.jsx

'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import Link from 'next/link';
import { getCustomers, toggleCustomerStatus } from '@/app/core/services/customer.service';
import { useRouter } from 'next/navigation';

export default function CustomersPage() {
    const router = useRouter();
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState('all'); // all, active, inactive
    const [filterBalance, setFilterBalance] = useState('all'); // all, debt, credit, zero
    const [sortBy, setSortBy] = useState('name'); // name, balance
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadCustomers = async () => {
            setLoading(true);
            try {
                const data = await getCustomers();
                setCustomers(data);
            } catch (err) {
                console.error("Load Error:", err);
            } finally {
                setLoading(false);
            }
        };

        loadCustomers();
    }, []);

    const handleToggleStatus = async (customerId) => {
        const result = await toggleCustomerStatus(customerId);

        if (!result.success) {
            console.error(result.errors);
            return;
        }

        // Refresh UI state
        setCustomers(prev =>
            prev.map(c =>
                c.id === customerId ? result.data : c
            )
        );
    };

    // Filter and sort customers
    const filteredCustomers = customers
        .filter(c => {
            // Search filter
            const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (c.phone && c.phone.includes(searchQuery));

            // Status filter
            let matchesStatus = true;
            if (filterStatus === 'active') matchesStatus = c.isActive;
            if (filterStatus === 'inactive') matchesStatus = !c.isActive;

            // Balance filter
            let matchesBalance = true;
            if (filterBalance === 'debt') matchesBalance = c.balanceType === 'DEBIT' && c.currentBalance > 0;
            if (filterBalance === 'credit') matchesBalance = c.balanceType === 'CREDIT' && c.currentBalance > 0;
            if (filterBalance === 'zero') matchesBalance = c.currentBalance === 0;

            return matchesSearch && matchesStatus && matchesBalance;
        })
        .sort((a, b) => {
            if (sortBy === 'name') return a.name.localeCompare(b.name, 'ar');
            if (sortBy === 'balance') {
                const valA = a.balanceType === 'DEBIT' ? -a.currentBalance : a.currentBalance;
                const valB = b.balanceType === 'DEBIT' ? -b.currentBalance : b.currentBalance;
                return valB - valA;
            }
            return 0;
        });

    const getBalanceDisplay = (customer) => {
        if (customer.currentBalance === 0) {
            return { text: '0.00', color: 'text-gray-400', label: 'خالص' };
        }
        if (customer.balanceType === 'DEBIT') {
            return { text: `${customer.currentBalance.toLocaleString()} EGP`, color: 'text-red-400', label: 'مدين (عليه)' };
        }
        return { text: `${customer.currentBalance.toLocaleString()} EGP`, color: 'text-green-400', label: 'دائن (له)' };
    };

    return (
        <DashboardLayout>
            <div className="space-y-6" dir="rtl">
                {/* ① Top Bar */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center">
                            <Icons.User className="text-primary w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-white">العملاء</h1>
                            <p className="text-sm text-gray-400">
                                إجمالي العملاء المسجلين: <span className="text-primary font-bold">{customers.length}</span>
                            </p>
                        </div>
                    </div>

                    <Link href="/customers/add">
                        <button className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-bold transition-all shadow-lg shadow-primary/25 flex items-center gap-2 w-full md:w-auto justify-center">
                            <Icons.Plus className="w-5 h-5" />
                            إضافة عميل جديد
                        </button>
                    </Link>
                </div>

                {/* ② Control Bar */}
                <div className="glass-panel p-5 rounded-xl border border-white/10">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        {/* Search */}
                        <div className="md:col-span-2">
                            <label className="text-xs text-gray-400 mb-2 block mr-1">البحث</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="ابحث باسم العميل أو رقم الهاتف..."
                                    className="w-full bg-black/30 border border-white/10 rounded-lg px-4 py-2.5 pr-10 text-white placeholder-gray-500 focus:border-primary/50 outline-none transition-all"
                                />
                                <Icons.Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 w-5 h-5" />
                            </div>
                        </div>

                        {/* Filter Status */}
                        <div>
                            <label className="text-xs text-gray-400 mb-2 block mr-1">الحالة</label>
                            <select
                                value={filterStatus}
                                onChange={(e) => setFilterStatus(e.target.value)}
                                className="w-full bg-black/30 border border-white/10 rounded-lg px-4 py-2.5 text-white outline-none focus:border-primary/50"
                            >
                                <option value="all">كل الحالات</option>
                                <option value="active">نشط</option>
                                <option value="inactive">معطل</option>
                            </select>
                        </div>

                        {/* Filter Balance */}
                        <div>
                            <label className="text-xs text-gray-400 mb-2 block mr-1">الرصيد</label>
                            <select
                                value={filterBalance}
                                onChange={(e) => setFilterBalance(e.target.value)}
                                className="w-full bg-black/30 border border-white/10 rounded-lg px-4 py-2.5 text-white outline-none focus:border-primary/50"
                            >
                                <option value="all">كل الأرصدة</option>
                                <option value="debt">مدين (عليه مبالغ)</option>
                                <option value="credit">دائن (له أرصدة)</option>
                                <option value="zero">رصيد صفر</option>
                            </select>
                        </div>
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                        <span className="text-sm text-gray-400">ترتيب حسب:</span>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setSortBy('name')}
                                className={`px-3 py-1.5 rounded-lg text-sm transition-all ${sortBy === 'name' ? 'bg-primary/20 text-primary border border-primary/30' : 'bg-white/5 text-gray-400 hover:text-white'}`}
                            >
                                الاسم
                            </button>
                            <button
                                onClick={() => setSortBy('balance')}
                                className={`px-3 py-1.5 rounded-lg text-sm transition-all ${sortBy === 'balance' ? 'bg-primary/20 text-primary border border-primary/30' : 'bg-white/5 text-gray-400 hover:text-white'}`}
                            >
                                الرصيد
                            </button>
                        </div>
                    </div>
                </div>

                {/* ③ Customers Table */}
                <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden shadow-2xl">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-black/40 border-b border-white/10">
                                <tr>
                                    <th className="px-6 py-4 text-right text-sm font-bold text-gray-300">الاسم</th>
                                    <th className="px-6 py-4 text-right text-sm font-bold text-gray-300">الاتصال</th>
                                    <th className="px-6 py-4 text-right text-sm font-bold text-gray-300">الرصيد الحالي</th>
                                    <th className="px-6 py-4 text-right text-sm font-bold text-gray-300">الحالة</th>
                                    <th className="px-6 py-4 text-center text-sm font-bold text-gray-300">إجراءات</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {loading ? (
                                    <tr>
                                        <td colSpan="5" className="px-6 py-20 text-center">
                                            <div className="flex flex-col items-center gap-4">
                                                <Icons.RefreshCw className="w-10 h-10 text-primary animate-spin" />
                                                <p className="text-gray-400">جاري تحميل بيانات العملاء...</p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : filteredCustomers.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="px-6 py-20 text-center">
                                            <div className="flex flex-col items-center gap-4">
                                                <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center">
                                                    <Icons.User className="w-8 h-8 text-gray-600" />
                                                </div>
                                                <p className="text-gray-400 text-lg">لا يوجد عملاء يطابقون بحثك</p>
                                                <Link href="/customers/add">
                                                    <button className="text-primary hover:underline font-bold">إضافة عميل جديد الآن</button>
                                                </Link>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredCustomers.map((customer) => {
                                        const balance = getBalanceDisplay(customer);
                                        return (
                                            <tr key={customer.id} className="hover:bg-white/5 transition-colors group">
                                                <td className="px-6 py-4">
                                                    <Link href={`/customers/${customer.id}`} className="flex items-center gap-3 group/link">
                                                        <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center group-hover/link:bg-primary/20 transition-colors">
                                                            <span className="text-primary font-bold">{customer.name.charAt(0)}</span>
                                                        </div>
                                                        <div>
                                                            <p className="font-bold text-white group-hover/link:text-primary transition-colors underline-offset-4 decoration-primary/30 group-hover/link:underline">{customer.name}</p>
                                                            <p className="text-xs text-gray-500 truncate max-w-[200px]">{customer.address || 'لا يوجد عنوان'}</p>
                                                        </div>
                                                    </Link>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="space-y-1">
                                                        <p className="text-gray-300 text-sm flex items-center gap-2">
                                                            <Icons.Phone className="w-3 h-3 text-gray-500" />
                                                            {customer.phone || '---'}
                                                        </p>
                                                        {customer.email && (
                                                            <p className="text-xs text-gray-500 flex items-center gap-2">
                                                                <Icons.Email className="w-3 h-3 text-gray-500" />
                                                                {customer.email}
                                                            </p>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col">
                                                        <span className={`font-mono text-lg font-bold ${balance.color}`}>
                                                            {balance.text}
                                                        </span>
                                                        <span className="text-[10px] text-gray-500 uppercase font-bold">{balance.label}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    {customer.isActive ? (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-500/10 text-green-400 rounded-lg text-sm font-medium">
                                                            <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                                                            نشط
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-500/10 text-gray-400 rounded-lg text-sm font-medium">
                                                            <span className="w-2 h-2 bg-gray-400 rounded-full"></span>
                                                            معطل
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <Link
                                                            href={`/dashboard/customers/${customer.id}/payment`}
                                                            className="p-2 hover:bg-green-500/10 text-green-400 rounded-lg transition-colors border border-transparent hover:border-green-500/20"
                                                            title="تسجيل تحصيل"
                                                        >
                                                            <Icons.Banknote className="w-4 h-4" />
                                                        </Link>
                                                        <Link
                                                            href={`/customers/${customer.id}`}
                                                            className="p-2 hover:bg-white/10 text-white rounded-lg transition-colors border border-transparent hover:border-white/10"
                                                            title="سجل التعاملات"
                                                        >
                                                            <Icons.Receipt className="w-4 h-4" />
                                                        </Link>
                                                        <button
                                                            onClick={() => router.push(`/customers/${customer.id}/edit`)}
                                                            className="p-2 hover:bg-white/10 text-white rounded-lg transition-colors border border-transparent hover:border-white/10"
                                                            title="تعديل"
                                                        >
                                                            <Icons.Edit className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleToggleStatus(customer.id)}
                                                            className={`p-2 rounded-lg transition-colors border border-transparent hover:border-white/10 ${customer.isActive ? 'hover:bg-red-500/10 text-red-400' : 'hover:bg-green-500/10 text-green-400'}`}
                                                            title={customer.isActive ? 'تعطيل العميل' : 'تفعيل العميل'}
                                                        >
                                                            {customer.isActive ? <Icons.EyeOff className="w-4 h-4" /> : <Icons.Eye className="w-4 h-4" />}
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
                {!loading && customers.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="glass-panel p-4 rounded-xl border border-white/5 flex items-center justify-between">
                            <div>
                                <p className="text-xs text-gray-400 mb-1">إجمالي الديون (خارج)</p>
                                <p className="text-xl font-bold text-red-400">
                                    {customers.reduce((acc, c) => acc + (c.balanceType === 'DEBIT' ? c.currentBalance : 0), 0).toLocaleString()} EGP
                                </p>
                            </div>
                            <div className="w-10 h-10 bg-red-500/10 rounded-lg flex items-center justify-center text-red-400">
                                <Icons.TrendingDown className="w-5 h-5" />
                            </div>
                        </div>
                        <div className="glass-panel p-4 rounded-xl border border-white/5 flex items-center justify-between">
                            <div>
                                <p className="text-xs text-gray-400 mb-1">إجمالي الأرصدة (لينا)</p>
                                <p className="text-xl font-bold text-green-400">
                                    {customers.reduce((acc, c) => acc + (c.balanceType === 'CREDIT' ? c.currentBalance : 0), 0).toLocaleString()} EGP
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
