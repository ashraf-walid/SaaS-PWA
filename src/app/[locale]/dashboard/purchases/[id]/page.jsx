'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import { getPurchaseById } from '@/app/core/services/purchase.service';
import { getLocations } from '@/app/core/services/location.service';
import { getConfig } from '@/app/utils/db';
import { getUserById } from '@/app/utils/users';
import { useTranslations, useLocale } from 'next-intl';
import { getRealIdFromUrl, ID_PATTERNS } from '@/app/utils/offlineId';

export default function PurchaseDetailsPage({ params }) {
    const t = useTranslations('PurchaseDetails');
    const ct = useTranslations('Common');
    const locale = useLocale();
    const isRTL = locale === 'ar';
    const paramsValues = use(params);
    const id = getRealIdFromUrl(paramsValues, ID_PATTERNS.purchases);
    const router = useRouter();
    const [purchase, setPurchase] = useState(null);
    const [location, setLocation] = useState(null);
    const [businessInfo, setBusinessInfo] = useState(null);
    const [creator, setCreator] = useState(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const loadData = async () => {
            if (!id || id === 'OFFLINE_CACHE') {
                return;
            }
            try {
                const purchaseData = await getPurchaseById(id);
                if (purchaseData) {
                    setPurchase(purchaseData);
                    const [locs, config, creatorData] = await Promise.all([
                        getLocations(),
                        getConfig(),
                        purchaseData.userId ? getUserById(purchaseData.userId) : null
                    ]);
                    const activeLoc = locs.find(l => l.id === (purchaseData.locationId || 'default'));
                    setLocation(activeLoc);
                    setBusinessInfo(config?.businessData);
                    setCreator(creatorData);
                }
            } catch (error) {
                console.error("Load Purchase Details Error:", error);
            } finally {
                setIsLoading(false);
            }
        };
        loadData();
    }, [id]);

    if (isLoading || id === 'OFFLINE_CACHE') {
        return (
            <div className="flex items-center justify-center min-h-[400px] flex-col gap-4">
                <Icons.RefreshCw className="w-10 h-10 animate-spin text-primary/50" />
                <p className="text-muted-foreground font-medium italic">System is resolving offline data...</p>
            </div>
        );
    }

    if (!purchase) {
        return (
            <div className="text-center py-20 bg-secondary/10 rounded-[2.5rem] border border-dashed border-border/50">
                <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Icons.AlertCircle className="w-10 h-10 text-red-500" />
                </div>
                <h2 className="text-2xl font-bold text-foreground mb-4">{t('not_found.title')}</h2>
                <p className="text-muted-foreground mb-8 max-w-sm mx-auto">Reference ID: <code className="bg-background px-2 py-1 rounded">{id}</code></p>
                <button onClick={() => router.back()} className="px-8 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20">{t('not_found.back_button')}</button>
            </div>
        );
    }

    return (
        <>
            <div className="max-w-4xl mx-auto space-y-8 animate-fade-in" dir={isRTL ? 'rtl' : 'ltr'}>
                {/* Header Actions */}
                <div className="flex items-center justify-between no-print">
                    <button onClick={() => router.back()} className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors">
                        {isRTL ? <Icons.ArrowRight className="w-5 h-5" /> : <Icons.ArrowLeft className="w-5 h-5" />}
                        {t('actions.back')}
                    </button>
                    <div className="flex gap-4">
                        <button
                            onClick={() => window.print()}
                            className="px-6 py-2.5 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold border border-white/10 flex items-center gap-2 transition-all"
                        >
                            <Icons.Printer className="w-5 h-5" />
                            {t('actions.print')}
                        </button>
                        <button className="px-6 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold shadow-lg shadow-primary/20 flex items-center gap-2 transition-all">
                            <Icons.Share className="w-5 h-5" />
                            {t('actions.share')}
                        </button>
                    </div>
                </div>

                {/* The Invoice Card */}
                <div className="bg-white p-10 md:p-16 rounded-[2.5rem] shadow-2xl text-black relative overflow-hidden flex flex-col min-h-[1000px]">
                    {/* Decorative Elements */}
                    <div className={`absolute top-0 ${isRTL ? 'right-0 translate-x-1/2' : 'left-0 -translate-x-1/2'} w-64 h-64 bg-primary/5 rounded-full -translate-y-1/2 blur-3xl`}></div>

                    {/* Invoice Top Section */}
                    <div className="flex flex-col md:flex-row justify-between items-start mb-16 gap-10 relative z-10">
                        <div className="space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-600/30">
                                    <Icons.ShoppingCart className="w-7 h-7" />
                                </div>
                                <h1 className="text-3xl font-black tracking-tight">{t('invoice.title')}</h1>
                            </div>
                            <div className="space-y-1">
                                <p className="text-gray-500 font-bold uppercase tracking-widest text-xs">{t('invoice.number_label')}</p>
                                <p className="text-2xl font-black mono tracking-tighter">#{purchase.invoiceNumber}</p>
                            </div>
                        </div>

                        <div className={`${isRTL ? 'text-right' : 'text-left'} space-y-2`}>
                            <h2 className="text-2xl font-black text-primary">{businessInfo?.businessName || t('invoice.company_name')}</h2>
                            <p className="text-gray-500 text-sm font-medium">{location?.name || t('invoice.default_location')}</p>
                            <p className="text-gray-400 text-xs font-mono">{new Date(purchase.createdAt).toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-US')}</p>
                        </div>
                    </div>

                    {/* Supplier & Details Section */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-10 mb-16 border-y border-gray-100 py-10 relative z-10">
                        <div>
                            <p className="text-gray-400 font-bold uppercase text-[10px] mb-2 tracking-widest">{t('details.supplier_label')}</p>
                            <p className="text-lg font-black text-gray-900">{purchase.supplierName}</p>
                            <p className="text-sm text-gray-500 mt-1">{t('details.supplier_id_label')}: {purchase.supplierId.slice(0, 8)}</p>
                        </div>
                        <div>
                            <p className="text-gray-400 font-bold uppercase text-[10px] mb-2 tracking-widest">{t('details.invoice_date_label')}</p>
                            <p className="text-lg font-black text-gray-900">{new Date(purchase.invoiceDate).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US')}</p>
                            <p className="text-sm text-gray-500 mt-1">{t('details.receipt_date_label')}</p>
                        </div>
                        <div>
                            <p className="text-gray-400 font-bold uppercase text-[10px] mb-2 tracking-widest">{t('details.creator_label')}</p>
                            <p className="text-lg font-black text-gray-900">{creator?.name || ct?.('unknown') || '---'}</p>
                            <p className="text-sm text-gray-500 mt-1">{creator?.role ? (isRTL ? `(${creator.role})` : `(${creator.role})`) : ''}</p>
                        </div>
                        <div className="col-span-2 md:col-span-1">
                            <p className="text-gray-400 font-bold uppercase text-[10px] mb-2 tracking-widest">{t('details.status_label')}</p>
                            <span className={`inline-flex px-4 py-1.5 rounded-full text-[10px] font-black tracking-widest uppercase ${purchase.status === 'PAID' ? 'bg-green-100 text-green-700' :
                                purchase.status === 'PARTIAL' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                                }`}>
                                {purchase.status === 'PAID' ? t('status.paid') : purchase.status === 'PARTIAL' ? t('status.partial') : t('status.unpaid')}
                            </span>
                        </div>
                    </div>

                    {/* Items Table */}
                    <div className="flex-1 mb-16 relative z-10">
                        <table className={`w-full ${isRTL ? 'text-right' : 'text-left'} border-collapse`}>
                            <thead>
                                <tr className="text-gray-400 font-bold text-[10px] uppercase tracking-widest border-b border-gray-100">
                                    <th className={`py-4 ${isRTL ? 'text-right' : 'text-left'}`}>{t('table.item')}</th>
                                    <th className="py-4 text-center">{t('table.quantity')}</th>
                                    <th className="py-4 text-center">{t('table.purchase_price')}</th>
                                    <th className={`py-4 ${isRTL ? 'text-left' : 'text-right'}`}>{t('table.total')}</th>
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
                                        <td className={`py-6 ${isRTL ? 'text-left' : 'text-right'} font-black text-gray-900`}>{(item.total || ((item.quantity || 0) * (item.purchasePrice || 0))).toLocaleString()}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Summary Section */}
                    <div className="border-t border-gray-100 pt-10 flex flex-col md:flex-row justify-between items-end gap-10 relative z-10 mt-auto">
                        <div className="max-w-xs text-gray-400 text-sm leading-relaxed italic">
                            {t('summary.note')}
                        </div>

                        <div className="w-full md:w-64 space-y-4">
                            <div className="flex justify-between items-center text-sm font-bold text-gray-500">
                                <span>{t('summary.subtotal')}</span>
                                <span>{(purchase.subTotal || purchase.grandTotal || 0).toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between items-center text-sm font-bold text-gray-500">
                                <span>{t('summary.discount')}</span>
                                <span className="text-red-500">-{purchase.discount?.toLocaleString() || '0'}</span>
                            </div>
                            <div className="flex justify-between items-center border-t border-gray-100 pt-4">
                                <span className="text-lg font-black text-gray-900">{t('summary.grand_total')}</span>
                                <span className="text-3xl font-black text-primary tracking-tighter">{purchase.grandTotal.toLocaleString()} <span className="text-xs">EGP</span></span>
                            </div>

                            {/* Payments Detail */}
                            <div className="bg-gray-50 rounded-2xl p-4 space-y-2 mt-4">
                                <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-gray-400">
                                    <span>{t('summary.paid_amount')}</span>
                                    <span className="text-green-600">{(purchase.paidAmount || 0).toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-gray-400">
                                    <span>{t('summary.remaining_amount')}</span>
                                    <span className="text-red-600">{(purchase.remainingAmount || 0).toLocaleString()}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Footer Logo Background */}
                    <div className={`absolute bottom-0 ${isRTL ? 'right-0' : 'left-0'} p-16 opacity-[0.03] grayscale pointer-events-none`}>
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
        </>
    );
}

