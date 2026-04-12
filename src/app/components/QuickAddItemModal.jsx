'use client';

import { useState, useEffect } from 'react';
import Icons from '@/components/Icons';
import { addItem } from "@/app/core/services/item.service";
import { getCategories, getOrCreateCategoryByName } from "@/app/core/services/category.service";
import { getLocations, getDefaultLocationId } from "@/app/core/services/location.service";
import { useTranslations, useLocale } from 'next-intl';
import { ITEM_UNITS } from '@/app/core/constants/units';
import ProtectedAction from '@/components/ProtectedAction';
import { useUser } from '@/app/contexts/UserContext';

export default function QuickAddItemModal({ isOpen, onClose, onSuccess }) {
  const t = useTranslations('AddItem');
  const commonT = useTranslations('Common');
  const locale = useLocale();
  const isRTL = locale === 'ar';
  const { can } = useUser();

  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category: '',
    locationId: 'default',
    costPrice: '',
    sellPrice: '',
    quantity: '0',
    minQuantity: '0',
    unit: 'pcs',
    isActive: true
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState([]);
  const [categories, setCategories] = useState([]);
  const [locations, setLocations] = useState([]);

  useEffect(() => {
    if (!isOpen) return;

    const loadInitialData = async () => {
      try {
        const [cats, locs, defaultLocId] = await Promise.all([
          getCategories(),
          getLocations(),
          getDefaultLocationId()
        ]);
        setCategories(cats);
        setLocations(locs);

        let initialLocId = 'default';
        if (defaultLocId && locs.find(l => l.id === defaultLocId)) {
          initialLocId = defaultLocId;
        } else if (locs.length > 0) {
          initialLocId = locs[0].id;
        }

        setFormData(prev => ({ ...prev, locationId: initialLocId }));
      } catch (err) {
        console.error("QuickAdd Setup failed", err);
      }
    };
    loadInitialData();
  }, [isOpen]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  // Debounce logic for costPrice to auto-calculate sellPrice (same as AddItem.jsx)
  useEffect(() => {
    if (!formData.costPrice || parseFloat(formData.costPrice) <= 0) return;

    const timer = setTimeout(() => {
      const cost = parseFloat(formData.costPrice) || 0;
      if (cost > 0 && (!formData.sellPrice || parseFloat(formData.sellPrice) <= 0)) {
        setFormData(prev => ({
          ...prev,
          sellPrice: Math.round(cost * 1.15 * 100) / 100
        }));
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [formData.costPrice]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors([]);
    setIsSubmitting(true);

    try {
      let categoryId = '';
      if (formData.category && formData.category.trim() !== '') {
        const categoryObj = await getOrCreateCategoryByName(formData.category);
        if (categoryObj) categoryId = categoryObj.id;
      }

      const itemData = {
        name: formData.name.trim(),
        sku: formData.sku.trim(),
        description: formData.description?.trim() || "",
        categoryId: categoryId,
        locationId: formData.locationId,
        costPrice: parseFloat(formData.costPrice) || 0,
        sellPrice: parseFloat(formData.sellPrice) || 0,
        quantity: parseFloat(formData.quantity) || 0,
        minQuantity: parseFloat(formData.minQuantity) || 0,
        unit: formData.unit,
        isActive: formData.isActive
      };

      const result = await addItem(itemData);

      if (!result.success) {
        setErrors(result.errors);
        setIsSubmitting(false);
        return;
      }

      // Success! Pass the new item back and close
      if (onSuccess) {
        onSuccess(result.data);
      }
      resetForm();
      onClose();
    } catch (error) {
      console.error('QuickAdd failed:', error);
      setErrors([t('errors.unexpected_error')]);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      sku: '',
      category: '',
      locationId: locations.length > 0 ? locations[0].id : 'default',
      costPrice: '',
      sellPrice: '',
      quantity: '0',
      minQuantity: '0',
      unit: 'pcs',
      isActive: true
    });
    setErrors([]);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="bg-background dark:bg-gray-900 w-full max-w-2xl rounded-3xl shadow-2xl border border-border/50 dark:border-white/10 overflow-hidden animate-slide-up">
        {/* Header */}
        <div className="p-6 border-b border-border/50 dark:border-white/5 flex items-center justify-between bg-secondary/30 dark:bg-white/2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary/20 rounded-xl flex items-center justify-center text-primary">
              <Icons.Plus className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-black text-foreground">{t('title')}</h3>
              <p className="text-xs text-muted-foreground">{t('subtitle')}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-muted dark:hover:bg-white/10 rounded-full transition-colors">
            <Icons.X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-6 max-h-[75vh] overflow-y-auto custom-scrollbar">
          {errors.length > 0 && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-4">
              <ul className="list-disc list-inside space-y-1">
                {errors.map((error, idx) => (
                  <li key={idx} className="text-sm text-red-500 font-bold">{error}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label className="text-xs font-black uppercase text-muted-foreground mb-2 block">{t('form.name_label')}</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className="w-full bg-secondary/20 dark:bg-black/40 border border-border/50 dark:border-white/5 rounded-xl px-4 py-3 text-foreground outline-none focus:border-primary transition-all"
                required
              />
            </div>

            <div>
              <label className="text-xs font-black uppercase text-muted-foreground mb-2 block">{t('form.sku_label')}</label>
              <input
                type="text"
                name="sku"
                value={formData.sku}
                onChange={handleChange}
                className="w-full bg-secondary/20 dark:bg-black/40 border border-border/50 dark:border-white/5 rounded-xl px-4 py-3 text-foreground font-mono outline-none focus:border-primary transition-all"
              />
            </div>

            <div>
              <label className="text-xs font-black uppercase text-muted-foreground mb-2 block">{t('form.category_label')}</label>
              <input
                list="modal-categories"
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="w-full bg-secondary/20 dark:bg-black/40 border border-border/50 dark:border-white/5 rounded-xl px-4 py-3 text-foreground outline-none focus:border-primary transition-all"
              />
              <datalist id="modal-categories">
                {categories.map(c => <option key={c.id} value={c.name} />)}
              </datalist>
            </div>

            <div>
              <label className="text-xs font-black uppercase text-muted-foreground mb-2 block">{t('form.location_label')}</label>
              <select
                name="locationId"
                value={formData.locationId}
                onChange={handleChange}
                className="w-full bg-secondary/20 dark:bg-black/40 border border-border/50 dark:border-white/5 rounded-xl px-4 py-3 text-foreground outline-none focus:border-primary transition-all appearance-none"
                required
              >
                {locations.map(loc => (
                  <option key={loc.id} value={loc.id}>{loc.name}</option>
                ))}
              </select>
            </div>

            <ProtectedAction resource="items" action="view_cost">
              <div className="p-4 bg-primary/5 rounded-2xl border border-primary/10">
                <label className="text-xs font-black uppercase text-primary mb-2 block">{t('form.cost_price_label')}</label>
                <input
                  type="number"
                  name="costPrice"
                  step="any"
                  value={formData.costPrice}
                  onChange={handleChange}
                  className="bg-transparent text-xl font-black text-foreground outline-none w-full font-mono"
                  placeholder="0.00"
                  disabled={!can('items', 'edit_cost')}
                />
              </div>
            </ProtectedAction>

            <div className="p-4 bg-green-500/5 rounded-2xl border border-green-500/10">
              <label className="text-xs font-black uppercase text-green-600 dark:text-green-500 mb-2 block">{t('form.sell_price_label')}</label>
              <input
                type="number"
                name="sellPrice"
                step="any"
                value={formData.sellPrice}
                onChange={handleChange}
                className="bg-transparent text-xl font-black text-foreground outline-none w-full font-mono"
                placeholder="0.00"
              />
            </div>

            <div>
              <label className="text-xs font-black uppercase text-muted-foreground mb-2 block">{t('form.quantity_label')}</label>
              <input
                type="number"
                name="quantity"
                value={formData.quantity}
                onChange={handleChange}
                className="w-full bg-secondary/20 dark:bg-black/40 border border-border/50 dark:border-white/5 rounded-xl px-4 py-3 text-foreground font-mono outline-none focus:border-primary transition-all"
              />
            </div>

            <div>
              <label className="text-xs font-black uppercase text-muted-foreground mb-2 block">{t('form.unit_label')}</label>
              <select
                name="unit"
                value={formData.unit}
                onChange={handleChange}
                className="w-full bg-secondary/20 dark:bg-black/40 border border-border/50 dark:border-white/5 rounded-xl px-4 py-3 text-foreground outline-none focus:border-primary transition-all appearance-none"
                required
              >
                {ITEM_UNITS.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {t(unit.label)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </form>

        {/* Footer Actions */}
        <div className="p-6 border-t border-border/50 dark:border-white/5 flex gap-4 bg-secondary/10">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-6 py-3 rounded-xl hover:bg-muted dark:hover:bg-white/5 text-muted-foreground font-bold transition-all"
          >
            {commonT('cancel')}
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="flex-[2] bg-primary hover:bg-primary/90 text-white py-3 rounded-xl font-black shadow-lg shadow-primary/20 flex items-center justify-center gap-2 transition-all active:scale-95 disabled:grayscale"
          >
            {isSubmitting ? <Icons.RefreshCw className="w-5 h-5 animate-spin" /> : <Icons.Check className="w-5 h-5" />}
            {t('actions.save')}
          </button>
        </div>
      </div>
    </div>
  );
}
