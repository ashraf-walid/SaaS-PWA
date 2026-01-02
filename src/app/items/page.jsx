'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import Link from 'next/link';
import { getItems, toggleItemStatus } from '@/app/core/services/item.service';
import { getCategories } from '@/app/core/services/category.service';
import { useRouter } from 'next/navigation';

export default function ItemsPage() {
    const router = useRouter();
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState('all'); // all, active, inactive, outOfStock
    const [filterCategory, setFilterCategory] = useState('all');
    const [sortBy, setSortBy] = useState('name'); // name, quantity, price
    const [items, setItems] = useState([]);
    const [categoriesData, setCategoriesData] = useState([]);

    useEffect(() => {
        const loadData = async () => {
            const [itemsData, catsData] = await Promise.all([
                getItems(),
                getCategories()
            ]);
            setItems(itemsData);
            setCategoriesData(catsData);
        };

        loadData();
    }, []);

    // Get stock status
    const getStockStatus = (item) => {
        if (item.quantity === 0) {
            return { status: 'outOfStock', icon: '🔴', text: 'نفاد', color: 'text-red-400', bgColor: 'bg-red-500/10' };
        }
        if (item.quantity <= item.minQuantity) {
            return { status: 'lowStock', icon: '🟡', text: 'قريب من النفاد', color: 'text-yellow-400', bgColor: 'bg-yellow-500/10' };
        }
        return { status: 'inStock', icon: '🟢', text: 'متوفر', color: 'text-green-400', bgColor: 'bg-green-500/10' };
    };

    const handleToggleStatus = async (itemId) => {
        const result = await toggleItemStatus(itemId);

        if (!result.success) {
            console.error(result.error);
            return;
        }

        // Refresh UI state
        setItems(prev =>
            prev.map(item =>
                item.id === itemId ? result.data : item
            )
        );
    };

    // Filter and sort items
    const filteredItems = items
        .filter(item => {
            // Search filter
            const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.sku.toLowerCase().includes(searchQuery.toLowerCase());

            // Status filter
            let matchesStatus = true;
            if (filterStatus === 'active') matchesStatus = item.isActive;
            if (filterStatus === 'inactive') matchesStatus = !item.isActive;
            if (filterStatus === 'outOfStock') matchesStatus = item.quantity === 0;

            // Category filter
            const matchesCategory = filterCategory === 'all' || item.categoryId === filterCategory;

            return matchesSearch && matchesStatus && matchesCategory;
        })
        .sort((a, b) => {
            if (sortBy === 'name') return a.name.localeCompare(b.name, 'ar');
            if (sortBy === 'quantity') return a.quantity - b.quantity;
            if (sortBy === 'price') return a.sellPrice - b.sellPrice;
            return 0;
        });

    // Use real category data for filter
    const categories = [
        { id: 'all', name: 'جميع الفئات' },
        ...categoriesData
    ];

    const getCategoryName = (id) => {
        const cat = categoriesData.find(c => c.id === id);
        return cat ? cat.name : 'بدون فئة';
    };

    return (
        <DashboardLayout>
            <div className="space-y-6">
                {/* ① Top Bar (Header) */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center">
                            <Icons.Package className="text-primary w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-white">الأصناف</h1>
                            <p className="text-sm text-gray-400">
                                إجمالي الأصناف: <span className="text-primary font-bold">{items.length}</span>
                            </p>
                        </div>
                    </div>

                    <div className="flex gap-3">
                        <Link href="/items/import">
                            <button className="px-6 py-3 bg-white/5 hover:bg-white/10 text-white border border-white/10 rounded-lg font-bold transition-all flex items-center gap-2">
                                <Icons.Upload className="w-5 h-5" />
                                استيراد
                            </button>
                        </Link>
                        <Link href="/items/add">
                            <button className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-bold transition-all shadow-lg shadow-primary/25 flex items-center gap-2">
                                <Icons.Plus className="w-5 h-5" />
                                إضافة صنف جديد
                            </button>
                        </Link>
                    </div>
                </div>

                {/* ② Control Bar */}
                <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        {/* Search */}
                        <div className="md:col-span-2">
                            <label className="text-xs text-gray-400 mb-2 block">البحث</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="ابحث بالاسم أو رمز SKU..."
                                    className="w-full bg-black/30 border border-white/10 rounded-lg px-4 py-2.5 pr-10 text-white placeholder-gray-500 focus:outline-none focus:border-primary/50 transition-colors"
                                />
                                <Icons.Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 w-5 h-5" />
                            </div>
                        </div>

                        {/* Filter by Status */}
                        <div>
                            <label className="text-xs text-gray-400 mb-2 block">الحالة</label>
                            <select
                                value={filterStatus}
                                onChange={(e) => setFilterStatus(e.target.value)}
                                className="w-full bg-black/30 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-primary/50 transition-colors"
                            >
                                <option value="all">الكل</option>
                                <option value="active">نشط</option>
                                <option value="inactive">غير نشط</option>
                                <option value="outOfStock">نفاد المخزون</option>
                            </select>
                        </div>

                        {/* Filter by Category */}
                        <div>
                            <label className="text-xs text-gray-400 mb-2 block">الفئة</label>
                            <select
                                value={filterCategory}
                                onChange={(e) => setFilterCategory(e.target.value)}
                                className="w-full bg-black/30 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-primary/50 transition-colors"
                            >
                                {categories.map(cat => (
                                    <option key={cat.id} value={cat.id}>
                                        {cat.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Sort Options */}
                    <div className="mt-4 flex items-center gap-2">
                        <span className="text-sm text-gray-400">ترتيب حسب:</span>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setSortBy('name')}
                                className={`px-3 py-1.5 rounded-lg text-sm transition-all ${sortBy === 'name'
                                    ? 'bg-primary/20 text-primary border border-primary/30'
                                    : 'bg-white/5 text-gray-400 hover:text-white'
                                    }`}
                            >
                                الاسم
                            </button>
                            <button
                                onClick={() => setSortBy('quantity')}
                                className={`px-3 py-1.5 rounded-lg text-sm transition-all ${sortBy === 'quantity'
                                    ? 'bg-primary/20 text-primary border border-primary/30'
                                    : 'bg-white/5 text-gray-400 hover:text-white'
                                    }`}
                            >
                                الكمية
                            </button>
                            <button
                                onClick={() => setSortBy('price')}
                                className={`px-3 py-1.5 rounded-lg text-sm transition-all ${sortBy === 'price'
                                    ? 'bg-primary/20 text-primary border border-primary/30'
                                    : 'bg-white/5 text-gray-400 hover:text-white'
                                    }`}
                            >
                                السعر
                            </button>
                        </div>
                    </div>
                </div>

                {/* ③ Items Table */}
                <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-black/40 border-b border-white/10">
                                <tr>
                                    <th className="px-6 py-4 text-right text-sm font-bold text-gray-300">الاسم</th>
                                    <th className="px-6 py-4 text-right text-sm font-bold text-gray-300">SKU</th>
                                    <th className="px-6 py-4 text-right text-sm font-bold text-gray-300">التصنيف</th>
                                    <th className="px-6 py-4 text-right text-sm font-bold text-gray-300">الكمية</th>
                                    <th className="px-6 py-4 text-right text-sm font-bold text-gray-300">الحد الأدنى</th>
                                    <th className="px-6 py-4 text-right text-sm font-bold text-gray-300">سعر البيع</th>
                                    {/* <th className="px-6 py-4 text-right text-sm font-bold text-gray-300">حالة المخزون</th>
                                    <th className="px-6 py-4 text-right text-sm font-bold text-gray-300">الحالة</th> */}
                                    <th className="px-6 py-4 text-center text-sm font-bold text-gray-300">إجراءات</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {filteredItems.length === 0 ? (
                                    <tr>
                                        <td colSpan="9" className="px-6 py-12 text-center">
                                            <div className="flex flex-col items-center gap-3">
                                                <Icons.Package className="w-12 h-12 text-gray-600" />
                                                <p className="text-gray-400">لا توجد أصناف</p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredItems.map((item) => {
                                        const stockStatus = getStockStatus(item);
                                        return (
                                            <tr key={item.id} className="hover:bg-white/5 transition-colors">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                                                            <Icons.Package className="text-primary w-5 h-5" />
                                                        </div>
                                                        <Link href={`/items/${item.id}`} className="hover:underline">
                                                            <span className="font-medium text-white">{item.name}</span>
                                                        </Link>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-gray-300 font-mono text-sm">{item.sku}</td>
                                                <td className="px-6 py-4 text-gray-300">{getCategoryName(item.categoryId)}</td>
                                                <td className="px-6 py-4">
                                                    <span className={`font-bold ${stockStatus.color}`}>
                                                        {item.quantity} {item.unit}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-gray-400">{item.minQuantity}</td>
                                                <td className="px-6 py-4 text-white font-bold">
                                                    {item.sellPrice.toLocaleString()} EGP
                                                </td>
                                                {/* <td className="px-6 py-4">
                                                    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg ${stockStatus.bgColor}`}>
                                                        <span className="text-xs">{stockStatus.icon}</span>
                                                        <span className={`text-sm font-medium ${stockStatus.color}`}>
                                                            {stockStatus.text}
                                                        </span>
                                                    </div>
                                                </td> */}
                                                {/* <td className="px-6 py-4">
                                                    {item.isActive ? (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-500/10 text-green-400 rounded-lg text-sm font-medium">
                                                            <span className="w-2 h-2 bg-green-400 rounded-full"></span>
                                                            نشط
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-500/10 text-gray-400 rounded-lg text-sm font-medium">
                                                            <span className="w-2 h-2 bg-gray-400 rounded-full"></span>
                                                            معطل
                                                        </span>
                                                    )}
                                                </td> */}
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center justify-center gap-2">
                                                        <button
                                                            onClick={() => router.push(`/items/${item.id}/edit`)}
                                                            className="p-2 hover:bg-blue-500/10 text-blue-400 rounded-lg transition-colors"
                                                            title="تعديل"
                                                        >
                                                            <Icons.Edit className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleToggleStatus(item.id)}
                                                            className="p-2 hover:bg-red-500/10 text-red-400 rounded-lg transition-colors"
                                                            title={item.isActive ? 'تعطيل' : 'تفعيل'}
                                                        >
                                                            {item.isActive ? (
                                                                <Icons.EyeOff className="w-4 h-4" />
                                                            ) : (
                                                                <Icons.Eye className="w-4 h-4" />
                                                            )}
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

                {/* Summary Stats */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-gradient-to-br from-green-500/10 to-green-500/5 border border-green-500/20 rounded-xl p-5 flex justify-between items-center">
                        <span className="text-sm text-gray-400">متوفر</span>
                        <p className="text-3xl font-bold text-green-400">
                            {items.filter(i => getStockStatus(i).status === 'inStock').length}
                        </p>
                    </div>

                    <div className="bg-gradient-to-br from-yellow-500/10 to-yellow-500/5 border border-yellow-500/20 rounded-xl p-5 flex justify-between items-center">
                        <span className="text-sm text-gray-400">قريب من النفاد</span>
                        <p className="text-3xl font-bold text-yellow-400">
                            {items.filter(i => getStockStatus(i).status === 'lowStock').length}
                        </p>
                    </div>

                    <div className="bg-gradient-to-br from-red-500/10 to-red-500/5 border border-red-500/20 rounded-xl p-5 flex justify-between items-center">
                        <span className="text-sm text-gray-400">نفاد المخزون</span>
                        <p className="text-3xl font-bold text-red-400">
                            {items.filter(i => getStockStatus(i).status === 'outOfStock').length}
                        </p>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}
