// src/app/features/sales/AddSale.jsx

'use client';

import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { useRouter } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import { addSale, getNextInvoiceNumber } from "@/app/core/services/sale.service";
import { getCustomers } from "@/app/core/services/customer.service";
import { getItems } from "@/app/core/services/item.service";
import { getLocations, getDefaultLocationId } from "@/app/core/services/location.service";
import { getStock } from "@/app/core/services/stock.service";
import { getAllUsers } from "@/app/utils/users";
import ItemSearchSelect from '@/app/components/ItemSearchSelect';
import CustomerSearchSelect from '@/app/components/CustomerSearchSelect';
import QuickAddItemModal from '@/app/components/QuickAddItemModal';
import { useTranslations, useLocale } from 'next-intl';
import { useUser } from '@/app/contexts/UserContext';

export default function AddSale() {
  const t = useTranslations('AddSale');
  const ct = useTranslations('Common');
  const locale = useLocale();
  const isRTL = locale === 'ar';
  const { currentUser } = useUser();

  const router = useRouter();
  const searchParams = useSearchParams();
  const preSelectedCustomerId = searchParams.get('customerId');

  const [customers, setCustomers] = useState([]);
  const [availableItems, setAvailableItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState([]);
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [activeRowIndex, setActiveRowIndex] = useState(null);
  const [users, setUsers] = useState([]);
  const [assignedUserId, setAssignedUserId] = useState(null);

  const [formData, setFormData] = useState({
    customerId: 'CASH',
    customerName: t('customer.cash'),
    locationId: 'default',
    invoiceNumber: `SQ-${Math.floor(100000 + Math.random() * 900000)}`,
    invoiceDate: new Date().toISOString().split('T')[0],
    items: [{ itemId: '', name: '', quantity: 1, unitPrice: 0, costPriceSnapshot: 0, total: 0 }],
    discount: 0,
    tax: 0,
    paidAmount: 0,
    notes: ''
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [customersData, itemsData, locationsData, defaultLocId, nextInv, allUsers] = await Promise.all([
          getCustomers(),
          getItems(false), // Get purely descriptive items first
          getLocations(),
          getDefaultLocationId(),
          getNextInvoiceNumber(),
          getAllUsers()
        ]);

        const activeCustomers = customersData.filter(c => c.isActive);
        setCustomers(activeCustomers);
        setLocations(locationsData);
        setUsers(allUsers.filter(u => u.isActive));
        setAssignedUserId(currentUser?.userId);

        let locId = 'default';
        if (defaultLocId && locationsData.find(l => l.id === defaultLocId)) {
          locId = defaultLocId;
        } else if (locationsData.length > 0) {
          locId = locationsData[0].id;
        }

        // Handle pre-selected customer from query param
        let initialCustomerId = 'CASH';
        let initialCustomerName = t('customer.cash');

        if (preSelectedCustomerId) {
          const matched = activeCustomers.find(c => c.id === preSelectedCustomerId);
          if (matched) {
            initialCustomerId = matched.id;
            initialCustomerName = matched.name;
          }
        }

        setFormData(prev => ({
          ...prev,
          locationId: locId,
          customerId: initialCustomerId,
          customerName: initialCustomerName,
          invoiceNumber: nextInv
        }));

        // Now fetch stock for these items at the default/first location
        const itemsWithStock = await Promise.all(itemsData.map(async item => {
          const stock = await getStock(item.id, locId);
          return {
            ...item,
            quantity: stock.quantity || 0,
            sellPrice: Number((stock.sellPrice || 0).toFixed(2)),
            costPrice: Number((stock.costPrice || 0).toFixed(2))
          };
        }));

        setAvailableItems(itemsWithStock.filter(i => i.isActive));
      } catch (error) {
        console.error("Fetch Error:", error);
        setErrors([t('errors.fetch')]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [preSelectedCustomerId, t, currentUser]);

  // Update item stock if location changes
  useEffect(() => {
    const updateItemsStock = async () => {
      if (!formData.locationId || isLoading) return;
      const itemsData = await getItems(false);
      const itemsWithStock = await Promise.all(itemsData.map(async item => {
        const stock = await getStock(item.id, formData.locationId);
        return {
          ...item,
          quantity: stock.quantity || 0,
          sellPrice: Number((stock.sellPrice || 0).toFixed(2)),
          costPrice: Number((stock.costPrice || 0).toFixed(2))
        };
      }));
      setAvailableItems(itemsWithStock.filter(i => i.isActive));
    };
    updateItemsStock();
  }, [formData.locationId, isLoading]);

  // Derived Financials
  const stats = useMemo(() => {
    const subTotal = formData.items.reduce((sum, item) => sum + (parseFloat(item.total) || 0), 0);
    const grandTotal = Number((subTotal - (parseFloat(formData.discount) || 0) + (parseFloat(formData.tax) || 0)).toFixed(2));
    const paid = parseFloat(formData.paidAmount) || 0;

    let status = "OPEN";
    let remaining = 0;
    let change = 0;

    if (paid >= grandTotal && grandTotal > 0) {
      status = "PAID";
      change = paid - grandTotal;
      remaining = 0;
    } else if (paid > 0) {
      status = "PARTIAL";
      remaining = grandTotal - paid;
      change = 0;
    } else {
      status = "OPEN";
      remaining = grandTotal;
      change = 0;
    }

    return { subTotal, grandTotal, remaining, change, status };
  }, [formData.items, formData.discount, formData.tax, formData.paidAmount]);

  // Effect to handle Direct Cash Customer Locking
  useEffect(() => {
    if (formData.customerId === 'CASH') {
      setFormData(prev => ({
        ...prev,
        paidAmount: stats.grandTotal
      }));
    }
  }, [formData.customerId, stats.grandTotal]);

  const handleItemChange = (index, field, value) => {
    const newItems = [...formData.items];
    const item = { ...newItems[index] };

    if (field === 'itemId') {
      const selected = availableItems.find(i => i.id === value);
      if (selected) {
        item.itemId = value;
        item.name = selected.name;
        item.costPriceSnapshot = selected.costPrice || 0;
        item.maxStock = selected.quantity;

        // Auto-calculate Price Logic
        // If sellPrice is missing/zero, set to Cost * 1.10
        let effectivePrice = selected.sellPrice || 0;
        if (effectivePrice <= 0 && item.costPriceSnapshot > 0) {
          effectivePrice = Math.round(item.costPriceSnapshot * 1.10 * 100) / 100;
        }
        item.unitPrice = effectivePrice;
      }
    } else {
      item[field] = value;
    }

    // Recalculate Row
    const qty = Math.round(parseFloat(item.quantity || 0) * 1000) / 1000;
    const price = Math.round(parseFloat(item.unitPrice || 0) * 100) / 100;

    item.quantity = qty;
    item.unitPrice = price;
    item.total = Math.round(qty * price * 100) / 100;

    newItems[index] = item;
    setFormData(prev => ({ ...prev, items: newItems }));
  };

  const addItemRow = () => {
    setFormData(prev => ({
      ...prev,
      items: [...prev.items, { itemId: '', name: '', quantity: 1, unitPrice: 0, costPriceSnapshot: 0, total: 0 }]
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

    const validItems = formData.items.filter(item => item.itemId && parseFloat(item.quantity) > 0);
    if (validItems.length === 0) {
      setErrors([t('items.min_one_error')]);
      return;
    }

    if (parseFloat(formData.paidAmount) > stats.grandTotal) {
      setErrors([t('errors.paid_amount_exceeded')]);
      return;
    }

    setIsSubmitting(true);
    try {
      const saleData = {
        ...formData,
        items: validItems.map(i => ({
          ...i,
          quantity: parseFloat(i.quantity),
          unitPrice: parseFloat(i.unitPrice),
          total: parseFloat(i.total)
        })),
        invoiceDate: new Date(formData.invoiceDate).getTime(),
        subTotal: stats.subTotal,
        grandTotal: stats.grandTotal,
        paidAmount: parseFloat(formData.paidAmount) || 0,
        discount: parseFloat(formData.discount) || 0,
        tax: parseFloat(formData.tax) || 0,
        status: stats.status,
        userId: currentUser?.userId, // Track who made the sale
        assignedUserId: assignedUserId || currentUser?.userId // Who gets the money in their custody
      };

      const result = await addSale(saleData);

      if (result.success) {
        router.push('/dashboard');
      } else {
        setErrors(result.errors || [t('errors.process')]);
        setIsSubmitting(false);
      }
    } catch (error) {
      console.error("Submit Error:", error);
      setErrors([t('errors.unexpected')]);
      setIsSubmitting(false);
    }
  };

  if (isLoading) return (
    <div className="flex flex-col items-center justify-center min-h-100 text-muted-foreground">
      <Icons.RefreshCw className="w-10 h-10 animate-spin mb-4 text-primary" />
      <p>{t('errors.loading')}</p>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto pb-24" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Header Area */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-10">
        <div className="animate-fade-in">
          <div className="flex items-center gap-4 mb-3">
            <div className="w-14 h-14 bg-linear-to-tr from-primary to-purple-600 rounded-2xl flex items-center justify-center shadow-lg shadow-primary/20 rotate-3 group-hover:rotate-0 transition-transform">
              <Icons.Receipt className="text-white w-8 h-8" />
            </div>
            <div>
              <h1 className="text-4xl font-black text-foreground tracking-tight">{t('title')}</h1>
              <div className="flex items-center gap-2 text-muted-foreground mt-1">
                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                <p className="text-sm">{t('pos_active')}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-4 p-3 bg-secondary/30 dark:bg-white/5 backdrop-blur-md rounded-2xl border border-border/50 dark:border-white/10 shadow-lg animate-fade-in delay-100">
          <div className={`px-4 ${isRTL ? 'border-l' : 'border-r'} border-border/50 dark:border-white/10`}>
            <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">{t('location_label')}</label>
            <select
              className="bg-transparent text-foreground font-bold text-sm outline-none"
              value={formData.locationId}
              onChange={(e) => setFormData(prev => ({ ...prev, locationId: e.target.value }))}
            >
              {locations.map(loc => (
                <option key={loc.id} value={loc.id} className="bg-background dark:bg-gray-900 text-foreground">{loc.name}</option>
              ))}
            </select>
          </div>

          {currentUser?.role === 'admin' && (
            <div className={`px-4 ${isRTL ? 'border-l' : 'border-r'} border-border/50 dark:border-white/10 animate-fade-in`}>
              <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">{t('assigned_user_label')}</label>
              <select
                className="bg-transparent text-primary font-bold text-sm outline-none"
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
          <div className={`px-4 ${isRTL ? 'border-l' : 'border-r'} border-border/50 dark:border-white/10`}>
            <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">{t('date_label')}</label>
            <input
              type="date"
              className="bg-transparent text-foreground font-mono text-sm outline-none cursor-not-allowed opacity-70"
              value={formData.invoiceDate}
              readOnly
            />
          </div>
          <div className="px-4">
            <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">{t('invoice_number')}</label>
            <input
              type="text"
              className="bg-transparent text-foreground font-mono text-sm outline-none w-24 cursor-not-allowed opacity-70"
              value={formData.invoiceNumber}
              readOnly
            />
          </div>
        </div>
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

      {/* Quick Add Item Modal */}
      <QuickAddItemModal
        isOpen={isAddItemModalOpen}
        onClose={() => {
          setIsAddItemModalOpen(false);
          setActiveRowIndex(null);
        }}
        onSuccess={async (newItem) => {
          // 1. Refresh available items list
          const itemsData = await getItems(false);
          const stock = await getStock(newItem.id, formData.locationId);
          const freshNewItem = {
            ...newItem,
            quantity: stock.quantity || 0,
            sellPrice: Number((stock.sellPrice || 0).toFixed(2)),
            costPrice: Number((stock.costPrice || 0).toFixed(2))
          };

          setAvailableItems(prev => {
            const filtered = prev.filter(i => i.id !== newItem.id);
            return [...filtered, freshNewItem].filter(i => i.isActive);
          });

          // 2. Auto-select in the active row
          if (activeRowIndex !== null) {
            handleItemChange(activeRowIndex, 'itemId', newItem.id);
          }
        }}
      />

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Left Side: Body */}
        <div className="lg:col-span-3 space-y-6">
          {/* Customer Selection */}
          <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-4xl border border-border/50 dark:border-white/5 overflow-hidden relative">
            <div className={`absolute top-0 ${isRTL ? 'right-0' : 'left-0'} w-32 h-32 bg-primary/10 blur-3xl rounded-full ${isRTL ? '-mr-16' : '-ml-16'} -mt-16`}></div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-foreground flex items-center gap-3">
                <Icons.Users className="text-primary" />
                {t('customer.select')}
              </h2>
              <div className={`px-4 py-1.5 rounded-full text-[10px] font-black tracking-widest uppercase ${formData.customerId === 'CASH' ? 'bg-green-500/20 text-green-600 dark:text-green-400' : 'bg-blue-500/20 text-blue-600 dark:text-blue-400'}`}>
                {formData.customerId === 'CASH' ? t('customer.cash') : t('customer.registered')}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2">
                <CustomerSearchSelect
                  customers={customers}
                  value={formData.customerId}
                  onSelect={(customerId, customerName) => {
                    setFormData(prev => ({
                      ...prev,
                      customerId,
                      customerName
                    }));
                  }}
                  placeholder={t('customer.select')}
                  required
                />
              </div>

              <div className="bg-primary/5 rounded-xl border border-primary/20 p-4 flex flex-col justify-center">
                <span className="text-[10px] text-muted-foreground font-bold uppercase mb-1">{t('customer.printed_name')}</span>
                <input
                  type="text"
                  className="bg-transparent text-foreground font-bold outline-none"
                  value={formData.customerName}
                  onChange={(e) => setFormData(prev => ({ ...prev, customerName: e.target.value }))}
                />
              </div>
            </div>
          </div>

          {/* Items Grid */}
          <div className="bg-secondary/20 dark:bg-white/5 rounded-4xl border border-border/50 dark:border-white/5 overflow-hidden">
            <div className="p-8 border-b border-border/50 dark:border-white/5 flex items-center justify-between bg-background dark:bg-white/2">
              <h2 className="text-xl font-bold text-foreground flex items-center gap-3">
                <Icons.Package className="text-primary" />
                {t('items.title')}
              </h2>
              <button
                type="button"
                onClick={addItemRow}
                className="flex items-center gap-2 px-6 py-2.5 bg-primary/10 hover:bg-primary text-primary hover:text-white rounded-xl text-sm font-black transition-all active:scale-95 border border-primary/30"
              >
                <Icons.Plus className="w-5 h-5" />
                {t('items.add_line')}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className={`w-full ${isRTL ? 'text-right' : 'text-left'} border-collapse`}>
                <thead className="bg-secondary/50 dark:bg-white/5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                  <tr>
                    <th className="px-8 py-4">{t('items.column_item')}</th>
                    <th className="px-4 py-4 w-28 text-center">{t('items.column_qty')}</th>
                    <th className="px-4 py-4 w-32 text-center">{t('items.column_price')}</th>
                    <th className="px-4 py-4 w-32 text-center">{t('items.column_total')}</th>
                    <th className="px-4 py-4 w-20"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30 dark:divide-white/5">
                  {formData.items.map((item, index) => (
                    <tr key={index} className="group hover:bg-white/1 transition-colors">
                      <td className="px-8 py-5">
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
                        {item.itemId && (
                          <div className="text-[10px] text-muted-foreground mt-2 uppercase font-bold tracking-tighter flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-primary/40"></span>
                            {t('items.max_available', { qty: item.maxStock })}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-5">
                        <input
                          type="number"
                          step="any"
                          className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg px-3 py-2 text-center text-foreground font-mono font-bold focus:ring-1 focus:ring-primary outline-none"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                          min="0"
                        />
                      </td>
                      <td className="px-4 py-5">
                        <input
                          type="number"
                          step="any"
                          className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg px-3 py-2 text-center text-foreground font-mono font-bold focus:ring-1 focus:ring-primary outline-none"
                          value={item.unitPrice}
                          onChange={(e) => handleItemChange(index, 'unitPrice', e.target.value)}
                          min="0"
                        />
                      </td>
                      <td className="px-4 py-5 text-center font-mono font-black text-foreground">
                        {parseFloat(item.total).toLocaleString()}
                      </td>
                      <td className="px-4 py-5 text-center">
                        <button
                          type="button"
                          onClick={() => removeItemRow(index)}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-red-500/10 hover:text-red-500 transition-all opacity-0 group-hover:opacity-100"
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

          <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-4xl border border-border/10 dark:border-white/5">
            <label className={`text-sm font-bold text-muted-foreground ${isRTL ? 'mr-2' : 'ml-2'} mb-2 block uppercase`}>{t('notes.label')}</label>
            <textarea
              className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-xl px-4 py-4 text-foreground outline-none focus:border-primary transition-all min-h-20 resize-none"
              placeholder={t('notes.placeholder')}
              value={formData.notes}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
            ></textarea>
          </div>
        </div>

        {/* Right Side: Sidebar Checkout */}
        <div className="lg:col-span-1">
          <div className="sticky top-6 space-y-6">
            <div className="bg-secondary/20 dark:bg-white/5 p-8 rounded-[2.5rem] border border-primary/20 bg-linear-to-b from-primary/5 to-transparent shadow-xl relative overflow-hidden">
              <div className={`absolute -top-10 ${isRTL ? '-left-10' : '-right-10'} w-24 h-24 bg-primary/20 blur-2xl rounded-full`}></div>

              <div className="mb-8 text-center relative">
                <span className={`inline-block px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest mb-4 border ${stats.status === 'PAID' ? 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20' :
                  stats.status === 'PARTIAL' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' : 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20'
                  }`}>
                  {stats.status === 'PAID' ? t('status.paid') : stats.status === 'PARTIAL' ? t('status.partial') : t('status.unpaid')}
                </span>
                <div className="text-[10px] text-muted-foreground font-bold uppercase mb-1 tracking-tighter">{t('checkout.amount_due')}</div>
                <div className="text-5xl font-black text-foreground font-mono leading-none tracking-tight">
                  {stats.grandTotal.toLocaleString()}
                </div>
                <div className="text-[10px] text-primary/70 font-bold mt-2">{ct('currency_egp')}</div>
              </div>

              <div className="space-y-4 mb-10">
                <div className="flex justify-between items-center text-xs font-bold px-2">
                  <span className="text-muted-foreground">{t('checkout.subtotal')}</span>
                  <span className="text-foreground font-mono tracking-wider">{stats.subTotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center text-xs font-bold px-2">
                  <span className="text-muted-foreground">{t('checkout.discount')}</span>
                  <input
                    type="number"
                    step="any"
                    className="bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg px-3 py-1.5 w-24 text-center text-foreground font-mono focus:ring-1 focus:ring-primary outline-none"
                    value={formData.discount}
                    onChange={(e) => setFormData(prev => ({ ...prev, discount: e.target.value }))}
                  />
                </div>
                <div className="flex justify-between items-center text-xs font-bold px-2">
                  <span className="text-muted-foreground">{t('checkout.tax')}</span>
                  <input
                    type="number"
                    step="any"
                    className="bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg px-3 py-1.5 w-24 text-center text-foreground font-mono focus:ring-1 focus:ring-primary outline-none"
                    value={formData.tax}
                    onChange={(e) => setFormData(prev => ({ ...prev, tax: e.target.value }))}
                  />
                </div>
                <div className="h-px bg-border/50 dark:bg-white/10 my-4 shadow-sm"></div>

                <div className="space-y-3 pt-2">
                  <div className="flex justify-between items-center px-1">
                    <label className="text-sm font-black text-primary uppercase tracking-widest">{t('checkout.amount_paid')}</label>
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, paidAmount: stats.grandTotal }))}
                      className="text-[10px] font-black uppercase tracking-widest px-2 py-1 bg-primary/10 hover:bg-primary hover:text-white text-primary rounded-md transition-all active:scale-95 disabled:opacity-30 disabled:pointer-events-none"
                      disabled={formData.customerId === 'CASH'}
                    >
                      {t('checkout.pay_full')}
                    </button>
                  </div>
                  <div className="relative group">
                    <input
                      type="number"
                      step="any"
                      className={`w-full bg-background dark:bg-white/5 border-2 border-border dark:border-white/10 group-focus-within:border-primary group-focus-within:bg-primary/5 rounded-2xl px-6 py-5 text-3xl font-black text-foreground text-center font-mono transition-all outline-none ${formData.customerId === 'CASH' ? 'opacity-75 cursor-not-allowed bg-secondary/50 border-primary/20' : ''}`}
                      value={formData.paidAmount}
                      onChange={(e) => setFormData(prev => ({ ...prev, paidAmount: e.target.value }))}
                      placeholder="0"
                      readOnly={formData.customerId === 'CASH'}
                    />
                    <Icons.Wallet className={`absolute ${isRTL ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 text-primary/30 group-focus-within:text-primary transition-colors`} />
                  </div>
                </div>

                {stats.change > 0 && (
                  <div className="flex flex-col items-center p-4 bg-green-500/5 rounded-2xl border border-green-500/20 animate-fade-in">
                    <span className="text-[10px] text-green-600 dark:text-green-500/70 font-black uppercase mb-1">{t('checkout.change')}</span>
                    <span className="text-2xl font-black text-green-600 dark:text-green-400 font-mono tracking-tighter">{stats.change.toLocaleString()}</span>
                  </div>
                )}

                {stats.remaining > 0 && (
                  <div className="flex flex-col items-center p-4 bg-red-500/5 rounded-2xl border border-red-500/20 animate-fade-in">
                    <span className="text-[10px] text-red-600 dark:text-red-500/70 font-black uppercase mb-1">{t('checkout.debt')}</span>
                    <span className="text-2xl font-black text-red-600 dark:text-red-400 font-mono tracking-tighter">{stats.remaining.toLocaleString()}</span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-primary hover:bg-primary/90 text-white py-6 rounded-2xl font-black text-xl shadow-lg shadow-primary/30 flex items-center justify-center gap-4 transition-all hover:scale-[1.02] active:scale-95 disabled:grayscale disabled:opacity-50"
              >
                {isSubmitting ? (
                  <Icons.RefreshCw className="w-7 h-7 animate-spin" />
                ) : (
                  <>
                    <Icons.Check className="w-8 h-8" />
                    {t('checkout.submit')}
                  </>
                )}
              </button>

              <p className="text-[10px] text-muted-foreground text-center mt-6 font-bold leading-relaxed px-4">
                {t('checkout.disclaimer')}
              </p>
            </div>

            {/* Quick Tips */}
            <div className="bg-secondary/30 dark:bg-white/5 rounded-3xl p-6 border border-border/50 dark:border-white/10 hidden lg:block">
              <h4 className="text-xs font-bold text-foreground mb-4 flex items-center gap-2">
                <Icons.Home className="w-4 h-4 text-primary" />
                {t('quick_review.title')}
              </h4>
              <ul className="space-y-3">
                <li className={`flex items-start gap-2 text-[10px] text-muted-foreground leading-relaxed font-bold`}>
                  <span className="text-primary">•</span> {t('quick_review.tip1')}
                </li>
                <li className={`flex items-start gap-2 text-[10px] text-muted-foreground leading-relaxed font-bold`}>
                  <span className="text-primary">•</span> {t('quick_review.tip2')}
                </li>
                <li className={`flex items-start gap-2 text-[10px] text-muted-foreground leading-relaxed font-bold`}>
                  <span className="text-primary">•</span> {t('quick_review.tip3')}
                </li>
              </ul>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
