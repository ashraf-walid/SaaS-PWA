# Query Parameters vs Dynamic Routes في وضع Offline

## 🎯 الفرق الأساسي

### 1. Dynamic Routes (Dynamic Segments)
```
/ar/dashboard/sales/return/[id]
/ar/items/[id]
/ar/customers/[id]/edit
```

**الخصائص:**
- الـ ID جزء من الـ **path** نفسه
- كل ID يُعتبر URL مختلف
- يحتاج **shell مخصص** للعمل بدون إنترنت
- مثال: `/ar/items/123` و `/ar/items/456` صفحتان مختلفتان

### 2. Query Parameters
```
/ar/dashboard/purchases/return?purchaseId=xxx
/ar/dashboard/sales/new?customerId=xxx
```

**الخصائص:**
- الـ ID في الـ **query string**
- الصفحة نفسها **ثابتة** بغض النظر عن الـ query
- **لا يحتاج shell مخصص!**
- مثال: `/ar/dashboard/purchases/return?purchaseId=123` و `/ar/dashboard/purchases/return?purchaseId=456` نفس الصفحة

---

## ✅ كيف يعمل كل نوع بدون إنترنت

### Dynamic Routes

#### المشكلة:
```
المستخدم يفتح: /ar/items/abc-123
         ↓
Service Worker لا يجد الصفحة في الـ Cache
         ↓
يبحث عن Shell: /ar/items/OFFLINE_CACHE
         ↓
يقدم الـ Shell
         ↓
React يستخرج الـ ID الحقيقي (abc-123)
         ↓
يقرأ البيانات من IndexedDB ✅
```

#### المتطلبات:
1. ✅ Shell يجب أن يكون مُخزن: `/ar/items/OFFLINE_CACHE`
2. ✅ Service Worker matcher: `/^\/([a-z]{2})\/items\/([^/]+)/`
3. ✅ دالة `getRealIdFromUrl()` لاستخراج الـ ID الحقيقي

---

### Query Parameters

#### كيف يعمل:
```
المستخدم يفتح: /ar/dashboard/purchases/return?purchaseId=abc-123
         ↓
Service Worker يبحث عن: /ar/dashboard/purchases/return
         ↓
يجد الصفحة في الـ Cache ✅
         ↓
يقدم الصفحة
         ↓
React يقرأ purchaseId من useSearchParams()
         ↓
يقرأ البيانات من IndexedDB ✅
```

#### المتطلبات:
1. ✅ الصفحة الثابتة مُخزنة: `/ar/dashboard/purchases/return`
2. ❌ **لا يحتاج** shell مخصص
3. ❌ **لا يحتاج** Service Worker matcher خاص
4. ✅ المكون يستخدم `useSearchParams()` لقراءة الـ query

---

## 📋 الصفحات في التطبيق

### صفحات Dynamic Routes (تحتاج shells):

| الصفحة | Shell المطلوب | الحالة |
|--------|---------------|--------|
| `/items/[id]` | `/ar/items/OFFLINE_CACHE` | ✅ |
| `/items/[id]/edit` | `/ar/items/OFFLINE_CACHE/edit` | ✅ |
| `/customers/[id]` | `/ar/customers/OFFLINE_CACHE` | ✅ |
| `/customers/[id]/edit` | `/ar/customers/OFFLINE_CACHE/edit` | ✅ |
| `/suppliers/[id]` | `/ar/suppliers/OFFLINE_CACHE` | ✅ |
| `/suppliers/[id]/edit` | `/ar/suppliers/OFFLINE_CACHE/edit` | ✅ |
| `/locations/[id]/inventory` | `/ar/locations/OFFLINE_CACHE/inventory` | ✅ |
| `/dashboard/sales/[id]` | `/ar/dashboard/sales/OFFLINE_CACHE` | ✅ |
| `/dashboard/purchases/[id]` | `/ar/dashboard/purchases/OFFLINE_CACHE` | ✅ |
| `/dashboard/sales/return/[id]` | `/ar/dashboard/sales/return/OFFLINE_CACHE` | ✅ |
| `/dashboard/customers/[id]/payment` | `/ar/dashboard/customers/OFFLINE_CACHE/payment` | ✅ |
| `/dashboard/suppliers/[id]/payment` | `/ar/dashboard/suppliers/OFFLINE_CACHE/payment` | ✅ |

### صفحات Query Parameters (لا تحتاج shells):

| الصفحة | Query Parameter | الحالة |
|--------|----------------|--------|
| `/dashboard/purchases/return` | `?purchaseId=xxx` | ✅ |
| `/dashboard/sales/return` | `?saleId=xxx` | ✅ |
| `/dashboard/sales/new` | `?customerId=xxx` | ✅ |
| `/dashboard/purchases/new` | `?supplierId=xxx` | ✅ |

---

## 🧪 اختبار Query Parameters

### السيناريو:
1. المستخدم ينشئ فاتورة شراء (ID: `abc-123`)
2. يفصل الإنترنت
3. يفتح: `/ar/dashboard/purchases/return?purchaseId=abc-123`

### ما يحدث:

```javascript
// 1. Service Worker
fetch('/ar/dashboard/purchases/return?purchaseId=abc-123')
  ↓
// Query parameters تُتجاهل في الـ cache matching
caches.match('/ar/dashboard/purchases/return')
  ↓
// الصفحة موجودة في الـ Cache ✅
return cachedResponse

// 2. React Component
const searchParams = useSearchParams();
const purchaseId = searchParams.get('purchaseId'); // 'abc-123'
  ↓
// 3. قراءة البيانات
const purchase = await getPurchaseById('abc-123'); // من IndexedDB
  ↓
// 4. عرض الصفحة ✅
```

---

## 🔧 متى تستخدم كل نوع؟

### استخدم Dynamic Routes عندما:
- الصفحة تعرض **تفاصيل** كيان واحد
- الـ URL يجب أن يكون **قابل للمشاركة**
- تريد **SEO** أفضل
- مثال: صفحة تفاصيل منتج، ملف شخصي

### استخدم Query Parameters عندما:
- الصفحة **نموذج** أو **wizard**
- الـ parameter **اختياري** (الصفحة تعمل بدونه)
- تريد **pre-fill** بيانات في نموذج
- مثال: نموذج إضافة فاتورة مع عميل محدد مسبقاً

---

## ✅ الخلاصة

| الميزة | Dynamic Routes | Query Parameters |
|--------|---------------|------------------|
| يحتاج Shell | ✅ نعم | ❌ لا |
| يحتاج SW Matcher | ✅ نعم | ❌ لا |
| يحتاج getRealIdFromUrl | ✅ نعم | ❌ لا |
| يعمل بدون إنترنت | ✅ نعم (بعد الإعداد) | ✅ نعم (تلقائياً) |
| سهولة التطبيق | ⚠️ متوسط | ✅ سهل |

**الإجابة على سؤالك:**

✅ **نعم، الرابط `/ar/dashboard/purchases/return?purchaseId=xxx` سيعمل بشكل صحيح بدون إنترنت!**

لأن:
1. الصفحة `/ar/dashboard/purchases/return` موجودة في قائمة ROUTES
2. سيتم تخزينها كصفحة عادية
3. Query parameters لا تؤثر على التخزين المؤقت
4. المكون يقرأ `purchaseId` من `useSearchParams()` وهو client-side
5. البيانات تُقرأ من IndexedDB محلياً

**لا يحتاج أي إعداد إضافي!** 🎉
