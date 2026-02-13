# معمارية العمل بدون إنترنت (Offline Architecture)

## 📋 نظرة عامة

التطبيق مصمم للعمل بالكامل بدون إنترنت بعد التسجيل الأول. يعتمد النظام على ثلاث تقنيات رئيسية:

1. **Service Worker** - لتخزين الصفحات والأصول الثابتة
2. **IndexedDB** - لتخزين البيانات التشغيلية
3. **Dynamic Shells** - لدعم الصفحات الديناميكية

---

## 🔄 كيف يعمل النظام

### المرحلة 1: التسجيل الأول (مع إنترنت)

```
المستخدم يفتح التطبيق لأول مرة
         ↓
يدخل بيانات التسجيل
         ↓
يتم حفظ البيانات في IndexedDB
         ↓
يبدأ نظام التخزين المؤقت (Precaching)
         ↓
Service Worker يخزن جميع الصفحات التشغيلية
         ↓
يتم تخزين Shells للصفحات الديناميكية
         ↓
التطبيق جاهز للعمل بدون إنترنت ✅
```

### المرحلة 2: الاستخدام بدون إنترنت

```
المستخدم يفتح: /ar/customers/123 (بدون إنترنت)
         ↓
Service Worker يتحقق من الـ Cache
         ↓
لا يجد /ar/customers/123 (لم يُزر من قبل)
         ↓
يبحث عن Shell: /ar/customers/OFFLINE_CACHE
         ↓
يقدم الـ Shell للمتصفح
         ↓
React يتحميل ويقرأ الـ URL الحقيقي (123)
         ↓
المكون يستدعي: getCustomerById(123)
         ↓
IndexedDB تُرجع بيانات العميل رقم 123
         ↓
الصفحة تعرض البيانات الفعلية ✅
```

---

## 🗂️ الصفحات المدعومة

### صفحات ثابتة (Static Pages)
يتم تخزينها كاملة في الـ Cache:
- `/ar/dashboard`
- `/ar/customers`
- `/ar/items`
- `/ar/suppliers`
- `/ar/settings`
- وغيرها...

### صفحات ديناميكية (Dynamic Pages)
يتم تخزين Shells لها:
- `/ar/customers/[id]` → Shell: `/ar/customers/OFFLINE_CACHE`
- `/ar/customers/[id]/edit` → Shell: `/ar/customers/OFFLINE_CACHE/edit`
- `/ar/items/[id]` → Shell: `/ar/items/OFFLINE_CACHE`
- `/ar/dashboard/sales/[id]` → Shell: `/ar/dashboard/sales/OFFLINE_CACHE`
- `/ar/dashboard/purchases/[id]` → Shell: `/ar/dashboard/purchases/OFFLINE_CACHE`

---

## 🔧 الملفات الرئيسية

### 1. Service Worker (`public/sw.js`)
- يدير التخزين المؤقت للصفحات
- يوفر Shells للصفحات الديناميكية
- يتعامل مع الطلبات بدون إنترنت

### 2. Precaching Utility (`src/app/utils/precache.js`)
- يقوم بتخزين جميع الصفحات بعد التسجيل
- يرسل تقارير عن التقدم
- يتحقق من اكتمال التخزين

### 3. Routes List (`src/app/utils/preloadRoutes.js`)
- قائمة بجميع الصفحات التي يجب تخزينها
- يتم تحديثها عند إضافة صفحات جديدة

### 4. Database Utility (`src/app/utils/db.js`)
- يدير IndexedDB
- يوفر واجهة للقراءة والكتابة

---

## 📊 تدفق البيانات

```
┌─────────────────┐
│  User Interface │
└────────┬────────┘
         │
         ↓
┌─────────────────┐
│ React Component │
└────────┬────────┘
         │
         ↓
┌─────────────────┐
│    Services     │ (customer.service.js, sale.service.js, etc.)
└────────┬────────┘
         │
         ↓
┌─────────────────┐
│   IndexedDB     │ (Local Database)
└─────────────────┘
```

---

## ✅ التحقق من جاهزية التطبيق

### كيف تتأكد أن التطبيق جاهز للعمل بدون إنترنت؟

1. **افتح Console في المتصفح**
2. **شغّل الأمر التالي:**
```javascript
caches.open('erp-cache-v1.3.7').then(cache => {
  cache.keys().then(keys => {
    console.log('Cached URLs:', keys.length);
    keys.forEach(req => console.log(req.url));
  });
});
```

3. **تحقق من IndexedDB:**
```javascript
indexedDB.databases().then(dbs => {
  console.log('Databases:', dbs);
});
```

---

## 🐛 استكشاف الأخطاء

### المشكلة: الصفحة لا تعمل بدون إنترنت

**الحلول:**
1. تأكد من اكتمال التخزين المؤقت بعد التسجيل
2. تحقق من Console للأخطاء
3. امسح الـ Cache وأعد التسجيل:
```javascript
caches.keys().then(keys => {
  keys.forEach(key => caches.delete(key));
});
```

### المشكلة: البيانات قديمة

**الحل:**
- البيانات محفوظة في IndexedDB محلياً
- لتحديثها، تحتاج اتصال بالإنترنت ومزامنة

---

## 🚀 إضافة صفحة جديدة

عند إضافة صفحة جديدة للتطبيق:

1. **أضف المسار إلى `preloadRoutes.js`:**
```javascript
export const ROUTES = [
  // ... existing routes
  "/[locale]/new-feature",
  "/[locale]/new-feature/[id]",  // للصفحات الديناميكية
];
```

2. **إذا كانت صفحة ديناميكية، أضف matcher في `sw.js`:**
```javascript
const dynamicMatchers = [
  // ... existing matchers
  { 
    regex: /^\/([a-z]{2})\/new-feature\/([^/]+)(\/.*)?$/, 
    base: 'new-feature' 
  },
];
```

3. **تأكد أن المكون يستخدم IndexedDB:**
```javascript
useEffect(() => {
  const loadData = async () => {
    if (!id || id === 'OFFLINE_CACHE') return;
    const data = await getDataById(id);  // من IndexedDB
    setData(data);
  };
  loadData();
}, [id]);
```

---

## 📈 الأداء

- **حجم الـ Cache:** ~5-10 MB (حسب عدد الصفحات)
- **وقت التخزين الأول:** 10-30 ثانية
- **سرعة التحميل بدون إنترنت:** فوري (<100ms)

---

## 🔐 الأمان

- جميع البيانات محفوظة محلياً في جهاز المستخدم
- لا يتم إرسال أي بيانات للخادم بدون موافقة
- IndexedDB مشفرة على مستوى المتصفح
- Service Worker يعمل فقط على HTTPS (أو localhost)

---

## 📝 ملاحظات مهمة

1. **OFFLINE_CACHE هو placeholder:**
   - يُستخدم فقط لتخزين الـ Shell
   - المكونات تقرأ الـ ID الحقيقي من الـ URL

2. **التخزين المؤقت يحدث مرة واحدة:**
   - بعد التسجيل الأول
   - يمكن إعادته من الإعدادات

3. **التحديثات:**
   - عند تحديث التطبيق، يتم مسح الـ Cache القديم
   - يتم إنشاء cache جديد بإصدار جديد

---

## 🎯 الخلاصة

النظام يضمن:
✅ عمل التطبيق بالكامل بدون إنترنت  
✅ دعم الصفحات الديناميكية  
✅ سرعة عالية في التحميل  
✅ تجربة مستخدم سلسة  
✅ أمان البيانات محلياً
