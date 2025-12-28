'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { getLocations } from '@/app/core/services/location.service';
import { getItems } from '@/app/core/services/item.service';
import { transferStock, getItemStock } from '@/app/core/services/stock.service';

export default function TransferPage() {
    const [locations, setLocations] = useState([]);
    const [items, setItems] = useState([]);
    const [selectedItem, setSelectedItem] = useState(null);
    const [itemStocks, setItemStocks] = useState([]);
    const [transferData, setTransferData] = useState({
        itemId: '',
        fromLocationId: '',
        toLocationId: '',
        quantity: 0,
        description: ''
    });
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const loadInitialData = async () => {
            const [locs, its] = await Promise.all([getLocations(), getItems(false)]);
            setLocations(locs);
            setItems(its);
        };
        loadInitialData();
    }, []);

    // Load stocks for the selected item across locations
    useEffect(() => {
        if (transferData.itemId) {
            getItemStock(transferData.itemId).then(setItemStocks);
            const item = items.find(i => i.id === transferData.itemId);
            setSelectedItem(item);
        } else {
            setItemStocks([]);
            setSelectedItem(null);
        }
    }, [transferData.itemId, items]);

    const handleTransfer = async (e) => {
        e.preventDefault();
        if (transferData.fromLocationId === transferData.toLocationId) {
            alert("لا يمكن التحويل لنفس المخزن");
            return;
        }

        setLoading(true);
        const result = await transferStock(transferData);
        setLoading(false);

        if (result.success) {
            alert("تم التحويل بنجاح");
            setTransferData({
                itemId: '',
                fromLocationId: '',
                toLocationId: '',
                quantity: 0,
                description: ''
            });
        } else {
            alert(result.errors.join('\n'));
        }
    };

    return (
        <DashboardLayout>
            <div className="max-w-4xl mx-auto space-y-6">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center text-primary">
                        <Icons.Truck className="w-6 h-6" />
                    </div>
                    <div>
                        <h1 className="text-3xl font-bold text-white">تحويل مخزني داخلي</h1>
                        <p className="text-sm text-gray-400">نقل الأصناف بين الفروع والمستودعات</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                    {/* Form Side */}
                    <div className="md:col-span-3">
                        <form onSubmit={handleTransfer} className="bg-white/5 border border-white/10 p-8 rounded-2xl space-y-6">
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm text-gray-400 mb-2">الصنف المراد تحويله</label>
                                    <select
                                        value={transferData.itemId}
                                        onChange={e => setTransferData({ ...transferData, itemId: e.target.value })}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary outline-none appearance-none"
                                        required
                                    >
                                        <option value="">اختر الصنف...</option>
                                        {items.map(item => (
                                            <option key={item.id} value={item.id}>{item.name} ({item.sku})</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm text-gray-400 mb-2">من (المخزن الحالي)</label>
                                        <select
                                            value={transferData.fromLocationId}
                                            onChange={e => setTransferData({ ...transferData, fromLocationId: e.target.value })}
                                            className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary outline-none"
                                            required
                                        >
                                            <option value="">اختر المصدر...</option>
                                            {locations.map(loc => (
                                                <option key={loc.id} value={loc.id}>{loc.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm text-gray-400 mb-2">إلى (الوجهة)</label>
                                        <select
                                            value={transferData.toLocationId}
                                            onChange={e => setTransferData({ ...transferData, toLocationId: e.target.value })}
                                            className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary outline-none"
                                            required
                                        >
                                            <option value="">اختر الوجهة...</option>
                                            {locations.map(loc => (
                                                <option key={loc.id} value={loc.id}>{loc.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm text-gray-400 mb-2">الكمية المحولة</label>
                                    <div className="relative">
                                        <input
                                            type="number"
                                            step="any"
                                            min="0.1"
                                            required
                                            value={transferData.quantity || ''}
                                            onChange={e => setTransferData({ ...transferData, quantity: parseFloat(e.target.value) })}
                                            className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary outline-none"
                                            placeholder="0.00"
                                        />
                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">{selectedItem?.unit || ''}</span>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm text-gray-400 mb-2">ملاحظات التحويل</label>
                                    <textarea
                                        value={transferData.description}
                                        onChange={e => setTransferData({ ...transferData, description: e.target.value })}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary outline-none min-h-[100px]"
                                        placeholder="سبب التحويل أو تعليمات إضافية..."
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className={`w-full py-4 bg-primary text-white font-bold rounded-xl shadow-lg shadow-primary/20 flex items-center justify-center gap-2 transition-all ${loading ? 'opacity-50 cursor-not-allowed' : 'hover:scale-[1.01]'}`}
                            >
                                {loading ? (
                                    'جاري المعالجة...'
                                ) : (
                                    <>
                                        <Icons.Truck className="w-5 h-5" />
                                        إتمام عملية التحويل
                                    </>
                                )}
                            </button>
                        </form>
                    </div>

                    {/* Stock View Side */}
                    <div className="md:col-span-2 space-y-6">
                        <div className="bg-white/5 border border-white/10 p-6 rounded-2xl h-full">
                            <h3 className="text-lg font-bold text-white mb-6 border-b border-white/5 pb-4 flex items-center gap-2">
                                <Icons.MapPin className="text-primary w-5 h-5" />
                                تواجد الصنف الحالي
                            </h3>

                            {!transferData.itemId ? (
                                <div className="text-center py-10">
                                    <p className="text-gray-500 text-sm">حدد صنفاً لعرض الكميات المتوفرة في المخازن</p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {itemStocks.map(stock => (
                                        <div key={stock.locationId} className={`p-4 rounded-xl border transition-all ${transferData.fromLocationId === stock.locationId ? 'bg-primary/10 border-primary/30' : 'bg-black/20 border-white/5'}`}>
                                            <div className="flex justify-between items-center">
                                                <span className="text-white font-medium">{stock.locationName}</span>
                                                <span className={`text-lg font-bold ${stock.quantity > 0 ? 'text-primary' : 'text-red-400'}`}>
                                                    {stock.quantity} <span className="text-xs text-gray-500 font-normal">{selectedItem?.unit}</span>
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                    {itemStocks.length === 0 && (
                                        <p className="text-center text-gray-500 py-6">لا يوجد مخزون مسجل لهذا الصنف في أي مكان</p>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}
