// src/app/features/purchases/AddPurchase.jsx

'use client';

import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { useRouter } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import { addPurchase } from "@/app/core/services/purchase.service";
import { getSuppliers } from "@/app/core/services/supplier.service";
import { getItems } from "@/app/core/services/item.service";
import { getLocations, getDefaultLocationId } from "@/app/core/services/location.service";
import ItemSearchSelect from '@/app/components/ItemSearchSelect';
import QuickAddItemModal from '@/app/components/QuickAddItemModal';
import { useTranslations, useLocale } from 'next-intl';

export default function AddPurchase() {
  const t = useTranslations('AddPurchase');
  const locale = useLocale();
  const isRTL = locale === 'ar';

  const router = useRouter();
  const searchParams = useSearchParams();
  const preSelectedSupplierId = searchParams.get('supplierId');
  const [suppliers, setSuppliers] = useState([]);
  const [availableItems, setAvailableItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState([]);
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [activeRowIndex, setActiveRowIndex] = useState(null);

  const [formData, setFormData] = useState({
    supplierId: 'CASH',
    supplierName: t('supplier.cash'),
    locationId: 'default',
    invoiceNumber: `PUR-${Math.floor(1000 + Math.random() * 9000)}`,
    invoiceDate: new Date().toISOString().split('T')[0],
    items: [{ itemId: '', name: '', quantity: 1, purchasePrice: 0, total: 0 }],
    discount: 0,
    tax: 0,
    paidAmount: 0,
    notes: ''
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [suppliersData, itemsData, locationsData, defaultLocId] = await Promise.all([
          getSuppliers(),
          getItems(false), // Get descriptive items
          getLocations(),
          getDefaultLocationId()
        ]);

        const activeSuppliers = suppliersData.filter(s => s.isActive);
        setSuppliers(activeSuppliers);
        setAvailableItems(itemsData.filter(i => i.isActive));
        setLocations(locationsData);

        let initialLocId = 'default';
        if (defaultLocId && locationsData.find(l => l.id === defaultLocId)) {
          initialLocId = defaultLocId;
        } else if (locationsData.length > 0) {
          initialLocId = locationsData[0].id;
        }

        // Handle pre-selected supplier
        let initialSupplierId = 'CASH';
        let initialSupplierName = t('supplier.cash');

        if (preSelectedSupplierId) {
          const matched = activeSuppliers.find(s => s.id === preSelectedSupplierId);
          if (matched) {
            initialSupplierId = matched.id;
            initialSupplierName = matched.companyName || matched.name;
          }
        }

        setFormData(prev => ({
          ...prev,
          locationId: initialLocId,
          supplierId: initialSupplierId,
          supplierName: initialSupplierName
        }));

      } catch (error) {
        console.error("Fetch Error:", error);
        setErrors([t('errors.fetch_data')]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [preSelectedSupplierId, t]);

  // Totals Calculation
  const totals = useMemo(() => {
    const subTotal = formData.items.reduce((sum, item) => sum + (item.total || 0), 0);
    const grandTotal = subTotal - (parseFloat(formData.discount) || 0) + (parseFloat(formData.tax) || 0);
    const remainingAmount = Math.max(0, grandTotal - (parseFloat(formData.paidAmount) || 0));

    let status = "OPEN";
    const paid = parseFloat(formData.paidAmount) || 0;
    if (paid >= grandTotal && grandTotal > 0) {
      status = "PAID";
    } else if (paid > 0) {
      status = "PARTIAL";
    }

    return { subTotal, grandTotal, remainingAmount, status };
  }, [formData.items, formData.discount, formData.tax, formData.paidAmount]);

  // Handle Dynamic Amount for Cash Purchases
  useEffect(() => {
    if (formData.supplierId === 'CASH') {
      setFormData(prev => ({
        ...prev,
        paidAmount: totals.grandTotal
      }));
    }
  }, [formData.supplierId, totals.grandTotal]);

  const handleItemChange = (index, field, value) => {
    const newItems = [...formData.items];
    const item = { ...newItems[index] };

    if (field === 'itemId') {
      const selectedItem = availableItems.find(i => i.id === value);
      item.itemId = value;
      item.name = selectedItem ? selectedItem.name : '';
      item.purchasePrice = selectedItem ? selectedItem.costPrice || 0 : 0;
    } else {
      item[field] = value;
    }

    // Recalculate item total
    const qty = parseFloat(item.quantity) || 0;
    const price = parseFloat(item.purchasePrice) || 0;
    item.total = qty * price;

    newItems[index] = item;
    setFormData(prev => ({ ...prev, items: newItems }));
  };

  const addItemRow = () => {
    setFormData(prev => ({
      ...prev,
      items: [...prev.items, { itemId: '', name: '', quantity: 1, purchasePrice: 0, total: 0 }]
    }));
  };

  const removeItemRow = (index) => {
    if (formData.items.length === 1) return;
    setFormData(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors([]);

    if (!formData.supplierId) {
      setErrors([t('errors.select_supplier')]);
      return;
    }

    const validItems = formData.items
      .filter(item => item.itemId && (parseFloat(item.quantity) || 0) > 0)
      .map(item => ({
        ...item,
        quantity: parseFloat(item.quantity) || 0,
        purchasePrice: parseFloat(item.purchasePrice) || 0,
        total: (parseFloat(item.quantity) || 0) * (parseFloat(item.purchasePrice) || 0)
      }));

    if (validItems.length === 0) {
      setErrors([t('items.min_one_error')]);
      return;
    }

    const selectedSupplier = suppliers.find(s => s.id === formData.supplierId);

    setIsSubmitting(true);
    try {
      const purchaseData = {
        ...formData,
        items: validItems,
        supplierName: formData.supplierName || (selectedSupplier ? (selectedSupplier.companyName || selectedSupplier.name) : ''),
        invoiceDate: new Date(formData.invoiceDate).getTime(),
        subTotal: totals.subTotal,
        grandTotal: totals.grandTotal,
        discount: parseFloat(formData.discount) || 0,
        tax: parseFloat(formData.tax) || 0,
        paidAmount: parseFloat(formData.paidAmount) || 0,
        remainingAmount: totals.remainingAmount,
        status: totals.status
      };

      const result = await addPurchase(purchaseData);

      if (result.success) {
        router.push('/dashboard');
      } else {
        setErrors(result.errors || [t('errors.save_failed')]);
        setIsSubmitting(false);
      }
    } catch (error) {
      console.error("Submit Error:", error);
      setErrors([t('errors.unexpected')]);
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-100 text-muted-foreground">
        <Icons.RefreshCw className="w-10 h-10 animate-spin mb-4" />
        <p>{t('errors.loading')}</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto pb-20" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Quick Add Item Modal */}
      <QuickAddItemModal 
          isOpen={isAddItemModalOpen}
          onClose={() => {
            setIsAddItemModalOpen(false);
            setActiveRowIndex(null);
          }}
          onSuccess={async (newItem) => {
             // 1. Refresh available items list
             // Since we are in Purchase, we just need the descriptive price/name
             const itemsData = await getItems(false);
             setAvailableItems(itemsData.filter(i => i.isActive));

             // 2. Auto-select in the active row
             if (activeRowIndex !== null) {
               handleItemChange(activeRowIndex, 'itemId', newItem.id);
             }
          }}
      />
      {/* Header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-12 h-12 bg-primary/20 rounded-2xl flex items-center justify-center">
                <Icons.ShoppingCart className="text-primary w-7 h-7" />
              </div>
              <h1 className="text-4xl font-black text-foreground tracking-tight">{t('title')}</h1>
            </div>
            <p className={`text-muted-foreground ${isRTL ? 'mr-15' : 'ml-15'}`}>{t('description')}</p>
          </div>
        </div>

        <div className="flex items-center gap-4 bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 p-2 rounded-2xl backdrop-blur-md">
          <div className={`px-4 py-2 ${isRTL ? 'border-l' : 'border-r'} border-border/50 dark:border-white/10 font-bold`}>
            <span className="block text-[10px] text-muted-foreground uppercase font-bold mb-1">{t('location_label')}</span>
            <select
              value={formData.locationId}
              onChange={(e) => setFormData(prev => ({ ...prev, locationId: e.target.value }))}
              className="bg-transparent text-foreground font-bold text-sm outline-none cursor-pointer"
            >
              {locations.map(loc => (
                <option key={loc.id} value={loc.id} className="bg-background dark:bg-gray-900 text-foreground">{loc.name}</option>
              ))}
            </select>
          </div>
          <div className={`px-4 py-2 ${isRTL ? 'border-l' : 'border-r'} border-border/50 dark:border-white/10`}>
            <span className="block text-[10px] text-muted-foreground uppercase font-bold mb-1">{t('date_label')}</span>
            <input
              type="date"
              value={formData.invoiceDate}
              className="bg-transparent text-foreground outline-none font-mono text-sm cursor-not-allowed opacity-70"
              readOnly
            />
          </div>
          <div className="px-4 py-2">
            <span className="block text-[10px] text-muted-foreground uppercase font-bold mb-1">{t('reference_number')}</span>
            <input
              type="text"
              value={formData.invoiceNumber}
              className="bg-transparent text-foreground outline-none font-mono text-sm w-24 cursor-not-allowed opacity-70"
              readOnly
            />
          </div>
        </div>
      </div>

      {/* Errors */}
      {errors.length > 0 && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-4 mb-8 animate-fade-in">
          <div className="flex items-start gap-4">
            <div className="w-8 h-8 bg-red-500/20 rounded-full flex items-center justify-center text-red-500 shrink-0">
              <Icons.X className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-red-400 font-bold mb-1">{t('errors.data_problem')}</h3>
              <ul className="list-disc list-inside space-y-0.5">
                {errors.map((err, i) => (
                  <li key={i} className="text-sm text-red-300/80">{err}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content: Supplier + Items */}
        <div className="lg:col-span-2 space-y-6">
          {/* Supplier Selection */}
          <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-3xl border border-border/50 dark:border-white/5 relative overflow-hidden">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                <Icons.User className="w-5 h-5 text-primary" />
                {t('supplier.title')}
              </h2>
              <div className={`px-4 py-1 rounded-full text-[10px] font-black tracking-widest uppercase ${formData.supplierId === 'CASH' ? 'bg-green-500/20 text-green-600 dark:text-green-400' : 'bg-blue-500/20 text-blue-600 dark:text-blue-400'}`}>
                {formData.supplierId === 'CASH' ? t('supplier.cash') : t('supplier.registered')}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2 relative group">
                <select
                  value={formData.supplierId}
                  onChange={(e) => {
                    const selected = suppliers.find(s => s.id === e.target.value);
                    setFormData(prev => ({
                      ...prev,
                      supplierId: e.target.value,
                      supplierName: e.target.value === 'CASH' ? t('supplier.cash') : (selected ? (selected.companyName || selected.name) : '')
                    }))
                  }}
                  className={`w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-xl px-4 ${isRTL ? 'pr-12' : 'pl-12'} py-4 h-14 text-lg text-foreground outline-none focus:border-primary transition-all appearance-none`}
                  required
                >
                  <option value="CASH">{t('supplier.direct_cash')}</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id} className="bg-background dark:bg-gray-900 text-foreground">{s.companyName || s.name}</option>
                  ))}
                </select>
                <Icons.User className={`absolute ${isRTL ? 'right-4' : 'left-4'} top-4 text-muted-foreground group-focus-within:text-primary transition-colors`} />
              </div>

              <div className="bg-primary/5 rounded-xl border border-primary/20 p-4 flex flex-col justify-center">
                <span className="text-[10px] text-muted-foreground font-bold uppercase mb-1">{t('supplier.printed_name')}</span>
                <input
                  type="text"
                  className="bg-transparent text-foreground font-bold outline-none"
                  value={formData.supplierName}
                  onChange={(e) => setFormData(prev => ({ ...prev, supplierName: e.target.value }))}
                />
              </div>
            </div>
          </div>

          {/* Items Table */}
          <div className="bg-secondary/20 dark:bg-white/5 rounded-3xl overflow-hidden border border-border/50 dark:border-white/5">
            <div className="p-6 border-b border-border/50 dark:border-white/5 flex items-center justify-between bg-background dark:bg-white/2">
              <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                <Icons.Package className="w-5 h-5 text-primary" />
                {t('items.title')}
              </h2>
              <button
                type="button"
                onClick={addItemRow}
                className="flex items-center gap-2 px-4 py-2 bg-primary/10 hover:bg-primary/20 text-primary rounded-xl text-sm font-bold transition-all active:scale-95 border border-primary/20"
              >
                <Icons.Plus className="w-4 h-4" />
                {t('items.add_line')}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className={`w-full ${isRTL ? 'text-right' : 'text-left'} border-collapse`}>
                <thead className="bg-secondary/50 dark:bg-white/5 text-muted-foreground text-xs font-bold uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">{t('items.column_item')}</th>
                    <th className="px-4 py-4 w-28">{t('items.column_qty')}</th>
                    <th className="px-4 py-4 w-36">{t('items.column_price')}</th>
                    <th className="px-4 py-4 w-36">{t('items.column_total')}</th>
                    <th className="px-4 py-4 w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30 dark:divide-white/5">
                  {formData.items.map((item, index) => (
                    <tr key={index} className="group hover:bg-white/2 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="flex-1">
                            <ItemSearchSelect
                              items={availableItems}
                              value={item.itemId}
                              onSelect={(val) => handleItemChange(index, 'itemId', val)}
                              placeholder={t('items.search_placeholder')}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveRowIndex(index);
                              setIsAddItemModalOpen(true);
                            }}
                            className="w-10 h-10 flex items-center justify-center bg-amber-500/10 hover:bg-amber-500 text-amber-600 dark:text-amber-400 hover:text-white rounded-xl transition-all border border-amber-500/20 active:scale-90"
                            title={t('items.create_new')}
                          >
                            <Icons.PlusCircle className="w-5 h-5" />
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <input
                          type="number"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                          className={`w-full bg-transparent text-foreground font-mono focus:outline-none ${isRTL ? 'text-right' : 'text-left'}`}
                          min="1"
                        />
                      </td>
                      <td className="px-4 py-4">
                        <input
                          type="number"
                          value={item.purchasePrice}
                          onChange={(e) => handleItemChange(index, 'purchasePrice', e.target.value)}
                          className={`w-full bg-transparent text-foreground font-mono focus:outline-none ${isRTL ? 'text-right' : 'text-left'}`}
                          min="0"
                          step="0.5"
                        />
                      </td>
                      <td className={`px-4 py-4 font-mono font-bold text-muted-foreground ${isRTL ? 'text-right' : 'text-left'}`}>
                        {(item.total || 0).toLocaleString()}
                      </td>
                      <td className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => removeItemRow(index)}
                          className="text-gray-600 hover:text-red-500 transition-colors p-1"
                        >
                          <Icons.X className="w-5 h-5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Notes */}
          <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-3xl border border-border/50 dark:border-white/5">
            <label className="text-xs font-bold text-muted-foreground mb-2 block uppercase">{t('notes.label')}</label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              placeholder={t('notes.placeholder')}
              className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground outline-none focus:border-primary transition-all min-h-25 resize-none"
            />
          </div>
        </div>

        {/* Sidebar: Totals + Payment */}
        <div className="space-y-6">
          <div className="bg-secondary/20 dark:bg-white/5 p-8 rounded-4xl border border-border/50 dark:border-primary/10 shadow-primary/5 sticky top-6">
            <div className="mb-8 p-4 bg-primary/5 dark:bg-primary/5 rounded-2xl border border-primary/20 dark:border-primary/10">
              <div className="flex items-center justify-between mb-2">
                <span className="text-muted-foreground text-sm">{t('checkout.estimated_status')}</span>
                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${totals.status === 'PAID' ? 'bg-green-500/20 text-green-600 dark:text-green-400' :
                  totals.status === 'PARTIAL' ? 'bg-orange-500/20 text-orange-600 dark:text-orange-400' : 'bg-red-500/20 text-red-600 dark:text-red-400'
                  }`}>
                  {totals.status === 'PAID' ? t('status.paid') : totals.status === 'PARTIAL' ? t('status.partial') : t('status.unpaid')}
                </span>
              </div>
              <div className="text-3xl font-black text-foreground font-mono text-center py-2">
                {totals.grandTotal.toLocaleString()} <span className="text-sm font-normal text-muted-foreground">EGP</span>
              </div>
            </div>

            <div className="space-y-4 mb-8">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">{t('checkout.subtotal')}</span>
                <span className="text-foreground font-mono">{totals.subTotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center text-sm gap-4">
                <span className="text-muted-foreground shrink-0">{t('checkout.discount')}</span>
                <input
                  type="number"
                  value={formData.discount}
                  onChange={(e) => setFormData(prev => ({ ...prev, discount: e.target.value }))}
                  className={`bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-lg px-3 py-1 w-24 text-foreground font-mono text-sm focus:ring-1 focus:ring-primary/40 outline-none ${isRTL ? 'text-right' : 'text-left'}`}
                />
              </div>
              <div className="flex justify-between items-center text-sm gap-4">
                <span className="text-muted-foreground shrink-0">{t('checkout.tax')}</span>
                <input
                  type="number"
                  value={formData.tax}
                  onChange={(e) => setFormData(prev => ({ ...prev, tax: e.target.value }))}
                  className={`bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-lg px-3 py-1 w-24 text-foreground font-mono text-sm focus:ring-1 focus:ring-primary/40 outline-none ${isRTL ? 'text-right' : 'text-left'}`}
                />
              </div>
              <div className="h-px bg-border/50 dark:bg-white/5 my-2"></div>

              {/* Payment Section */}
              <div className="pt-2">
                <div className="flex justify-between items-center mb-2">
                  <label className="text-sm font-bold text-primary uppercase">{t('checkout.amount_paid')}</label>
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, paidAmount: totals.grandTotal }))}
                    className="text-[10px] font-black uppercase tracking-widest px-2 py-1 bg-primary/10 hover:bg-primary hover:text-white text-primary rounded-md transition-all active:scale-95"
                    disabled={formData.supplierId === 'CASH'}
                  >
                    {t('checkout.pay_full')}
                  </button>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    value={formData.paidAmount}
                    onChange={(e) => setFormData(prev => ({ ...prev, paidAmount: e.target.value }))}
                    className={`w-full bg-primary/10 border-2 border-primary/30 dark:border-primary/20 rounded-2xl px-4 py-4 text-2xl font-black text-foreground focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/20 font-mono transition-all ${isRTL ? 'text-right' : 'text-left'} ${formData.supplierId === 'CASH' ? 'opacity-70 grayscale cursor-not-allowed' : ''}`}
                    placeholder="0"
                    readOnly={formData.supplierId === 'CASH'}
                  />
                  <Icons.Wallet className={`absolute ${isRTL ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 text-primary/50`} />
                </div>
              </div>

              <div className="flex justify-between items-center p-4 bg-red-500/5 border border-red-500/20 dark:border-red-500/10 rounded-2xl mt-4">
                <span className="text-red-600 dark:text-red-400/80 text-xs font-bold">{t('checkout.remaining_to_supplier')}</span>
                <span className="text-red-600 dark:text-red-400 font-mono font-bold text-lg">{totals.remainingAmount.toLocaleString()}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-primary hover:bg-primary/90 text-white py-5 rounded-2xl font-black text-xl shadow-2xl shadow-primary/40 transition-all hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-3 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Icons.RefreshCw className="w-6 h-6 animate-spin" />
                  {t('errors.loading')}
                </>
              ) : (
                <>
                  <Icons.Check className="w-7 h-7" />
                  {t('checkout.submit')}
                </>
              )}
            </button>

            <p className="text-[10px] text-muted-foreground text-center mt-6 leading-relaxed">
              {t('checkout.disclaimer')}
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
