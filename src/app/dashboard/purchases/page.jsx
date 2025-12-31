// src/app/dashboard/purchases/page.jsx

'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Icons from '@/components/Icons';
import DashboardLayout from '@/app/components/DashboardLayout';
import { getPurchases } from '@/app/core/services/purchase.service';

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchPurchases = async () => {
      try {
        const data = await getPurchases();
        setPurchases(data.sort((a, b) => b.createdAt - a.createdAt));
      } catch (error) {
        console.error("Fetch Purchases Error:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchPurchases();
  }, []);

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto" dir="rtl">
        <div className="flex items-center justify-between mb-10">
          <div className="animate-fade-in">
            <h1 className="text-4xl font-black text-white mb-2">سجل المشتريات</h1>
            <p className="text-gray-400">عرض وإدارة فواتير المشتريات والتعامل مع الموردين</p>
          </div>
          <div className="flex gap-4">
            <Link
              href="/dashboard/purchases/return"
              className="flex items-center gap-3 px-8 py-4 bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-white rounded-2xl font-black transition-all border border-amber-500/20 active:scale-95"
            >
              <Icons.CornerUpRight className="w-6 h-6" />
              مرتجع مشتريات
            </Link>
            <Link
              href="/dashboard/purchases/new"
              className="flex items-center gap-3 px-8 py-4 bg-primary hover:bg-primary/90 text-white rounded-2xl font-black transition-all shadow-xl shadow-primary/20 scale-100 active:scale-95"
            >
              <Icons.Plus className="w-6 h-6" />
              فاتورة شراء جديدة
            </Link>
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center py-24 gap-4">
            <Icons.RefreshCw className="w-12 h-12 animate-spin text-primary/50" />
            <span className="text-gray-500 font-bold">جاري تحميل السجلات...</span>
          </div>
        ) : purchases.length === 0 ? (
          <div className="glass-panel p-20 rounded-[3rem] text-center border-dashed border-2 border-white/5 animate-fade-in">
            <div className="w-24 h-24 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-8 shadow-inner">
              <Icons.ShoppingCart className="w-10 h-10 text-gray-700" />
            </div>
            <h3 className="text-2xl font-black text-white mb-3">لا توجد فواتير مشتريات</h3>
            <p className="text-gray-500 mb-10 max-w-sm mx-auto font-medium leading-relaxed">ابدأ بإضافة أول فاتورة شراء لتجديد مخزونك ومتابعة موردينك</p>
            <Link
              href="/dashboard/purchases/new"
              className="bg-primary/10 hover:bg-primary text-primary hover:text-white px-10 py-4 rounded-2xl font-black transition-all border border-primary/20 inline-block"
            >
              إضافة فاتورة الآن
            </Link>
          </div>
        ) : (
          <div className="glass-panel rounded-[2.5rem] overflow-hidden border-white/5 shadow-2xl animate-fade-in">
            <table className="w-full text-right border-collapse">
              <thead className="bg-white/5 text-[10px] font-black uppercase text-gray-500 tracking-[0.2em]">
                <tr>
                  <th className="px-8 py-6">رقم الفاتورة</th>
                  <th className="px-8 py-6">التاريخ</th>
                  <th className="px-8 py-6">المورد</th>
                  <th className="px-8 py-6 text-center">الإجمالي</th>
                  <th className="px-8 py-6 text-center">المدفوع</th>
                  <th className="px-8 py-6 text-center">الحالة</th>
                  <th className="px-8 py-6"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {purchases.map((purchase) => (
                  <tr key={purchase.id} className="group hover:bg-white/[0.02] transition-colors">
                    <td className="px-8 py-6">
                      <Link href={`/dashboard/purchases/${purchase.id}`}>
                        <span className="font-mono text-sm font-black text-white group-hover:text-amber-500 transition-colors">{purchase.invoiceNumber}</span>
                      </Link>
                    </td>
                    <td className="px-8 py-6 text-gray-500 font-medium text-sm">
                      {new Date(purchase.invoiceDate).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-8 py-6">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black bg-white/5 text-gray-400">
                          {purchase.supplierName ? purchase.supplierName.charAt(0) : '?'}
                        </div>
                        <span className="text-gray-300 font-bold">{purchase.supplierName || 'مورد غير معروف'}</span>
                      </div>
                    </td>
                    <td className="px-8 py-6 text-center font-mono font-black text-white">
                      {purchase.grandTotal.toLocaleString()}
                    </td>
                    <td className="px-8 py-6 text-center font-mono text-gray-400 text-sm">
                      {purchase.paidAmount.toLocaleString()}
                    </td>
                    <td className="px-8 py-6 text-center">
                      <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${purchase.status === 'PAID' ? 'bg-green-500/10 text-green-400' :
                        purchase.status === 'PARTIAL' ? 'bg-orange-500/10 text-orange-400' : 'bg-red-500/10 text-red-400'
                        }`}>
                        {purchase.status === 'PAID' ? 'مدفوع' : purchase.status === 'PARTIAL' ? 'جزئي' : 'مفتوح'}
                      </span>
                    </td>
                    <td className="px-8 py-6 text-left">
                      <Link
                        href={`/dashboard/purchases/return?purchaseId=${purchase.id}`}
                        className="w-10 h-10 rounded-xl bg-white/5 hover:bg-amber-500/20 text-gray-500 hover:text-amber-500 transition-all flex items-center justify-center inline-flex ml-2"
                        title="إنشاء مرتجع"
                      >
                        <Icons.CornerUpRight className="w-5 h-5" />
                      </Link>
                      <Link
                        href={`/dashboard/purchases/${purchase.id}`}
                        className="w-10 h-10 rounded-xl bg-white/5 hover:bg-primary/20 text-gray-500 hover:text-primary transition-all flex items-center justify-center inline-flex"
                        title="تفاصيل الفاتورة"
                      >
                        <Icons.Eye className="w-5 h-5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
