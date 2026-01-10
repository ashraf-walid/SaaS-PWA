// src/app/features/purchases/AddPurchase.jsx

'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Icons from '@/components/Icons';
import { addPurchase } from "@/app/core/services/purchase.service";
import { getSuppliers } from "@/app/core/services/supplier.service";
import { getItems } from "@/app/core/services/item.service";
import { getLocations } from "@/app/core/services/location.service";
import ItemSearchSelect from '@/app/components/ItemSearchSelect';
import { useTranslations, useLocale } from 'next-intl';

export default function AddPurchase() {
  const t = useTranslations('Purchases');
  const tr = useTranslations('Transactions');
  const ct = useTranslations('Common');
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const preSelectedSupplierId = searchParams.get('supplierId');
  const [suppliers, setSuppliers] = useState([]);
  const [availableItems, setAvailableItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState([]);

  const [formData, setFormData] = useState({
    supplierId: '',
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
        const [suppliersData, itemsData, locationsData] = await Promise.all([
          getSuppliers(),
          getItems(false), // Get descriptive items
          getLocations()
        ]);

        const activeSuppliers = suppliersData.filter(s => s.isActive);
        setSuppliers(activeSuppliers);
        setAvailableItems(itemsData.filter(i => i.isActive));
        setLocations(locationsData);

        let initialLocId = 'default';
        if (locationsData.length > 0) {
          initialLocId = locationsData[0].id;
        }

        // Handle pre-selected supplier
        let initialSupplierId = '';
        if (preSelectedSupplierId) {
          const matched = activeSuppliers.find(s => s.id === preSelectedSupplierId);
          if (matched) initialSupplierId = matched.id;
        }

        setFormData(prev => ({
          ...prev,
          locationId: initialLocId,
          supplierId: initialSupplierId
        }));

      } catch (error) {
        console.error("Fetch Error:", error);
        setErrors([ct('loading_error') || "Error loading dynamic data"]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [preSelectedSupplierId]);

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
      setErrors([t('error_no_supplier') || "Please select a supplier"]);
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
      setErrors([tr('error_no_items') || "Please add at least one item"]);
      return;
    }

    const selectedSupplier = suppliers.find(s => s.id === formData.supplierId);

    setIsSubmitting(true);
    try {
      const purchaseData = {
        ...formData,
        items: validItems,
        supplierName: selectedSupplier ? (selectedSupplier.companyName || selectedSupplier.name) : '',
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
        setErrors(result.errors || [ct('error_save') || "Failed to save invoice"]);
        setIsSubmitting(false);
      }
    } catch (error) {
      console.error("Submit Error:", error);
      setErrors([ct('unexpected_error') || "Unexpected error"]);
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-100 text-muted-foreground">
        <Icons.RefreshCw className="w-10 h-10 animate-spin mb-4" />
        <p>{ct('loading')}</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto pb-20">
      {/* Header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-12 h-12 bg-primary/20 rounded-2xl flex items-center justify-center">
                <Icons.ShoppingCart className="text-primary w-7 h-7" />
              </div>
              <h1 className="text-4xl font-black text-foreground tracking-tight">{t('new_invoice_title')}</h1>
            </div>
            <p className="text-muted-foreground">{t('desc')}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 p-2 rounded-2xl backdrop-blur-md">
          <div className={`px-4 py-2 ${locale === 'ar' ? 'border-l' : 'border-r'} border-border/50 dark:border-white/10 font-bold`}>
            <span className="block text-[10px] text-muted-foreground uppercase font-bold mb-1">{tr('location')}</span>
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
          <div className={`px-4 py-2 ${locale === 'ar' ? 'border-l' : 'border-r'} border-border/50 dark:border-white/10 font-bold`}>
            <span className="block text-[10px] text-muted-foreground uppercase font-bold mb-1">{tr('date')}</span>
            <input
              type="date"
              value={formData.invoiceDate}
              onChange={(e) => setFormData(prev => ({ ...prev, invoiceDate: e.target.value }))}
              className="bg-transparent text-foreground outline-none font-mono text-sm cursor-pointer"
            />
          </div>
          <div className="px-4 py-2">
            <span className="block text-[10px] text-muted-foreground uppercase font-bold mb-1">{tr('invoice_no')}</span>
            <input
              type="text"
              value={formData.invoiceNumber}
              onChange={(e) => setFormData(prev => ({ ...prev, invoiceNumber: e.target.value }))}
              className="bg-transparent text-foreground outline-none font-mono text-sm w-24"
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
              <h3 className="text-red-400 font-bold mb-1">{ct('error_title') || "Problem Detected"}</h3>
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
          <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-3xl border border-border/50 dark:border-white/5">
            <h2 className="text-lg font-bold text-foreground mb-5 flex items-center gap-2">
              <Icons.User className="w-5 h-5 text-primary" />
              {t('supplier')}
            </h2>
            <div className="relative group">
              <select
                value={formData.supplierId}
                onChange={(e) => setFormData(prev => ({ ...prev, supplierId: e.target.value }))}
                className={`w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-xl ${locale === 'ar' ? 'pr-12 pl-4' : 'pl-12 pr-4'} py-4 h-14 text-lg text-foreground outline-none focus:border-primary transition-all appearance-none`}
                required
              >
                <option value="">{t('select_supplier')}</option>
                {suppliers.map(s => (
                  <option key={s.id} value={s.id} className="bg-background dark:bg-gray-900 text-foreground">{s.companyName || s.name}</option>
                ))}
              </select>
              <Icons.User className={`absolute ${locale === 'ar' ? 'right-4' : 'left-4'} top-4 text-muted-foreground group-focus-within:text-primary transition-colors`} />
            </div>
          </div>

          {/* Items Table */}
          <div className="bg-secondary/20 dark:bg-white/5 rounded-3xl overflow-hidden border border-border/50 dark:border-white/5">
            <div className="p-6 border-b border-border/50 dark:border-white/5 flex items-center justify-between bg-background dark:bg-white/2">
              <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                <Icons.Package className="w-5 h-5 text-primary" />
                {tr('items_label') || t('items_purchased') || "Items"}
              </h2>
              <button
                type="button"
                onClick={addItemRow}
                className="flex items-center gap-2 px-4 py-2 bg-primary/10 hover:bg-primary/20 text-primary rounded-xl text-sm font-bold transition-all active:scale-95 border border-primary/20"
              >
                <Icons.Plus className="w-4 h-4" />
                {tr('add_item')}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className={`w-full ${locale === 'ar' ? 'text-right' : 'text-left'} border-collapse`}>
                <thead className="bg-secondary/50 dark:bg-white/5 text-muted-foreground text-xs font-bold uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">{tr('item')}</th>
                    <th className="px-4 py-4 w-28">{tr('qty')}</th>
                    <th className="px-4 py-4 w-36">{tr('price')}</th>
                    <th className="px-4 py-4 w-36">{tr('total')}</th>
                    <th className="px-4 py-4 w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30 dark:divide-white/5">
                  {formData.items.map((item, index) => (
                    <tr key={index} className="group hover:bg-white/2 transition-colors">
                      <td className="px-6 py-4">
                        <ItemSearchSelect
                          items={availableItems}
                          value={item.itemId}
                          onSelect={(val) => handleItemChange(index, 'itemId', val)}
                          placeholder={tr('search_item')}
                        />
                      </td>
                      <td className="px-4 py-4">
                        <input
                          type="number"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                          className={`w-full bg-transparent text-foreground font-mono focus:outline-none ${locale === 'ar' ? 'text-right' : 'text-left'}`}
                          min="1"
                        />
                      </td>
                      <td className="px-4 py-4">
                        <input
                          type="number"
                          value={item.purchasePrice}
                          onChange={(e) => handleItemChange(index, 'purchasePrice', e.target.value)}
                          className={`w-full bg-transparent text-foreground font-mono focus:outline-none ${locale === 'ar' ? 'text-right' : 'text-left'}`}
                          min="0"
                          step="1"
                        />
                      </td>
                      <td className={`px-4 py-4 font-mono font-bold text-muted-foreground ${locale === 'ar' ? 'text-right' : 'text-left'}`}>
                        {(item.total || 0).toLocaleString()}
                      </td>
                      <td className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => removeItemRow(index)}
                          className="text-gray-600 hover:text-red-500 transition-colors p-1"
                          title={ct('delete')}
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
            <label className={`text-xs font-bold text-muted-foreground ${locale === 'ar' ? 'mr-0' : 'ml-0'} mb-2 block uppercase`}>{tr('notes')}</label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              placeholder={tr('notes_placeholder')}
              className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground outline-none focus:border-primary transition-all min-h-25 resize-none"
            />
          </div>
        </div>

        {/* Sidebar: Totals + Payment */}
        <div className="space-y-6">
          <div className="bg-secondary/20 dark:bg-white/5 p-8 rounded-4xl border border-border/50 dark:border-primary/10 shadow-primary/5 sticky top-6">
            <div className="mb-8 p-4 bg-primary/5 dark:bg-primary/5 rounded-2xl border border-primary/20 dark:border-primary/10">
              <div className="flex items-center justify-between mb-2">
                <span className="text-muted-foreground text-sm">{ct('status') || "Status"}</span>
                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${totals.status === 'PAID' ? 'bg-green-500/20 text-green-600 dark:text-green-400' :
                  totals.status === 'PARTIAL' ? 'bg-orange-500/20 text-orange-600 dark:text-orange-400' : 'bg-red-500/20 text-red-600 dark:text-red-400'
                  }`}>
                  {totals.status === 'PAID' ? (locale === 'ar' ? 'مدفوع' : 'Paid') : totals.status === 'PARTIAL' ? (locale === 'ar' ? 'دفع جزئي' : 'Partial') : (locale === 'ar' ? 'غير مدفوع' : 'Unpaid')}
                </span>
              </div>
              <div className="text-3xl font-black text-foreground font-mono text-center py-2">
                {totals.grandTotal.toLocaleString()} <span className="text-sm font-normal text-muted-foreground">{ct('currency_egp')}</span>
              </div>
            </div>

            <div className="space-y-4 mb-8">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">{tr('subtotal')}</span>
                <span className="text-foreground font-mono">{totals.subTotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center text-sm gap-4">
                <span className="text-muted-foreground shrink-0">{tr('discount')}</span>
                <input
                  type="number"
                  value={formData.discount}
                  onChange={(e) => setFormData(prev => ({ ...prev, discount: e.target.value }))}
                  className={`bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-lg px-3 py-1 w-24 ${locale === 'ar' ? 'text-right' : 'text-left'} text-foreground font-mono text-sm focus:ring-1 focus:ring-primary/40 outline-none`}
                />
              </div>
              <div className="flex justify-between items-center text-sm gap-4">
                <span className="text-muted-foreground shrink-0">{tr('tax')}</span>
                <input
                  type="number"
                  value={formData.tax}
                  onChange={(e) => setFormData(prev => ({ ...prev, tax: e.target.value }))}
                  className={`bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-lg px-3 py-1 w-24 ${locale === 'ar' ? 'text-right' : 'text-left'} text-foreground font-mono text-sm focus:ring-1 focus:ring-primary/40 outline-none`}
                />
              </div>
              <div className="h-px bg-border/50 dark:bg-white/5 my-2"></div>

              {/* Payment Section */}
              <div className="pt-2">
                <label className="text-sm font-bold text-primary mb-2 block uppercase">{tr('paid')}</label>
                <div className="relative">
                  <input
                    type="number"
                    value={formData.paidAmount}
                    onChange={(e) => setFormData(prev => ({ ...prev, paidAmount: e.target.value }))}
                    className={`w-full bg-primary/10 border-2 border-primary/30 dark:border-primary/20 rounded-2xl px-4 py-4 text-2xl font-black text-foreground focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/20 ${locale === 'ar' ? 'text-right' : 'text-left'} font-mono transition-all`}
                    placeholder="0"
                  />
                  <Icons.Wallet className={`absolute ${locale === 'ar' ? 'left-4' : 'right-4'} top-1/2 -translate-y-1/2 text-primary/50`} />
                </div>
              </div>

              <div className="flex justify-between items-center p-4 bg-red-500/5 border border-red-500/20 dark:border-red-500/10 rounded-2xl mt-4">
                <span className="text-red-600 dark:text-red-400/80 text-xs font-bold">{tr('remaining_supplier')}</span>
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
                  {ct('loading')}
                </>
              ) : (
                <>
                  <Icons.Check className="w-7 h-7" />
                  {tr('submit_purchase')}
                </>
              )}
            </button>

            <p className="text-[10px] text-muted-foreground text-center mt-6 leading-relaxed">
              {tr('footer_msg_purchase')}
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
