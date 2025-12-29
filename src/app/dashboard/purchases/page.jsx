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
      <div className="max-w-6xl mx-auto" dir="rtl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">سجل المشتريات</h1>
            <p className="text-gray-400">عرض وإدارة فواتير المشتريات السابقة</p>
          </div>
          <Link
            href="/dashboard/purchases/new"
            className="flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold transition-all shadow-lg shadow-primary/25"
          >
            <Icons.Plus className="w-5 h-5" />
            فاتورة شراء جديدة
          </Link>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20">
            <Icons.RefreshCw className="w-10 h-10 animate-spin text-gray-500" />
          </div>
        ) : purchases.length === 0 ? (
          <div className="glass-panel p-20 rounded-3xl text-center border-dashed border-2 border-white/5">
            <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-6">
              <Icons.ShoppingCart className="w-10 h-10 text-gray-600" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">لا توجد فواتير مشتريات</h3>
            <p className="text-gray-400 mb-8">ابدأ بإضافة أول فاتورة شراء لتجديد مخزونك</p>
            <Link
              href="/dashboard/purchases/new"
              className="text-primary font-bold hover:underline"
            >
              إضافة فاتورة الآن
            </Link>
          </div>
        ) : (
          <div className="glass-panel rounded-3xl overflow-hidden border-white/5">
            <table className="w-full text-right">
              <thead className="bg-white/5 text-gray-400 text-xs font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-4">رقم الفاتورة</th>
                  <th className="px-6 py-4">التاريخ</th>
                  <th className="px-6 py-4">المورد</th>
                  <th className="px-6 py-4">الإجمالي</th>
                  <th className="px-6 py-4">المدفوع</th>
                  <th className="px-6 py-4">الحالة</th>
                  <th className="px-6 py-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {purchases.map((purchase) => (
                  <tr key={purchase.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-6 py-4 font-mono text-sm">
                      <Link href={`/dashboard/purchases/${purchase.id}`} className="text-white hover:text-primary transition-colors font-black">
                        {purchase.invoiceNumber}
                      </Link>
                    </td>
                    <td className="px-6 py-4 text-gray-400 text-sm">
                      {new Date(purchase.invoiceDate).toLocaleDateString('ar-EG')}
                    </td>
                    <td className="px-6 py-4 text-gray-300">
                      {purchase.supplierName || 'مورد غير معروف'}
                    </td>
                    <td className="px-6 py-4 font-mono font-bold text-white">
                      {purchase.grandTotal.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 font-mono text-gray-400">
                      {purchase.paidAmount.toLocaleString()}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${purchase.status === 'PAID' ? 'bg-green-500/20 text-green-400' :
                        purchase.status === 'PARTIAL' ? 'bg-orange-500/20 text-orange-400' : 'bg-red-500/20 text-red-400'
                        }`}>
                        {purchase.status === 'PAID' ? 'مدفوع' : purchase.status === 'PARTIAL' ? 'جزئي' : 'مفتوح'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-left">
                      <Link
                        href={`/dashboard/purchases/${purchase.id}`}
                        className="w-10 h-10 rounded-xl bg-white/5 hover:bg-primary/20 text-gray-500 hover:text-primary transition-all flex items-center justify-center inline-flex"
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
