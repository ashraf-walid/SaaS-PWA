// src/app/dashboard/sales/page.jsx

'use client';

import { useState, useEffect } from 'react';
import { Link } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import { getSales } from '@/app/core/services/sale.service';
import { useTranslations, useLocale } from 'next-intl';

export default function SalesPage() {
  const t = useTranslations('Sales');
  const ct = useTranslations('Common');
  const locale = useLocale();
  const [sales, setSales] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchSales = async () => {
      try {
        const data = await getSales();
        setSales([...data].sort((a, b) => b.createdAt - a.createdAt));
      } catch (error) {
        console.error("Fetch Sales Error:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchSales();
  }, []);

  const filteredSales = sales.filter(sale =>
    sale.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    sale.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (sale.notes && sale.notes.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row items-center justify-between mb-10 gap-6">
        <div className="animate-fade-in w-full md:w-auto">
          <h1 className="text-4xl font-black text-foreground mb-2">{t('title')}</h1>
          <p className="text-muted-foreground">{t('description')}</p>
        </div>
        <div className="flex gap-4 w-full md:w-auto">
          <Link
            href="/dashboard/sales/return"
            className="flex-1 md:flex-none flex items-center justify-center gap-3 px-8 py-4 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white rounded-2xl font-black transition-all border border-red-500/20 active:scale-95 text-center"
          >
            <Icons.CornerUpLeft className="w-6 h-6" />
            {t('create_return')}
          </Link>
          <Link
            href="/dashboard/sales/new"
            className="flex-1 md:flex-none flex items-center justify-center gap-3 px-8 py-4 bg-primary hover:bg-primary/90 text-white rounded-2xl font-black transition-all shadow-xl shadow-primary/20 scale-100 active:scale-95 text-center"
          >
            <Icons.Plus className="w-6 h-6" />
            {t('new_invoice')}
          </Link>
        </div>
      </div>

      <div className="mb-8 relative group max-w-md">
        <Icons.Search className="absolute start-4 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors w-5 h-5" />
        <input
          type="text"
          placeholder={t('search_placeholder')}
          className="w-full bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl py-4 ps-12 pe-4 text-foreground outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center py-24 gap-4">
          <Icons.RefreshCw className="w-12 h-12 animate-spin text-primary/50" />
          <span className="text-muted-foreground font-bold">{t('loading_records')}</span>
        </div>
      ) : filteredSales.length === 0 ? (
        <div className="content-card p-20 rounded-4xl text-center border-dashed border-2 animate-fade-in">
          <div className="w-24 h-24 bg-secondary/60 dark:bg-white/5 rounded-full flex items-center justify-center mx-auto mb-8 shadow-inner">
            <Icons.Receipt className="w-10 h-10 text-muted-foreground" />
          </div>
          <h3 className="text-2xl font-black text-foreground mb-3">
            {searchQuery ? ct('no_results') : t('no_sales')}
          </h3>
          <p className="text-muted-foreground mb-10 max-w-sm mx-auto font-medium leading-relaxed">
            {searchQuery ? ct('no_results') : t('start_selling_desc')}
          </p>
          {!searchQuery && (
            <Link
              href="/dashboard/sales/new"
              className="bg-primary/10 hover:bg-primary text-primary hover:text-white px-10 py-4 rounded-2xl font-black transition-all border border-primary/20 inline-block"
            >
              {t('record_first_invoice')}
            </Link>
          )}
        </div>
      ) : (
        <div className="content-card rounded-4xl overflow-hidden shadow-2xl animate-fade-in overflow-x-auto">
          <table className="w-full text-start border-collapse min-w-200">
            <thead className="bg-background dark:bg-white/5 text-[10px] font-black uppercase text-muted-foreground tracking-[0.2em]">
              <tr>
                <th className="px-8 py-6 text-start">{t('invoice_number')}</th>
                <th className="px-8 py-6 text-start">{t('date')}</th>
                <th className="px-8 py-6 text-start">{t('customer')}</th>
                <th className="px-8 py-6 text-start">{t('notes')}</th>
                <th className="px-8 py-6 text-center">{t('total')}</th>
                <th className="px-8 py-6 text-center">{t('collection')}</th>
                <th className="px-8 py-6 text-center">{t('status')}</th>
                <th className="px-8 py-6"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30 dark:divide-white/5">
              {filteredSales.map((sale) => (
                <tr key={sale.id} className="group hover:bg-white/1 transition-colors">
                  <td className="px-8 py-6">
                    <Link href={`/dashboard/sales/${sale.id}`}>
                      <span className="font-mono text-sm font-black text-foreground group-hover:text-primary transition-colors">{sale.invoiceNumber}</span>
                    </Link>
                  </td>
                  <td className="px-8 py-6 text-muted-foreground font-medium text-sm">
                    {new Date(sale.createdAt).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${sale.customerId === 'CASH' ? 'bg-green-500/10 text-green-500' : 'bg-blue-500/10 text-blue-500'}`}>
                        {sale.customerId === 'CASH' ? 'C' : 'R'}
                      </div>
                      {sale.customerId !== 'CASH' ? (
                        <Link href={`/customers/${sale.customerId}`} className="text-foreground/90 font-bold whitespace-nowrap hover:text-primary transition-colors">
                          {sale.customerName}
                        </Link>
                      ) : (
                        <span className="text-foreground/90 font-bold whitespace-nowrap">{sale.customerName}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    {sale.notes ? (
                      <div className="flex items-center gap-2 group/note relative">
                        <Icons.MessageSquare className="w-4 h-4 text-muted-foreground/50 shrink-0" />
                        <span className="text-muted-foreground text-xs line-clamp-1 max-w-[150px] font-medium italic" title={sale.notes}>
                          {sale.notes}
                        </span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground/30 text-[10px]">—</span>
                    )}
                  </td>
                  <td className="px-8 py-6 text-center font-mono font-black text-foreground">
                    {sale.grandTotal.toLocaleString()}
                  </td>
                  <td className="px-8 py-6 text-center font-mono text-muted-foreground text-sm">
                    {sale.paidAmount.toLocaleString()}
                  </td>
                  <td className="px-8 py-6 text-center">
                    <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${sale.status === 'PAID' ? 'bg-green-500/10 text-green-400' :
                      sale.status === 'PARTIAL' ? 'bg-amber-500/10 text-amber-400' : 'bg-red-500/10 text-red-400'
                      }`}>
                      {sale.status === 'PAID' ? t('status_paid') : sale.status === 'PARTIAL' ? t('status_partial') : t('status_open')}
                    </span>
                  </td>
                  <td className="px-8 py-6 text-end">
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`/dashboard/sales/return?saleId=${sale.id}`}
                        className="w-10 h-10 rounded-xl bg-background dark:bg-white/5 hover:bg-red-500/20 text-muted-foreground hover:text-red-500 border border-border/50 dark:border-white/5 transition-all flex items-center justify-center"
                        title={t('create_return')}
                      >
                        <Icons.CornerUpLeft className="w-5 h-5" />
                      </Link>
                      <Link
                        href={`/dashboard/sales/${sale.id}`}
                        className="w-10 h-10 rounded-xl bg-background dark:bg-white/5 hover:bg-primary/20 text-muted-foreground hover:text-primary border border-border/50 dark:border-white/5 transition-all flex items-center justify-center"
                        title={t('view_invoice')}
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
