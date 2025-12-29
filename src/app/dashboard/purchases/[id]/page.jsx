'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import Icons from '@/components/Icons';
import DashboardLayout from '@/app/components/DashboardLayout';
import { getPurchaseById } from '@/app/core/services/purchase.service';
import { getLocations } from '@/app/core/services/location.service';

export default function PurchaseDetailsPage({ params }) {
    const { id } = use(params);
    const router = useRouter();
    const [purchase, setPurchase] = useState(null);
    const [location, setLocation] = useState(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const loadData = async () => {
            try {
                const purchaseData = await getPurchaseById(id);
                if (purchaseData) {
                    setPurchase(purchaseData);
                    const locs = await getLocations();
                    const activeLoc = locs.find(l => l.id === (purchaseData.locationId || 'default'));
                    setLocation(activeLoc);
                }
            } catch (error) {
                console.error("Load Purchase Details Error:", error);
            } finally {
                setIsLoading(false);
            }
        };
        loadData();
    }, [id]);

    if (isLoading) {
        return (
            <DashboardLayout>
                <div className="flex items-center justify-center min-h-[400px]">
                    <Icons.RefreshCw className="w-10 h-10 animate-spin text-primary/50" />
                </div>
            </DashboardLayout>
        );
    }

    if (!purchase) {
        return (
            <DashboardLayout>
                <div className="text-center py-20">
                    <h2 className="text-2xl font-bold text-white mb-4">الفاتورة غير موجودة</h2>
                    <button onClick={() => router.back()} className="text-primary hover:underline">العودة للخلف</button>
                </div>
            </DashboardLayout>
        );
    }

    return (
        <DashboardLayout>
            <div className="max-w-4xl mx-auto space-y-8 animate-fade-in" dir="rtl">
                {/* Header Actions */}
                <div className="flex items-center justify-between no-print">
                    <button onClick={() => router.back()} className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors">
                        <Icons.ArrowRight className="w-5 h-5" />
                        العودة للسجلات
                    </button>
                    <div className="flex gap-4">
                        <button
                            onClick={() => window.print()}
                            className="px-6 py-2.5 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold border border-white/10 flex items-center gap-2 transition-all"
                        >
                            <Icons.Printer className="w-5 h-5" />
                            طباعة الفاتورة
                        </button>
                        <button className="px-6 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold shadow-lg shadow-primary/20 flex items-center gap-2 transition-all">
                            <Icons.Share className="w-5 h-5" />
                            مشاركة
                        </button>
                    </div>
                </div>

                {/* The Invoice Card */}
                <div className="bg-white p-10 md:p-16 rounded-[2.5rem] shadow-2xl text-black relative overflow-hidden flex flex-col min-h-[1000px]">
                    {/* Decorative Elements */}
                    <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl"></div>

                    {/* Invoice Top Section */}
                    <div className="flex flex-col md:flex-row justify-between items-start mb-16 gap-10 relative z-10">
                        <div className="space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-600/30">
                                    <Icons.ShoppingCart className="w-7 h-7" />
                                </div>
                                <h1 className="text-3xl font-black tracking-tight">فاتورة مشتريات</h1>
                            </div>
                            <div className="space-y-1">
                                <p className="text-gray-500 font-bold uppercase tracking-widest text-xs">رقم الفاتورة</p>
                                <p className="text-2xl font-black mono tracking-tighter">#{purchase.invoiceNumber}</p>
                            </div>
                        </div>

                        <div className="text-right space-y-2">
                            <h2 className="text-2xl font-black text-primary">المتجر الذكي</h2>
                            <p className="text-gray-500 text-sm font-medium">{location?.name || 'المخزن الرئيسي'}</p>
                            <p className="text-gray-400 text-xs font-mono">{new Date(purchase.createdAt).toLocaleString('ar-EG')}</p>
                        </div>
                    </div>

                    {/* Supplier & Details Section */}
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-10 mb-16 border-y border-gray-100 py-10 relative z-10">
                        <div>
                            <p className="text-gray-400 font-bold uppercase text-[10px] mb-2 tracking-widest">المورد</p>
                            <p className="text-lg font-black text-gray-900">{purchase.supplierName}</p>
                            <p className="text-sm text-gray-500 mt-1">رقم المورد: {purchase.supplierId.slice(0, 8)}</p>
                        </div>
                        <div>
                            <p className="text-gray-400 font-bold uppercase text-[10px] mb-2 tracking-widest">تاريخ الفاتورة</p>
                            <p className="text-lg font-black text-gray-900">{new Date(purchase.invoiceDate).toLocaleDateString('ar-EG')}</p>
                            <p className="text-sm text-gray-500 mt-1">تاريخ الاستلام</p>
                        </div>
                        <div className="col-span-2 md:col-span-1">
                            <p className="text-gray-400 font-bold uppercase text-[10px] mb-2 tracking-widest">الحالة</p>
                            <span className={`inline-flex px-4 py-1.5 rounded-full text-[10px] font-black tracking-widest uppercase ${purchase.status === 'PAID' ? 'bg-green-100 text-green-700' :
                                purchase.status === 'PARTIAL' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                                }`}>
                                {purchase.status === 'PAID' ? 'مدفوعة بالكامل' : purchase.status === 'PARTIAL' ? 'مدفوعة جزئياً' : 'غير مدفوعة'}
                            </span>
                        </div>
                    </div>

                    {/* Items Table */}
                    <div className="flex-1 mb-16 relative z-10">
                        <table className="w-full text-right border-collapse">
                            <thead>
                                <tr className="text-gray-400 font-bold text-[10px] uppercase tracking-widest border-b border-gray-100">
                                    <th className="py-4 text-right">الصنف</th>
                                    <th className="py-4 text-center">الكمية</th>
                                    <th className="py-4 text-center">سعر الشراء</th>
                                    <th className="py-4 text-left">المجموع</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {purchase.items.map((item, idx) => (
                                    <tr key={idx} className="group">
                                        <td className="py-6">
                                            <p className="font-black text-gray-900 group-hover:text-primary transition-colors">{item.name}</p>
                                            <p className="text-xs text-gray-400 mt-0.5 font-mono">{item.sku}</p>
                                        </td>
                                        <td className="py-6 text-center font-black text-gray-900">{item.quantity}</td>
                                        <td className="py-6 text-center font-bold text-gray-500">{(item.purchasePrice || 0).toLocaleString()}</td>
                                        <td className="py-6 text-left font-black text-gray-900">{(item.total || ((item.quantity || 0) * (item.purchasePrice || 0))).toLocaleString()}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Summary Section */}
                    <div className="border-t border-gray-100 pt-10 flex flex-col md:flex-row justify-between items-end gap-10 relative z-10 mt-auto">
                        <div className="max-w-xs text-gray-400 text-sm leading-relaxed italic">
                            هذه وثيقة شراء داخلية مسجلة في النظام. يرجى مراجعة الأصناف المصروفة للمخزن.
                        </div>

                        <div className="w-full md:w-64 space-y-4">
                            <div className="flex justify-between items-center text-sm font-bold text-gray-500">
                                <span>الإجمالي الفرعي</span>
                                <span>{(purchase.subTotal || purchase.grandTotal || 0).toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between items-center text-sm font-bold text-gray-500">
                                <span>الخصم</span>
                                <span className="text-red-500">-{purchase.discount?.toLocaleString() || '0'}</span>
                            </div>
                            <div className="flex justify-between items-center border-t border-gray-100 pt-4">
                                <span className="text-lg font-black text-gray-900">إجمالي الفاتورة</span>
                                <span className="text-3xl font-black text-primary tracking-tighter">{purchase.grandTotal.toLocaleString()} <span className="text-xs">EGP</span></span>
                            </div>

                            {/* Payments Detail */}
                            <div className="bg-gray-50 rounded-2xl p-4 space-y-2 mt-4">
                                <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-gray-400">
                                    <span>المبالغ المدفوعة</span>
                                    <span className="text-green-600">{(purchase.paidAmount || 0).toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-gray-400">
                                    <span>المتبقي للمورد</span>
                                    <span className="text-red-600">{(purchase.remainingAmount || 0).toLocaleString()}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Footer Logo Background */}
                    <div className="absolute bottom-0 left-0 p-16 opacity-[0.03] grayscale pointer-events-none">
                        <Icons.ShoppingCart className="w-96 h-96" />
                    </div>
                </div>
            </div>

            <style jsx global>{`
                @media print {
                    .no-print { display: none !important; }
                    body { background: white !important; padding: 0 !important; }
                    .glass-panel { border: none !important; box-shadow: none !important; }
                    .dashboard-layout-main { padding: 0 !important; margin: 0 !important; }
                    aside { display: none !important; }
                    nav { display: none !important; }
                }
            `}</style>
        </DashboardLayout>
    );
}
