'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { getItemById } from '@/app/core/services/item.service';
import { getItemStock, getStockMovements } from '@/app/core/services/stock.service';
import { getLocations } from '@/app/core/services/location.service';

export default function ItemDetailsPage() {
    const { id } = useParams();
    const router = useRouter();
    const [item, setItem] = useState(null);
    const [stocks, setStocks] = useState([]);
    const [movements, setMovements] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadItemData = async () => {
            const [itemData, stockData, moveData] = await Promise.all([
                getItemById(id),
                getItemStock(id),
                getStockMovements(id)
            ]);

            setItem(itemData);
            setStocks(stockData);
            setMovements(moveData.sort((a, b) => b.createdAt - a.createdAt));
            setLoading(false);
        };
        loadItemData();
    }, [id]);

    if (loading) return <DashboardLayout><p className="text-white">جاري التحميل...</p></DashboardLayout>;
    if (!item) return <DashboardLayout><p className="text-white">الصنف غير موجود</p></DashboardLayout>;

    return (
        <DashboardLayout>
            <div className="space-y-8">
                {/* Back Button */}
                <button onClick={() => router.back()} className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors">
                    <Icons.ArrowLeft className="w-5 h-5" />
                    العودة للأصناف
                </button>

                {/* Header Information */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-white/5 border border-white/10 p-8 rounded-3xl">
                    <div className="flex items-center gap-6">
                        <div className="w-20 h-20 bg-primary/20 rounded-2xl flex items-center justify-center text-primary">
                            <Icons.Package className="w-10 h-10" />
                        </div>
                        <div>
                            <h1 className="text-4xl font-bold text-white mb-2">{item.name}</h1>
                            <div className="flex gap-4">
                                <span className="text-gray-400 font-mono">SKU: {item.sku}</span>
                                <span className="text-primary font-bold">● {item.unit}</span>
                            </div>
                        </div>
                    </div>
                    <div className="text-left w-full md:w-auto">
                        <p className="text-sm text-gray-500 mb-1 text-right">إجمالي المخزون</p>
                        <p className="text-5xl font-black text-white text-right">
                            {stocks.reduce((acc, s) => acc + (parseFloat(s.quantity) || 0), 0)}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left: Stock per Location */}
                    <div className="lg:col-span-1 space-y-6">
                        <div className="bg-white/5 border border-white/10 p-6 rounded-2xl">
                            <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                                <Icons.MapPin className="w-5 h-5 text-primary" />
                                تواجد الصنف بالمخازن
                            </h3>
                            <div className="space-y-4">
                                {stocks.map(stock => (
                                    <div key={stock.locationId} className="flex justify-between items-center p-4 bg-black/20 rounded-xl border border-white/5">
                                        <span className="text-gray-300">{stock.locationName}</span>
                                        <span className="text-xl font-bold text-white">{stock.quantity}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Prices Side Info */}
                        <div className="bg-gradient-to-br from-primary/10 to-transparent border border-primary/20 p-6 rounded-2xl">
                            <h3 className="text-lg font-bold text-white mb-4">بيانات التسعير</h3>
                            <div className="space-y-4">
                                <div className="flex justify-between">
                                    <span className="text-gray-400">سعر التكلفة (متوسط)</span>
                                    <span className="text-white font-bold">{item.stocks?.[0]?.costPrice || 0} EGP</span>
                                </div>
                                <div className="flex justify-between border-t border-white/5 pt-4">
                                    <span className="text-gray-400">سعر البيع</span>
                                    <span className="text-white font-bold text-xl">{item.sellPrice || 0} EGP</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right: Movement Ledger */}
                    <div className="lg:col-span-2">
                        <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                            <div className="p-6 border-b border-white/10 flex justify-between items-center bg-black/40">
                                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                                    <Icons.Clock className="w-5 h-5 text-primary" />
                                    سجل حركة المخزون (Ledger)
                                </h3>
                                <span className="text-xs text-gray-500 uppercase tracking-widest font-bold">تتبع دقيق لكل حركة</span>
                            </div>
                            <div className="max-h-[600px] overflow-y-auto">
                                <table className="w-full text-right">
                                    <thead className="text-xs text-gray-400 sticky top-0 bg-gray-900 border-b border-white/5">
                                        <tr>
                                            <th className="px-6 py-4">التاريخ</th>
                                            <th className="px-6 py-4">النوع</th>
                                            <th className="px-6 py-4">المسار (من → إلى)</th>
                                            <th className="px-6 py-4 text-left">الكمية</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {movements.map(move => (
                                            <tr key={move.id} className="hover:bg-white/5 transition-colors">
                                                <td className="px-6 py-4 text-xs text-gray-400 font-mono">
                                                    {new Date(move.createdAt).toLocaleString('ar-EG')}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`px-2 py-1 rounded text-xs font-bold ${move.type === 'SALE' ? 'bg-red-500/10 text-red-400' :
                                                            move.type === 'PURCHASE' ? 'bg-green-500/10 text-green-400' :
                                                                move.type === 'TRANSFER' ? 'bg-blue-500/10 text-blue-400' :
                                                                    'bg-gray-500/10 text-gray-400'
                                                        }`}>
                                                        {move.type}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-sm text-gray-300">
                                                    <div className="flex items-center gap-2">
                                                        <span>{move.fromLocationId ? stocks.find(s => s.locationId === move.fromLocationId)?.locationName || 'مخزن' : '---'}</span>
                                                        <Icons.ArrowLeft className="w-3 h-3 text-gray-600" />
                                                        <span>{move.toLocationId ? stocks.find(s => s.locationId === move.toLocationId)?.locationName || 'مخزن' : '---'}</span>
                                                    </div>
                                                    <p className="text-[10px] text-gray-500 mt-1">{move.description}</p>
                                                </td>
                                                <td className={`px-6 py-4 font-bold text-left ${move.type === 'SALE' ? 'text-red-400' : 'text-green-400'}`}>
                                                    {move.type === 'SALE' ? '-' : '+'}{move.quantity}
                                                </td>
                                            </tr>
                                        ))}
                                        {movements.length === 0 && (
                                            <tr>
                                                <td colSpan="4" className="px-6 py-20 text-center text-gray-600 italic">لا توجد حركات مسجلة</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}
