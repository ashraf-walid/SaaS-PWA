# دليل إصلاح مشكلة OFFLINE_CACHE ID

## 🐛 المشكلة

عند فتح صفحة ديناميكية بدون إنترنت (مثل `/ar/items/123`)، Service Worker يقدم Shell بعنوان `/ar/items/OFFLINE_CACHE`.

Next.js يقرأ الـ params ويعيد `id = "OFFLINE_CACHE"` بدلاً من `123`.

النتيجة: الصفحة لا تعرض البيانات لأن المكون يبحث عن `OFFLINE_CACHE` في IndexedDB بدلاً من `123`.

---

## ✅ الحل

استخدام دالة `getRealIdFromUrl` من `@/app/utils/offlineId` لاستخراج الـ ID الحقيقي من `window.location.pathname`.

---

## 📝 كيفية التحديث

### قبل:
```javascript
import { useParams } from 'next/navigation';

export default function ItemDetailsPage({ params }) {
    const paramsValues = use(params);
    const clientParams = useParams();
    const id = (paramsValues?.id === 'OFFLINE_CACHE' || !paramsValues?.id)
        ? (clientParams?.id || paramsValues?.id)
        : paramsValues.id;
    
    // ... rest of code
}
```

### بعد:
```javascript
import { getRealIdFromUrl, ID_PATTERNS } from '@/app/utils/offlineId';

export default function ItemDetailsPage({ params }) {
    const paramsValues = use(params);
    const id = getRealIdFromUrl(paramsValues, ID_PATTERNS.items);
    
    // ... rest of code
}
```

---

## 🗂️ الصفحات التي تحتاج تحديث

### ✅ تم التحديث:
- `src/app/[locale]/items/[id]/page.jsx`
- `src/app/[locale]/customers/[id]/page.jsx`
- `src/app/[locale]/dashboard/sales/[id]/page.jsx`

### ⏳ تحتاج تحديث:
- `src/app/[locale]/items/[id]/edit/page.jsx`
- `src/app/[locale]/customers/[id]/edit/page.jsx`
- `src/app/[locale]/suppliers/[id]/page.jsx`
- `src/app/[locale]/suppliers/[id]/edit/page.jsx`
- `src/app/[locale]/locations/[id]/inventory/page.jsx`
- `src/app/[locale]/dashboard/purchases/[id]/page.jsx`
- `src/app/[locale]/dashboard/sales/return/[id]/page.jsx`
- `src/app/[locale]/dashboard/purchases/return/[id]/page.jsx`
- `src/app/[locale]/dashboard/customers/[id]/payment/page.jsx`
- `src/app/[locale]/dashboard/suppliers/[id]/payment/page.jsx`

---

## 🔧 الأنماط المتاحة (ID_PATTERNS)

```javascript
export const ID_PATTERNS = {
    customers: /\/customers\/([^/]+)/,
    items: /\/items\/([^/]+)/,
    suppliers: /\/suppliers\/([^/]+)/,
    locations: /\/locations\/([^/]+)/,
    sales: /\/sales\/([^/]+)/,
    purchases: /\/purchases\/([^/]+)/,
};
```

---

## 📋 خطوات التحديث لكل صفحة

1. **أضف الـ import:**
```javascript
import { getRealIdFromUrl, ID_PATTERNS } from '@/app/utils/offlineId';
```

2. **احذف import useParams:**
```javascript
// احذف هذا السطر
import { useParams } from 'next/navigation';
```

3. **استبدل كود استخراج الـ ID:**
```javascript
// قبل
const paramsValues = use(params);
const clientParams = useParams();
const id = (paramsValues?.id === 'OFFLINE_CACHE' || !paramsValues?.id)
    ? (clientParams?.id || paramsValues?.id)
    : paramsValues.id;

// بعد
const paramsValues = use(params);
const id = getRealIdFromUrl(paramsValues, ID_PATTERNS.items); // استخدم النمط المناسب
```

4. **اختر النمط المناسب:**
- للعملاء: `ID_PATTERNS.customers`
- للأصناف: `ID_PATTERNS.items`
- للموردين: `ID_PATTERNS.suppliers`
- للمخازن: `ID_PATTERNS.locations`
- للمبيعات: `ID_PATTERNS.sales`
- للمشتريات: `ID_PATTERNS.purchases`

---

## 🧪 الاختبار

بعد التحديث:

1. افتح الصفحة بدون إنترنت
2. تحقق من Console - يجب أن ترى الـ ID الحقيقي
3. تحقق من عرض البيانات الصحيحة

---

## ⚠️ ملاحظات مهمة

1. **لا تنسَ حذف `useParams`** - لم يعد مطلوباً
2. **استخدم النمط الصحيح** - كل صفحة لها نمط مختلف
3. **اختبر بدون إنترنت** - تأكد من عمل الصفحة

---

## 🚀 سكريبت تحديث سريع

يمكنك استخدام Find & Replace في IDE:

**Find:**
```
const clientParams = useParams\(\);
    const id = \(paramsValues\?\.id === 'OFFLINE_CACHE' \|\| !paramsValues\?\.id\)
        \? \(clientParams\?\.id \|\| paramsValues\?\.id\)
        : paramsValues\.id;
```

**Replace:**
```
const id = getRealIdFromUrl(paramsValues, ID_PATTERNS.PATTERN_NAME);
```

ثم استبدل `PATTERN_NAME` بالنمط المناسب لكل صفحة.
