'use client';

import { useState, useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';
import { getSetting } from '@/app/core/services/settings.service';
import Icons from '@/components/Icons';
import { addItem } from "@/app/core/services/item.service";
import ItemSchema from "@/app/core/schemas/item.schema";
import { getCategories, getOrCreateCategoryByName } from "@/app/core/services/category.service";
import { getLocations, getDefaultLocationId } from "@/app/core/services/location.service";
import { useTranslations, useLocale } from 'next-intl';
import { ITEM_UNITS } from '@/app/core/constants/units';
import ProtectedAction from '@/components/ProtectedAction';
import { useUser } from '@/app/contexts/UserContext';

export default function AddItem() {
  const { can } = useUser();
  const router = useRouter();
  const t = useTranslations('AddItem');
  const commonT = useTranslations('Common');
  const locale = useLocale();
  const isRTL = locale === 'ar';

  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category: '',
    locationId: 'default',
    costPrice: '',
    profitMargin: ItemSchema.profitMargin,
    sellPrice: '',
    quantity: '',
    minQuantity: '',
    unit: ItemSchema.unit,
    isActive: ItemSchema.isActive
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState([]);
  const [categories, setCategories] = useState([]);
  const [locations, setLocations] = useState([]);

  useEffect(() => {
    const loadInitialData = async () => {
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
    };
    
    const loadSettings = async () => {
      const margin = await getSetting('defaultProfitMargin', ItemSchema.profitMargin);
      setFormData(prev => ({ ...prev, profitMargin: margin }));
    };

    loadInitialData();
    loadSettings();
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const finalValue = type === 'checkbox' ? checked : value;
    
    setFormData(prev => {
      const newState = {
        ...prev,
        [name]: finalValue
      };

      // Bidirectional Pricing Logic
      if (name === 'costPrice' || name === 'profitMargin') {
        const cost = parseFloat(name === 'costPrice' ? finalValue : prev.costPrice) || 0;
        const margin = parseFloat(name === 'profitMargin' ? finalValue : prev.profitMargin) || 0;
        
        if (cost > 0) {
          newState.sellPrice = Math.round(cost * (1 + margin / 100) * 100) / 100;
        }
      } else if (name === 'sellPrice') {
        const sell = parseFloat(finalValue) || 0;
        const cost = parseFloat(prev.costPrice) || 0;
        
        if (cost > 0 && sell > 0) {
          newState.profitMargin = Math.round(((sell / cost) - 1) * 100 * 100) / 100;
        }
      }

      return newState;
    });
  };



  const handleSubmit = async (e) => {
    e.preventDefault(); // ✅ Prevent page refresh
    setErrors([]); // Clear previous errors
    setIsSubmitting(true); // Show loading state

    try {
      // ✅ Handle Category (Get ID for the name if provided)
      let categoryId = '';
      if (formData.category && formData.category.trim() !== '') {
        const categoryObj = await getOrCreateCategoryByName(formData.category);
        if (categoryObj) {
          categoryId = categoryObj.id;
        }
      }

      // ✅ Transform form data to proper types
      const itemData = {
        name: formData.name.trim(),
        sku: formData.sku.trim(),
        description: formData.description?.trim() || "",
        categoryId: categoryId, // Using the resolved ID
        locationId: formData.locationId,
        costPrice: parseFloat(formData.costPrice) || 0,
        profitMargin: parseFloat(formData.profitMargin) || 0,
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

      console.log('✅ Item added successfully:', result.data);

      // Reset form
      setFormData({
        name: '',
        sku: '',
        category: '',
        locationId: locations.length > 0 ? locations[0].id : 'default',
        costPrice: '',
        profitMargin: await getSetting('defaultProfitMargin', ItemSchema.profitMargin),
        sellPrice: '',
        quantity: '',
        minQuantity: '',
        unit: ItemSchema.unit,
        isActive: ItemSchema.isActive
      });

      // Navigate to items list after a brief delay (so user sees success)
      setTimeout(() => {
        router.push('/items');
      }, 500);

    } catch (error) {
      console.error('Unexpected error:', error);
      setErrors([t('errors.unexpected_error')]);
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    setFormData({
      name: '',
      sku: '',
      category: '',
      costPrice: '',
      sellPrice: '',
      quantity: '',
      minQuantity: '',
      unit: 'pcs',
      isActive: true
    });
  };

  return (
    <div className="max-w-4xl mx-auto" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-primary/20 rounded-lg flex items-center justify-center">
            <Icons.Package className="text-primary" />
          </div>
          <h1 className="text-3xl font-bold text-foreground">{t('title')}</h1>
        </div>
        <p className={`text-muted-foreground ${isRTL ? 'mr-13' : 'ml-13'}`}>{t('subtitle')}</p>
      </div>

      {/* Error Display */}
      {errors.length > 0 && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-6">
          <div className="flex items-start gap-3">
            <span className="text-2xl">⚠️</span>
            <div className="flex-1">
              <h3 className="font-bold text-red-400 mb-2">{t('errors.title')}</h3>
              <ul className="list-disc list-inside space-y-1">
                {errors.map((error, index) => (
                  <li key={index} className="text-sm text-red-300">{error}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Information */}
        <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-xl p-6 transition-colors">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-foreground">
            <span className="w-1 h-6 bg-primary rounded-full"></span>
            {t('sections.basic_info')}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2">
              <label className="label-text">{t('form.name_label')}</label>
              <div className="relative">
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder=""
                  className={`w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all ${isRTL ? 'pr-10' : 'pl-10'}`}
                  required
                />
                <Icons.Package className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-muted-foreground`} />
              </div>
            </div>

            <div>
              <label className="label-text">{t('form.sku_label')}</label>
              <input
                type="text"
                name="sku"
                value={formData.sku}
                onChange={handleChange}
                placeholder=""
                className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-mono"
              />
            </div>

            <div className="space-y-2">
              <label className={`text-sm font-medium text-muted-foreground ${isRTL ? 'mr-1' : 'ml-1'}`}>{t('form.category_label')}</label>
              <div className="relative">
                <input
                  list="categories-list"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  placeholder={t('form.category_placeholder')}
                  className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                />
                <datalist id="categories-list">
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.name} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="md:col-span-2 space-y-2">
              <label className={`text-sm font-medium text-muted-foreground ${isRTL ? 'mr-1' : 'ml-1'}`}>{t('form.description_label')}</label>
              <textarea
                name="description"
                value={formData.description || ''}
                onChange={handleChange}
                rows="3"
                placeholder={t('form.description_placeholder')}
                className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all resize-none"
              />
            </div>
          </div>
        </div>

        {/* Pricing */}
        <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-xl p-6 transition-colors">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-foreground">
            <span className="w-1 h-6 bg-primary rounded-full"></span>
            {t('sections.pricing')}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <ProtectedAction resource="items" action="view_cost">
              <div>
                <label className="label-text">{t('form.cost_price_label')}</label>
                <div className="relative">
                  <input
                    type="number"
                    name="costPrice"
                    value={formData.costPrice}
                    onChange={handleChange}
                    placeholder="0.00"
                    step="0.5"
                    min="0"
                    className={`w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-mono ${isRTL ? 'pl-16 pr-4' : 'pr-16 pl-4'}`}
                    disabled={!can('items', 'edit_cost')}
                  />
                  <span className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-muted-foreground text-sm`}>{commonT('currency_egp')}</span>
                </div>
              </div>
            </ProtectedAction>

            <div>
              <label className="label-text">{t('form.sell_price_label')}</label>
              <div className="relative">
                <input
                  type="number"
                  name="sellPrice"
                  value={formData.sellPrice}
                  onChange={handleChange}
                  placeholder="0.00"
                  step="0.5"
                  min="0"
                  className={`w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-mono ${isRTL ? 'pl-16 pr-4' : 'pr-16 pl-4'}`}
                />
                <span className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-muted-foreground text-sm`}>{commonT('currency_egp')}</span>
              </div>
            </div>

            <ProtectedAction resource="items" action="view_cost">
              <div>
                <label className="label-text">{t('form.profit_margin_label') || "هامش الربح %"}</label>
                <div className="relative">
                  <input
                    type="number"
                    name="profitMargin"
                    value={formData.profitMargin}
                    onChange={handleChange}
                    placeholder="15"
                    step="0.1"
                    className={`w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-mono ${isRTL ? 'pl-8 pr-4' : 'pr-8 pl-4'}`}
                    disabled={!can('items', 'edit_cost')}
                  />
                  <span className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-muted-foreground text-sm opacity-60`}>%</span>
                </div>
              </div>
            </ProtectedAction>
          </div>
        </div>

        {/* Inventory */}
        <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-xl p-6 transition-colors">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-foreground">
            <span className="w-1 h-6 bg-primary rounded-full"></span>
            {t('sections.inventory')}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
            <div>
              <label className="label-text">{t('form.location_label')}</label>
              <select
                name="locationId"
                value={formData.locationId}
                onChange={handleChange}
                className="w-full bg-background dark:bg-gray-900 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground dark:text-white focus:border-primary outline-none transition-all"
                required
              >
                {locations.map(loc => (
                  <option key={loc.id} value={loc.id} className="bg-background dark:bg-gray-900">{loc.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label className="label-text">{t('form.quantity_label')}</label>
              <input
                type="number"
                name="quantity"
                value={formData.quantity}
                onChange={handleChange}
                placeholder="0"
                min="0"
                className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-mono"
              />
            </div>

            <div>
              <label className="label-text">{t('form.min_quantity_label')}</label>
              <input
                type="number"
                name="minQuantity"
                value={formData.minQuantity}
                onChange={handleChange}
                placeholder="0"
                min="0"
                className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-mono"
              />
            </div>

            <div>
              <label className="label-text">{t('form.unit_label')}</label>
              <select
                name="unit"
                value={formData.unit}
                onChange={handleChange}
                className="w-full bg-background dark:bg-gray-900 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary outline-none transition-all"
                required
              >
                {ITEM_UNITS.map((unit) => (
                  <option key={unit.value} value={unit.value} className="bg-background dark:bg-gray-900">
                    {t(unit.label)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Status */}
        <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-xl p-6 transition-colors">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-foreground">
            <span className="w-1 h-6 bg-primary rounded-full"></span>
            {t('sections.status')}
          </h2>

          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-foreground">{t('form.status_active')}</p>
              <p className="text-sm text-muted-foreground">{t('form.status_description')}</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                name="isActive"
                checked={formData.isActive}
                onChange={handleChange}
                className="sr-only peer"
              />
              <div className={`w-14 h-7 bg-gray-300 dark:bg-gray-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-primary ${isRTL ? 'peer-checked:after:-translate-x-full after:right-1' : 'peer-checked:after:translate-x-full after:left-1'}`}></div>
            </label>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-4 justify-end pt-4">
          <button
            type="button"
            onClick={handleCancel}
            disabled={isSubmitting}
            className="px-6 py-3 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {t('actions.cancel')}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-8 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-bold transition-all shadow-lg shadow-primary/25 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Icons.RefreshCw className="w-5 h-5 animate-spin" />
                {t('actions.saving')}
              </>
            ) : (
              <>
                <Icons.Check className="w-5 h-5" />
                {t('actions.save')}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
