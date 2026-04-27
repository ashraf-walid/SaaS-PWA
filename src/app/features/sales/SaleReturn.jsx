// src/app/features/sales/SaleReturn.jsx

'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useSearchParams } from 'next/navigation';
import Icons from '@/components/Icons';
import { addSaleReturn, getSaleReturnsBySaleId } from "@/app/core/services/saleReturn.service";
import { getSaleById, getSales } from "@/app/core/services/sale.service";
import { getCustomers } from "@/app/core/services/customer.service";
import { getItems } from "@/app/core/services/item.service";
import { getLocations } from "@/app/core/services/location.service";
import { getStock } from "@/app/core/services/stock.service";
import { getAllUsers } from "@/app/utils/users";
import { useTranslations, useLocale } from 'next-intl';
import { useUser } from '@/app/contexts/UserContext';

export default function SaleReturn() {
  const t = useTranslations('Sales');
  const ct = useTranslations('Common');
  const locale = useLocale();
  const router = useRouter();
  const { currentUser } = useUser();
  const searchParams = useSearchParams();
  const preSelectedSaleId = searchParams.get('saleId');

  const [customers, setCustomers] = useState([]);
  const [availableItems, setAvailableItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [users, setUsers] = useState([]);
  const [assignedUserId, setAssignedUserId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [searchInvoice, setSearchInvoice] = useState('');

  const [formData, setFormData] = useState({
    saleId: '',
    customerId: 'CASH',
    customerName: locale === 'ar' ? 'عميل نقدي' : 'Cash Customer',
    locationId: 'default',
    returnNumber: `SR-${Math.floor(100000 + Math.random() * 900000)}`,
    returnDate: new Date().toISOString().split('T')[0],
    items: [{ itemId: '', name: '', quantity: 1, unitPrice: 0, total: 0 }],
    discount: 0,
    tax: 0,
    refundedAmount: 0,
    notes: ''
  });

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [customersData, locationsData, allUsers] = await Promise.all([
          getCustomers(),
          getLocations(),
          getAllUsers()
        ]);

        const activeCustomers = customersData.filter(c => c.isActive);
        setCustomers(activeCustomers);
        setLocations(locationsData);
        setUsers(allUsers.filter(u => u.isActive));
        setAssignedUserId(currentUser?.userId);

        if (!formData.locationId && locationsData.length > 0) {
          setFormData(prev => ({
            ...prev,
            locationId: locationsData[0].id
          }));
        }

        if (preSelectedSaleId) {
          await loadSale(preSelectedSaleId);
        }
      } catch (error) {
        console.error("Fetch Error:", error);
        setErrors([t('errors.load_data')]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchInitialData();
  }, [preSelectedSaleId, locale]);

  useEffect(() => {
    const fetchItemsForLocation = async () => {
      if (!formData.locationId) return;
      try {
        const itemsData = await getItems(false);
        const itemsWithStock = await Promise.all(itemsData.map(async item => {
          const stock = await getStock(item.id, formData.locationId);
          return {
            ...item,
            quantity: stock.quantity,
            sellPrice: stock.sellPrice
          };
        }));
        setAvailableItems(itemsWithStock.filter(i => i.isActive));
      } catch (error) {
        console.error("Fetch Items Error:", error);
      }
    };
    fetchItemsForLocation();
  }, [formData.locationId]);

  const loadSale = async (saleId) => {
    setErrors([]);
    setWarnings([]);
    try {
      const [sale, previousReturns] = await Promise.all([
        getSaleById(saleId),
        getSaleReturnsBySaleId(saleId)
      ]);

      if (sale) {
        // Calculate previously returned quantities per item
        const returnedMap = {};
        previousReturns.forEach(ret => {
          ret.items.forEach(item => {
            returnedMap[item.itemId] = (returnedMap[item.itemId] || 0) + (parseFloat(item.quantity) || 0);
          });
        });

        // Map items with updated available quantity
        const returnableItems = sale.items.map(item => {
          const alreadyReturned = returnedMap[item.itemId] || 0;
          const remainingQty = Math.max(0, item.quantity - alreadyReturned);

          return {
            ...item,
            maxReturnQty: remainingQty,
            maxReturnPrice: item.unitPrice,
            quantity: remainingQty,
            originalQuantity: item.quantity,
            alreadyReturned,
            total: remainingQty * item.unitPrice
          };
        }).filter(item => item.maxReturnQty > 0);

        if (returnableItems.length === 0) {
          setErrors([t('errors.already_returned')]);
          setFormData(prev => ({ ...prev, saleId: '', items: [] }));
          return;
        }

        setFormData(prev => ({
          ...prev,
          saleId: sale.id,
          customerId: sale.customerId,
          customerName: sale.customerName,
          locationId: sale.locationId,
          items: returnableItems,
          discount: 0,
          tax: 0,
          refundedAmount: 0,
          notes: `${t('return_title')} - ${sale.invoiceNumber}`
        }));

        if (sale.discount > 0) {
          setWarnings([t('warnings.original_has_discount')]);
        }
      } else {
        setErrors([t('errors.invoice_not_found')]);
      }
    } catch (e) {
      console.error(e);
      setErrors([t('errors.load_invoice')]);
    }
  };

  const handleSearchInvoice = async () => {
    if (!searchInvoice) return;
    const sales = await getSales();
    const found = sales.find(s => s.invoiceNumber === searchInvoice);
    if (found) {
      loadSale(found.id);
    } else {
      setErrors([t('errors.not_found_by_number')]);
    }
  };

  const stats = useMemo(() => {
    const subTotal = formData.items.reduce((sum, item) => sum + (parseFloat(item.total) || 0), 0);
    const grandTotal = subTotal - (parseFloat(formData.discount) || 0) + (parseFloat(formData.tax) || 0);
    const refunded = parseFloat(formData.refundedAmount) || 0;

    const remaining = grandTotal - refunded;

    return { subTotal, grandTotal, remaining };
  }, [formData.items, formData.discount, formData.tax, formData.refundedAmount]);

  // Sync refunded amount for CASH customers
  useEffect(() => {
    if (formData.customerId === 'CASH' && formData.refundedAmount !== stats.grandTotal) {
      setFormData(prev => ({
        ...prev,
        refundedAmount: stats.grandTotal
      }));
    }
  }, [stats.grandTotal, formData.customerId, formData.refundedAmount]);

  const handleItemChange = (index, field, value) => {
    const newItems = [...formData.items];
    const item = { ...newItems[index] };

    if (field === 'itemId') {
      const selected = availableItems.find(i => i.id === value);
      if (selected) {
        item.itemId = value;
        item.name = selected.name;
        item.unitPrice = selected.sellPrice || 0;
        item.maxReturnQty = 999999;
        item.maxReturnPrice = 999999; // No limit for manual items
      }
    } else if (field === 'quantity') {
      // Clamp quantity to maxReturnQty
      let val = parseFloat(value);
      if (val < 0) val = 0;
      if (item.maxReturnQty && val > item.maxReturnQty) {
        val = item.maxReturnQty;
      }
      item[field] = isNaN(parseFloat(value)) ? value : val; // Allow empty string while typing, but enforce max on valid numbers
    } else if (field === 'unitPrice') {
      // Clamp price to maxReturnPrice
      let val = parseFloat(value);
      if (val < 0) val = 0;
      if (item.maxReturnPrice && val > item.maxReturnPrice) {
        val = item.maxReturnPrice;
      }
      item[field] = isNaN(parseFloat(value)) ? value : val;
    } else {
      item[field] = value;
    }

    const qty = parseFloat(item.quantity) || 0;
    const price = parseFloat(item.unitPrice) || 0;
    item.total = qty * price;

    newItems[index] = item;
    setFormData(prev => ({ ...prev, items: newItems }));
  };

  const addItemRow = () => {
    setFormData(prev => ({
      ...prev,
      items: [...prev.items, { itemId: '', name: '', quantity: 1, unitPrice: 0, total: 0 }]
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

    if (!formData.saleId) {
      setErrors([t('errors.must_link_invoice')]);
      return;
    }

    const validItems = formData.items.filter(item => item.itemId && parseFloat(item.quantity) > 0);
    if (validItems.length === 0) {
      setErrors([t('errors.min_one_item')]);
      return;
    }

    setIsSubmitting(true);
    try {
      const returnData = {
        ...formData,
        items: validItems.map(i => ({
          ...i,
          quantity: parseFloat(i.quantity),
          unitPrice: parseFloat(i.unitPrice),
          total: parseFloat(i.total)
        })),
        returnDate: new Date(formData.returnDate).getTime(),
        subTotal: stats.subTotal,
        grandTotal: stats.grandTotal,
        refundedAmount: parseFloat(formData.refundedAmount) || 0,
        discount: parseFloat(formData.discount) || 0,
        tax: parseFloat(formData.tax) || 0,
        userId: currentUser?.userId, // Track who made the return
        assignedUserId: assignedUserId || currentUser?.userId
      };

      const result = await addSaleReturn(returnData);

      if (result.success) {
        router.push(`/dashboard/sales/return/${result.data.id}`);
      } else {
        setErrors(result.errors || [t('errors.process_error')]);
        setIsSubmitting(false);
      }
    } catch (error) {
      console.error("Submit Error:", error);
      setErrors([t('errors.unexpected_error')]);
      setIsSubmitting(false);
    }
  };

  if (isLoading) return (
    <div className="flex flex-col items-center justify-center min-h-100 text-muted-foreground">
      <Icons.RefreshCw className="w-10 h-10 animate-spin mb-4 text-primary" />
      <p>{ct('loading')}</p>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto pb-24">
      {/* Header Area */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-10">
        <div className="animate-fade-in">
          <div className="flex items-center gap-4 mb-3">
            <div className="w-14 h-14 bg-linear-to-tr from-red-500 to-orange-600 rounded-2xl flex items-center justify-center shadow-lg shadow-red-500/20 rotate-3 transition-transform">
              <Icons.CornerUpLeft className="text-white w-8 h-8" />
            </div>
            <div>
              <h1 className="text-4xl font-black text-foreground tracking-tight">{t('return_title')}</h1>
              <div className="flex items-center gap-2 text-muted-foreground mt-1">
                <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
                <p className="text-sm">{t('return_subtitle')}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 p-3 bg-secondary/30 dark:bg-white/5 backdrop-blur-md rounded-2xl border border-border/50 dark:border-white/10 shadow-2xl animate-fade-in delay-100">
          <div className={`px-4 ${locale === 'ar' ? 'border-l' : 'border-r'} border-border/50 dark:border-white/10`}>
            <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">{t('location')}</label>
            <select
              className="bg-transparent text-foreground font-bold text-sm outline-none cursor-pointer hover:text-red-500 transition-colors"
              value={formData.locationId}
              onChange={(e) => setFormData(prev => ({ ...prev, locationId: e.target.value }))}
            >
              {locations.map(loc => (
                <option key={loc.id} value={loc.id} className="bg-background dark:bg-gray-900">
                  {loc.name}
                </option>
              ))}
            </select>
          </div>
          <div className={`px-4 ${locale === 'ar' ? 'border-l' : 'border-r'} border-border/50 dark:border-white/10`}>
            <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">{t('return_date')}</label>
            <input
              type="date"
              className="bg-transparent text-foreground font-mono text-sm outline-none cursor-not-allowed opacity-70"
              value={formData.returnDate}
              readOnly
            />
          </div>
          <div className="px-4">
            <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">{t('return_number')}</label>
            <input
              type="text"
              className="bg-transparent text-foreground font-mono text-sm outline-none w-24 cursor-not-allowed opacity-70"
              value={formData.returnNumber}
              readOnly
            />
          </div>
          {/* Custody (Admin Only) */}
          {currentUser?.role === 'admin' && (
            <div className={`px-4 ${locale === 'ar' ? 'border-r' : 'border-l'} border-border/50 dark:border-white/10 animate-fade-in`}>
              <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">{t('assigned_user_label')}</label>
              <select
                className="bg-transparent text-primary font-bold text-sm outline-none cursor-pointer"
                value={assignedUserId || ''}
                onChange={(e) => setAssignedUserId(e.target.value)}
              >
                {users.map(u => (
                  <option key={u.id} value={u.id} className="bg-background dark:bg-gray-900 text-foreground">
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Invoice Search Bar */}
      <div className={`glass-panel p-6 mb-8 rounded-2xl border border-border/50 dark:border-white/5 flex flex-col md:flex-row items-center gap-4 transition-all duration-500 ${!formData.saleId ? 'scale-105 shadow-2xl border-red-500/30' : ''}`}>
        <div className="flex-1 w-full relative">
          <Icons.Search className={`absolute ${locale === 'ar' ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5`} />
          <input
            type="text"
            placeholder={t('search_placeholder')}
            className={`w-full bg-background dark:bg-black/30 border-2 border-border dark:border-white/10 focus:border-red-500/50 rounded-xl py-4 ${locale === 'ar' ? 'pr-12 pl-4' : 'pl-12 pr-4'} text-foreground font-bold outline-none transition-all placeholder-muted-foreground`}
            value={searchInvoice}
            onChange={(e) => setSearchInvoice(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSearchInvoice()}
          />
        </div>
        <button
          onClick={handleSearchInvoice}
          className="w-full md:w-auto px-8 py-4 bg-red-600 hover:bg-red-500 text-white rounded-xl font-bold transition-all shadow-lg shadow-red-600/20 flex items-center justify-center gap-2"
        >
          <Icons.Search className="w-5 h-5" />
          {ct('search')}
        </button>
      </div>

      {errors.length > 0 && (
        <div className="mb-8 p-4 bg-red-500/10 border border-red-500/30 rounded-2xl animate-fade-in">
          {errors.map((err, i) => (
            <div key={i} className="flex items-center gap-2 text-red-400 text-sm">
              <span className="text-lg">⚠️</span> {err}
            </div>
          ))}
        </div>
      )}

      {warnings.length > 0 && (
        <div className="mb-8 p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl animate-fade-in">
          {warnings.map((warn, i) => (
            <div key={i} className="flex items-center gap-2 text-amber-500 dark:text-amber-400 text-sm font-bold">
              <span className="text-lg">💡</span> {warn}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-3 space-y-6">
          {/* Customer Info (Read Only) */}
          <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-4xl border border-border/50 dark:border-white/5 relative">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-foreground flex items-center gap-3">
                <Icons.Users className="text-red-500" />
                {t('customer_info')}
              </h2>
              {!formData.saleId && (
                <span className="text-xs text-red-400 bg-red-500/10 px-3 py-1 rounded-full">{t('waiting_invoice')}</span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-background dark:bg-white/5 rounded-xl p-4 border border-border dark:border-white/5">
                <span className="text-[10px] text-muted-foreground font-bold uppercase mb-1">{t('customer')}</span>
                <div className="text-foreground font-bold text-lg">{formData.customerName || '---'}</div>
              </div>
              <div className="bg-background dark:bg-white/5 rounded-xl p-4 border border-border dark:border-white/5">
                <span className="text-[10px] text-muted-foreground font-bold uppercase mb-1">{t('original_invoice_no')}</span>
                <div className="text-foreground font-bold text-lg font-mono tracking-wider">{formData.saleId ? searchInvoice || t('invoice_selected') : '---'}</div>
              </div>
            </div>
          </div>

          {/* Items Grid */}
          <div className="bg-secondary/20 dark:bg-white/5 rounded-4xl border border-border/50 dark:border-white/5 overflow-hidden">
            <div className="p-8 border-b border-border/50 dark:border-white/5 flex items-center justify-between bg-background dark:bg-white/2">
              <h2 className="text-xl font-bold text-foreground flex items-center gap-3">
                <Icons.Package className="text-red-500" />
                {t('returned_items')}
              </h2>
              {!formData.saleId && (
                <button
                  type="button"
                  onClick={addItemRow}
                  className="flex items-center gap-2 px-6 py-2.5 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white rounded-xl text-sm font-black transition-all border border-red-500/30"
                >
                  <Icons.Plus className="w-5 h-5" />
                  {t('manual_add')}
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse">
                <thead className="bg-secondary/50 dark:bg-white/5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                  <tr>
                    <th className="px-8 py-4 text-start">{t('item_column')}</th>
                    <th className="px-4 py-4 w-28 text-center">{t('qty_column')}</th>
                    <th className="px-4 py-4 w-32 text-center">{t('price_column')}</th>
                    <th className="px-4 py-4 w-32 text-center">{t('total_column')}</th>
                    <th className="px-4 py-4 w-20"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30 dark:divide-white/5">
                  {formData.items.map((item, index) => (
                    <tr key={index} className="group hover:bg-white/1 transition-colors">
                      <td className="px-8 py-5">
                        <select
                          className="w-full bg-transparent text-foreground font-bold outline-none"
                          value={item.itemId}
                          onChange={(e) => handleItemChange(index, 'itemId', e.target.value)}
                          disabled={!!formData.saleId}
                        >
                          <option value="" className="bg-background dark:bg-gray-900 text-foreground">{t('select_item')}</option>
                          {availableItems.map(ai => (
                            <option key={ai.id} value={ai.id} className="bg-background dark:bg-gray-900 text-foreground">{ai.name}</option>
                          ))}
                        </select>
                        {item.maxReturnQty && item.maxReturnQty !== 999999 && (
                          <div className="text-[10px] text-muted-foreground mt-1 uppercase font-bold tracking-tighter">
                            {t('original_qty')}: {item.maxReturnQty}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-5">
                        <input
                          type="number"
                          className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-lg px-3 py-2 text-center text-foreground font-mono font-bold focus:ring-1 focus:ring-red-500 outline-none"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                          max={item.maxReturnQty}
                          min="0"
                        />
                      </td>
                      <td className="px-4 py-5">
                        <input
                          type="number"
                          className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-lg px-3 py-2 text-center text-foreground font-mono font-bold focus:ring-1 focus:ring-red-500 outline-none"
                          value={item.unitPrice}
                          onChange={(e) => handleItemChange(index, 'unitPrice', e.target.value)}
                        />
                      </td>
                      <td className="px-4 py-5 text-center font-mono font-black text-foreground">
                        {parseFloat(item.total).toLocaleString()}
                      </td>
                      <td className="px-4 py-5 text-center">
                        {!formData.saleId && (
                          <button
                            type="button"
                            onClick={() => removeItemRow(index)}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-red-500/10 hover:text-red-500 transition-all opacity-0 group-hover:opacity-100"
                          >
                            <Icons.X className="w-5 h-5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-4xl border border-border/50 dark:border-white/10">
            <label className={`text-sm font-bold text-muted-foreground ${locale === 'ar' ? 'mr-2' : 'ml-2'} mb-2 block uppercase`}>{t('return_notes')}</label>
            <textarea
              className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-xl px-4 py-4 text-foreground outline-none focus:border-red-500 transition-all min-h-20 resize-none"
              placeholder={t('notes_placeholder')}
              value={formData.notes}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
            ></textarea>
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="sticky top-6 space-y-6">
            <div className="bg-secondary/20 dark:bg-white/5 p-8 rounded-[2.5rem] border border-red-500/20 bg-linear-to-b from-red-500/5 to-transparent shadow-2xl relative overflow-hidden">
              <div className="mb-8 text-center relative">
                <div className="text-[10px] text-muted-foreground font-bold uppercase mb-1 tracking-tighter">{t('total_return')}</div>
                <div className="text-5xl font-black text-foreground font-mono leading-none tracking-tight">
                  {stats.grandTotal.toLocaleString()}
                </div>
              </div>

              <div className="space-y-4 mb-10">
                <div className="flex justify-between items-center text-xs font-bold px-2">
                  <span className="text-muted-foreground">{t('subtotal')}</span>
                  <span className="text-foreground font-mono tracking-wider">{stats.subTotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center text-xs font-bold px-2">
                  <span className="text-muted-foreground">{t('recovered_discount')}</span>
                  <input
                    type="number"
                    className="bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-lg px-3 py-1.5 w-24 text-center text-foreground font-mono outline-none"
                    value={formData.discount}
                    onChange={(e) => setFormData(prev => ({ ...prev, discount: e.target.value }))}
                  />
                </div>
                <div className="h-px bg-border/50 dark:bg-white/10 my-4 shadow-sm"></div>

                <div className="space-y-3 pt-2">
                  <label className="text-sm font-black text-red-500 uppercase tracking-widest text-center block">{t('refunded_amount')}</label>
                  <div className="relative group">
                    <input
                      type="number"
                      className={`w-full bg-background dark:bg-white/5 border-2 border-border dark:border-white/10 group-focus-within:border-red-500 group-focus-within:bg-red-500/5 rounded-2xl px-6 py-5 text-3xl font-black text-foreground text-center font-mono transition-all outline-none ${formData.customerId === 'CASH' ? 'opacity-70 cursor-not-allowed' : ''}`}
                      value={formData.refundedAmount}
                      onChange={(e) => setFormData(prev => ({ ...prev, refundedAmount: e.target.value }))}
                      readOnly={formData.customerId === 'CASH'}
                    />
                    <Icons.Wallet className={`absolute ${locale === 'ar' ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 text-red-500/30 group-focus-within:text-red-500 transition-colors`} />
                  </div>
                </div>

                {stats.remaining > 0 && (
                  <div className="flex flex-col items-center p-4 bg-blue-500/5 rounded-2xl border border-blue-500/20 animate-fade-in">
                    <span className="text-[10px] text-blue-500/70 font-black uppercase mb-1">{t('deduct_from_debt')}</span>
                    <span className="text-2xl font-black text-blue-400 font-mono tracking-tighter">{stats.remaining.toLocaleString()}</span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-red-600 hover:bg-red-500 text-white py-6 rounded-2xl font-black text-xl shadow-2xl shadow-red-500/30 flex items-center justify-center gap-4 transition-all hover:scale-[1.02] active:scale-95 disabled:grayscale disabled:opacity-50"
              >
                {isSubmitting ? (
                  <Icons.RefreshCw className="w-7 h-7 animate-spin" />
                ) : (
                  <>
                    <Icons.Check className="w-8 h-8" />
                    {t('confirm_return')}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
