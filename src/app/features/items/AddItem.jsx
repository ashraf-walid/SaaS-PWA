'use client';

import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import { addItem } from "@/app/core/services/item.service";
import { getCategories, getOrCreateCategoryByName } from "@/app/core/services/category.service";
import { getLocations } from "@/app/core/services/location.service";
import { useEffect } from 'react';

export default function AddItem() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category: '',
    locationId: 'default',
    costPrice: '',
    sellPrice: '',
    quantity: '',
    minQuantity: '',
    unit: 'pcs',
    isActive: true
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState([]);
  const [categories, setCategories] = useState([]);
  const [locations, setLocations] = useState([]);

  useEffect(() => {
    const loadInitialData = async () => {
      const [cats, locs] = await Promise.all([
        getCategories(),
        getLocations()
      ]);
      setCategories(cats);
      setLocations(locs);
      if (locs.length > 0) {
        setFormData(prev => ({ ...prev, locationId: locs[0].id }));
      }
    };
    loadInitialData();
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => {
      const newState = {
        ...prev,
        [name]: type === 'checkbox' ? checked : value
      };

      // Auto-calculate sellPrice (Cost + 10%) if costPrice is entered and sellPrice is empty/zero
      if (name === 'costPrice') {
        const cost = parseFloat(value) || 0;
        const currentSell = parseFloat(prev.sellPrice) || 0;

        if (cost > 0 && currentSell <= 0) {
          newState.sellPrice = Math.round(cost * 1.10 * 100) / 100;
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
        sellPrice: parseFloat(formData.sellPrice) || 0,
        quantity: parseFloat(formData.quantity) || 0,
        minQuantity: parseFloat(formData.minQuantity) || 0,
        unit: formData.unit,
        isActive: formData.isActive
      };

      console.log('Original formData:', formData);
      console.log('Transformed itemData:', itemData);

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
        sellPrice: '',
        quantity: '',
        minQuantity: '',
        unit: 'pcs',
        isActive: true
      });

      // Navigate to items list after a brief delay (so user sees success)
      setTimeout(() => {
        router.push('/items');
      }, 500);

    } catch (error) {
      console.error('Unexpected error:', error);
      setErrors(['حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.']);
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    setFormData({
      name: '',
      sku: '',
      categoryId: '',
      costPrice: '',
      sellPrice: '',
      quantity: '',
      minQuantity: '',
      unit: 'pcs',
      isActive: true
    });
  };

  return (
    <div className="max-w-4xl mx-auto" dir="rtl">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-primary/20 rounded-lg flex items-center justify-center">
            <Icons.Package className="text-primary" />
          </div>
          <h1 className="text-3xl font-bold text-foreground">إضافة صنف جديد</h1>
        </div>
        <p className="text-muted-foreground mr-13">أدخل بيانات الصنف الجديد في النموذج أدناه</p>
      </div>

      {/* Error Display */}
      {errors.length > 0 && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-6">
          <div className="flex items-start gap-3">
            <span className="text-2xl">⚠️</span>
            <div className="flex-1">
              <h3 className="font-bold text-red-400 mb-2">يوجد أخطاء في النموذج</h3>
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
            المعلومات الأساسية
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2">
              <label className="label-text">اسم الصنف *</label>
              <div className="relative">
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder=""
                  className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all pr-10"
                  required
                />
                <Icons.Package className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              </div>
            </div>

            <div>
              <label className="label-text">رمز الصنف (SKU)</label>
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
              <label className="text-sm font-medium text-muted-foreground mr-1">الفئة</label>
              <div className="relative">
                <input
                  list="categories-list"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  placeholder="اختر أو اكتب فئة جديدة"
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
              <label className="text-sm font-medium text-muted-foreground mr-1">وصف الصنف</label>
              <textarea
                name="description"
                value={formData.description || ''}
                onChange={handleChange}
                rows="3"
                placeholder="وصف مختصر للمنتج..."
                className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all resize-none"
              />
            </div>
          </div>
        </div>

        {/* Pricing */}
        <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-xl p-6 transition-colors">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-foreground">
            <span className="w-1 h-6 bg-primary rounded-full"></span>
            التسعير
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="label-text">سعر التكلفة</label>
              <div className="relative">
                <input
                  type="number"
                  name="costPrice"
                  value={formData.costPrice}
                  onChange={handleChange}
                  placeholder="0.00"
                  step="1"
                  min="0"
                  className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all pl-16 pr-4 font-mono"
                />
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">EGP</span>
              </div>
            </div>

            <div>
              <label className="label-text">سعر البيع</label>
              <div className="relative">
                <input
                  type="number"
                  name="sellPrice"
                  value={formData.sellPrice}
                  onChange={handleChange}
                  placeholder="0.00"
                  step="1"
                  min="0"
                  className="w-full bg-background dark:bg-white/5 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all pl-16 pr-4 font-mono"
                />
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">EGP</span>
              </div>
            </div>
          </div>
        </div>

        {/* Inventory */}
        <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-xl p-6 transition-colors">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-foreground">
            <span className="w-1 h-6 bg-primary rounded-full"></span>
            المخزون
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
            <div>
              <label className="label-text">مكان التخزين (الموقع)</label>
              <select
                name="locationId"
                value={formData.locationId}
                onChange={handleChange}
                className="w-full bg-background dark:bg-gray-900 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground dark:text-white focus:border-primary outline-none transition-all"
              >
                {locations.map(loc => (
                  <option key={loc.id} value={loc.id} className="bg-background dark:bg-gray-900">{loc.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label className="label-text">الكمية الحالية</label>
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
              <label className="label-text">الحد الأدنى</label>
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
              <label className="label-text">الوحدة *</label>
              <select
                name="unit"
                value={formData.unit}
                onChange={handleChange}
                className="w-full bg-background dark:bg-gray-900 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary outline-none transition-all"
                required
              >
                <option value="pcs" className="bg-background dark:bg-gray-900">قطعة</option>
                <option value="kg" className="bg-background dark:bg-gray-900">كيلوجرام</option>
                <option value="carton" className="bg-background dark:bg-gray-900">كرتونة</option>
                <option value="meter" className="bg-background dark:bg-gray-900">متر</option>
                <option value="can" className="bg-background dark:bg-gray-900">علبة</option>
                <option value="liter" className="bg-background dark:bg-gray-900">لتر</option>
                <option value="both" className="bg-background dark:bg-gray-900">طقم</option>
              </select>
            </div>
          </div>
        </div>

        {/* Status */}
        <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-xl p-6 transition-colors">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-foreground">
            <span className="w-1 h-6 bg-primary rounded-full"></span>
            الحالة
          </h2>

          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-foreground">الصنف نشط</p>
              <p className="text-sm text-muted-foreground">يمكن استخدام هذا الصنف في العمليات</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                name="isActive"
                checked={formData.isActive}
                onChange={handleChange}
                className="sr-only peer"
              />
              <div className="w-14 h-7 bg-gray-300 dark:bg-gray-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:start-1 after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-primary"></div>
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
            إلغاء
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-8 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-bold transition-all shadow-lg shadow-primary/25 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Icons.RefreshCw className="w-5 h-5 animate-spin" />
                جاري الحفظ...
              </>
            ) : (
              <>
                <Icons.Check className="w-5 h-5" />
                حفظ الصنف
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
