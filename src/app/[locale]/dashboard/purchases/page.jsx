// src/app/[locale]/dashboard/purchases/page.jsx

'use client';

import { useState, useEffect } from 'react';
import { getPurchases } from '@/app/core/services/purchase.service';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import Icons from '@/components/Icons';

export default function PurchasesPage() {
  const t = useTranslations('Purchases');
  const tr = useTranslations('Returns');
  const ttr = useTranslations('Transactions');
  const ct = useTranslations('Common');
  const locale = useLocale();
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
    <div className="max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row items-center justify-between mb-10 gap-4">
        <div className="animate-fade-in text-center md:text-start">
          <h1 className="text-4xl font-black text-foreground mb-2">{t('title')}</h1>
          <p className="text-muted-foreground">{t('desc')}</p>
        </div>
        <div className="flex flex-wrap gap-4">
          <Link
            href="/dashboard/purchases/return"
            className="flex items-center gap-3 px-8 py-4 bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-white rounded-2xl font-black transition-all border border-amber-500/20 active:scale-95"
          >
            <Icons.CornerUpRight className="w-6 h-6" />
            {ttr('submit_return')}
          </Link>
          <Link
            href="/dashboard/purchases/new"
            className="flex items-center gap-3 px-8 py-4 bg-primary hover:bg-primary/90 text-white rounded-2xl font-black transition-all shadow-xl shadow-primary/20 scale-100 active:scale-95"
          >
            <Icons.Plus className="w-6 h-6" />
            {t('new_invoice')}
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center py-24 gap-4">
          <Icons.RefreshCw className="w-12 h-12 animate-spin text-primary/50" />
          <span className="text-muted-foreground font-bold">{ct('loading')}</span>
        </div>
      ) : purchases.length === 0 ? (
        <div className="bg-secondary/20 dark:bg-white/5 p-20 rounded-4xl text-center border-dashed border-2 border-border/50 dark:border-white/5 animate-fade-in">
          <div className="w-24 h-24 bg-secondary/30 dark:bg-white/5 rounded-full flex items-center justify-center mx-auto mb-8 shadow-inner">
            <Icons.ShoppingCart className="w-10 h-10 text-muted-foreground" />
          </div>
          <h3 className="text-2xl font-black text-foreground mb-3">{t('no_purchases')}</h3>
          <p className="text-muted-foreground mb-10 max-w-sm mx-auto font-medium leading-relaxed">{t('no_purchases_desc')}</p>
          <Link
            href="/dashboard/purchases/new"
            className="bg-primary/10 hover:bg-primary text-primary hover:text-white px-10 py-4 rounded-2xl font-black transition-all border border-primary/20 inline-block"
          >
            {t('first_invoice')}
          </Link>
        </div>
      ) : (
        <div className="bg-secondary/20 dark:bg-white/5 rounded-4xl overflow-hidden border border-border/50 dark:border-white/5 shadow-2xl animate-fade-in">
          <table className={`w-full ${locale === 'ar' ? 'text-right' : 'text-left'} border-collapse`}>
            <thead className="bg-background dark:bg-white/5 text-[10px] font-black uppercase text-muted-foreground tracking-[0.2em]">
              <tr>
                <th className="px-8 py-6">{ttr('invoice_no')}</th>
                <th className="px-8 py-6">{ct('date')}</th>
                <th className="px-8 py-6">{t('supplier')}</th>
                <th className="px-8 py-6 text-center">{ttr('total')}</th>
                <th className="px-8 py-6 text-center">{ttr('paid')}</th>
                <th className="px-8 py-6 text-center">{ct('status')}</th>
                <th className="px-8 py-6"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30 dark:divide-white/5">
              {purchases.map((purchase) => (
                <tr key={purchase.id} className="group hover:bg-white/1 transition-colors">
                  <td className="px-8 py-6">
                    <Link href={`/dashboard/purchases/${purchase.id}`}>
                      <span className="font-mono text-sm font-black text-foreground group-hover:text-primary transition-colors">{purchase.invoiceNumber}</span>
                    </Link>
                  </td>
                  <td className="px-8 py-6 text-muted-foreground font-medium text-sm">
                    {new Date(purchase.invoiceDate).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black bg-secondary/50 dark:bg-white/5 text-muted-foreground">
                        {purchase.supplierName ? purchase.supplierName.charAt(0) : '?'}
                      </div>
                      <span className="text-foreground/90 font-bold">{purchase.supplierName || (locale === 'ar' ? 'مورد غير معروف' : 'Unknown Supplier')}</span>
                    </div>
                  </td>
                  <td className="px-8 py-6 text-center font-mono font-black text-foreground">
                    {purchase.grandTotal.toLocaleString()}
                  </td>
                  <td className="px-8 py-6 text-center font-mono text-muted-foreground text-sm">
                    {purchase.paidAmount.toLocaleString()}
                  </td>
                  <td className="px-8 py-6 text-center">
                    <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${purchase.status === 'PAID' ? 'bg-green-500/10 text-green-600 dark:text-green-400' :
                      purchase.status === 'PARTIAL' ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400' : 'bg-red-500/10 text-red-600 dark:text-red-400'
                      }`}>
                      {purchase.status === 'PAID' ? (locale === 'ar' ? 'مدفوع' : 'Paid') : purchase.status === 'PARTIAL' ? (locale === 'ar' ? 'جزئي' : 'Partial') : (locale === 'ar' ? 'مفتوح' : 'Open')}
                    </span>
                  </td>
                  <td className={`px-8 py-6 ${locale === 'ar' ? 'text-left' : 'text-right'} whitespace-nowrap`}>
                    <div className="flex items-center gap-2 justify-end">
                      <Link
                        href={`/dashboard/purchases/return?purchaseId=${purchase.id}`}
                        className="w-10 h-10 rounded-xl bg-background dark:bg-white/5 hover:bg-amber-500/20 text-muted-foreground hover:text-amber-500 border border-border/50 dark:border-white/5 transition-all flex items-center justify-center"
                        title={tr('title_purchases')}
                      >
                        <Icons.CornerUpRight className="w-5 h-5" />
                      </Link>
                      <Link
                        href={`/dashboard/purchases/${purchase.id}`}
                        className="w-10 h-10 rounded-xl bg-background dark:bg-white/5 hover:bg-primary/20 text-muted-foreground hover:text-primary border border-border/50 dark:border-white/5 transition-all flex items-center justify-center"
                        title={ct('details')}
                      >
                        <Icons.Eye className="w-5 h-5" />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
