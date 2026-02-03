# دليل الترقية إلى نظام التسعير التلقائي

## ملخص التغييرات

تم تطوير نظام تسعير تلقائي متكامل يجعل **سعر البيع** المرجع الوحيد للتسعير، مع الاحتفاظ بسجل كامل لجميع أسعار التكلفة.

## التغييرات الرئيسية

### 1. قاعدة البيانات

#### جدول جديد: `price_history`
```javascript
{
  id: "uuid",
  itemId: "item-id",
  costPrice: 100,
  source: "INITIAL" | "PURCHASE" | "ADJUSTMENT",
  sourceId: "purchase-id or null",
  locationId: "default",
  quantity: 10,
  notes: "وصف",
  date: timestamp,
  createdAt: timestamp
}
```

#### تحديث schema الصنف
- ❌ تم إزالة: `costPrice` من `items` table
- ✅ تم إضافة: `profitMargin` (افتراضياً 15%)
- ✅ `sellPrice` يُحسب تلقائياً

### 2. الخدمات المحدثة

#### `item.service.js`
- `addItem()`: يسجل التكلفة الأولية في `price_history` ويحسب سعر البيع
- `updateItem()`: يدعم تحديث `profitMargin` وإعادة حساب سعر البيع
- `getItems()`: يجلب آخر سعر تكلفة من `price_history`
- `importItem()`: يسجل التغييرات في `price_history`

#### `purchase.service.js`
- `addPurchase()`: يسجل كل سعر شراء في `price_history` ويحدث سعر البيع تلقائياً

#### `priceHistory.service.js` (جديد)
خدمة كاملة لإدارة سجل الأسعار:
- `addPriceHistory()`: إضافة سجل سعر
- `getItemPriceHistory()`: جلب السجل الكامل
- `getLatestCostPrice()`: آخر سعر تكلفة
- `calculateAutoSellPrice()`: حساب سعر البيع التلقائي
- `getItemPriceStats()`: إحصائيات الأسعار
- `compareItemPricesByLocation()`: مقارنة بين المخازن

## خطوات الترقية

### 1. تحديث قاعدة البيانات

سيتم تلقائياً عند أول تشغيل:
- إنشاء جدول `price_history`
- رفع رقم إصدار DB من 17 إلى 18

### 2. ترحيل البيانات الموجودة (اختياري)

إذا كنت تريد ترحيل أسعار التكلفة الموجودة:

```javascript
// سكريبت ترحيل (يُنفذ مرة واحدة)
import { initDB } from '@/app/utils/db';
import { addPriceHistory } from '@/app/core/services/priceHistory.service';

async function migrateExistingPrices() {
  const db = await initDB();
  const items = await db.getAll('items');
  const stocks = await db.getAll('stocks');
  
  for (const item of items) {
    // جلب أول stock للصنف
    const itemStock = stocks.find(s => s.itemId === item.id);
    
    if (itemStock && itemStock.costPrice > 0) {
      // تسجيل التكلفة الموجودة كتكلفة أولية
      await addPriceHistory({
        itemId: item.id,
        costPrice: itemStock.costPrice,
        source: 'INITIAL',
        sourceId: null,
        locationId: itemStock.locationId,
        quantity: itemStock.quantity || 0,
        notes: 'ترحيل من النظام القديم',
        date: item.createdAt
      });
      
      // إضافة profitMargin إذا لم يكن موجوداً
      if (!item.profitMargin) {
        item.profitMargin = 15; // افتراضي
        await db.put('items', item);
      }
    }
  }
  
  console.log('تم ترحيل الأسعار بنجاح');
}
```

### 3. تحديث واجهة المستخدم

#### نموذج إضافة صنف:
```jsx
// قبل
<input name="costPrice" />
<input name="sellPrice" />

// بعد
<input name="costPrice" />
<input name="profitMargin" defaultValue="15" />
<div>سعر البيع (محسوب): {calculatedPrice}</div>
```

#### عرض تفاصيل الصنف:
```jsx
// إضافة عرض سجل الأسعار
import { getItemPriceHistory } from '@/app/core/services/priceHistory.service';

const history = await getItemPriceHistory(itemId);
```

## التوافق مع الإصدارات السابقة

### الأصناف الموجودة:
- ستحتفظ بأسعارها الحالية
- يمكن إضافة `profitMargin` لها (افتراضياً 15%)
- أي فاتورة شراء جديدة ستسجل في `price_history`

### فواتير الشراء القديمة:
- لن تتأثر
- يمكن استخراج أسعارها وإضافتها إلى `price_history` (اختياري)

## الاختبار

### 1. اختبار إضافة صنف جديد
```javascript
const result = await addItem({
  name: "صنف تجريبي",
  costPrice: 100,
  profitMargin: 20,
  quantity: 10
});

// تحقق:
// - sellPrice = 120
// - سجل في price_history
```

### 2. اختبار فاتورة شراء
```javascript
await addPurchase({
  items: [{
    itemId: "test-item",
    quantity: 5,
    purchasePrice: 110
  }]
});

// تحقق:
// - تحديث المتوسط المرجح
// - تحديث sellPrice
// - سجل جديد في price_history
```

### 3. اختبار تحديث هامش الربح
```javascript
await updateItem("test-item", {
  profitMargin: 25
});

// تحقق:
// - إعادة حساب sellPrice
// - تحديث جميع المخازن
```

## الأسئلة الشائعة

### س: ماذا يحدث للأصناف الموجودة؟
ج: ستحتفظ بأسعارها الحالية. يمكنك تشغيل سكريبت الترحيل لإضافة سجل الأسعار.

### س: هل يمكن تعديل سعر البيع يدوياً؟
ج: نعم، لكن سيتم تحديثه تلقائياً مع كل فاتورة شراء جديدة. الأفضل تعديل `profitMargin`.

### س: كيف أعرف آخر سعر تكلفة؟
ج: استخدم `getLatestCostPrice(itemId)` أو `getItemPriceHistory(itemId)`.

### س: هل يمكن حذف سجل من price_history؟
ج: لا يُنصح بذلك للحفاظ على التتبع الكامل. لكن يمكنك إضافة سجل تصحيحي.

### س: ماذا عن الأصناف بدون تكلفة أولية؟
ج: سيكون `sellPrice = 0` حتى أول فاتورة شراء.

## الدعم

للمزيد من المعلومات، راجع:
- `docs/PRICING_SYSTEM.md` - شرح تفصيلي للنظام
- `docs/PRICING_UI_EXAMPLES.md` - أمثلة واجهة المستخدم
- `src/app/core/services/priceHistory.service.js` - الكود المصدري

## الخلاصة

✅ **المزايا:**
- سعر بيع واحد موحد (مرجع وحيد)
- سجل كامل لجميع أسعار التكلفة
- تسعير تلقائي بناءً على هامش الربح
- شفافية ودقة في التتبع

⚠️ **ملاحظات:**
- يتطلب تحديث واجهة المستخدم
- يُنصح بترحيل البيانات القديمة
- اختبر على بيئة تجريبية أولاً
