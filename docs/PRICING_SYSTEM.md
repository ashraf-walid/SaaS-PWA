# نظام التسعير التلقائي للأصناف

## نظرة عامة

تم تطوير نظام تسعير تلقائي متكامل يجعل **سعر البيع** هو المرجع الوحيد لتسعير الأصناف، ويتم حسابه تلقائياً بناءً على آخر سعر تكلفة مضافاً إليه هامش ربح قابل للتخصيص (افتراضياً 15%).

## المكونات الرئيسية

### 1. جدول سجل الأسعار (price_history)

جدول جديد في IndexedDB يحتفظ بسجل كامل لجميع أسعار التكلفة:

```javascript
{
  id: "uuid",
  itemId: "item-id",
  costPrice: 100,
  source: "INITIAL" | "PURCHASE" | "ADJUSTMENT",
  sourceId: "purchase-id or null",
  locationId: "default",
  quantity: 10,
  notes: "وصف التغيير",
  date: timestamp,
  createdAt: timestamp
}
```

**المصادر (Sources):**
- `INITIAL`: التكلفة الأولية عند إنشاء الصنف
- `PURCHASE`: سعر من فاتورة شراء
- `ADJUSTMENT`: تعديل يدوي أو من استيراد

### 2. تحديث Schema الصنف

تم إزالة `costPrice` من schema الصنف وإضافة `profitMargin`:

```javascript
{
  id: "",
  sku: "",
  name: "",
  // costPrice: تم إزالته - يُحفظ في price_history
  sellPrice: 0,        // يُحسب تلقائياً
  profitMargin: 15,    // هامش الربح بالنسبة المئوية
  // ... باقي الحقول
}
```

## آلية العمل

### عند إضافة صنف جديد

1. يتم حساب سعر البيع تلقائياً:
   ```
   sellPrice = costPrice × (1 + profitMargin / 100)
   ```

2. يتم تسجيل التكلفة الأولية في `price_history`:
   ```javascript
   {
     source: 'INITIAL',
     costPrice: initialCost,
     notes: 'التكلفة الأولية عند إنشاء الصنف'
   }
   ```

### عند إضافة فاتورة شراء

1. يتم حساب المتوسط المرجح للتكلفة:
   ```
   newAvgCost = ((currentQty × currentCost) + (newQty × newCost)) / totalQty
   ```

2. يتم تسجيل السعر الجديد في `price_history`:
   ```javascript
   {
     source: 'PURCHASE',
     sourceId: purchaseId,
     costPrice: purchasePrice,
     quantity: purchasedQty,
     notes: 'فاتورة شراء رقم XXX'
   }
   ```

3. يتم تحديث سعر البيع تلقائياً:
   ```
   sellPrice = newAvgCost × (1 + profitMargin / 100)
   ```

### عند تحديث هامش الربح

عند تغيير `profitMargin` للصنف:
1. يتم جلب آخر سعر تكلفة من `price_history`
2. يتم إعادة حساب سعر البيع بناءً على الهامش الجديد
3. يتم تحديث جميع المخازن المرتبطة بالصنف

## الخدمات المتاحة

### priceHistory.service.js

```javascript
// إضافة سجل سعر جديد
await addPriceHistory({
  itemId,
  costPrice,
  source: 'PURCHASE',
  sourceId: purchaseId,
  locationId,
  quantity,
  notes: 'وصف'
});

// الحصول على سجل الأسعار الكامل
const history = await getItemPriceHistory(itemId, locationId);

// الحصول على آخر سعر تكلفة
const latestCost = await getLatestCostPrice(itemId, locationId);

// حساب سعر البيع التلقائي
const autoPrice = await calculateAutoSellPrice(itemId, profitMargin, locationId);

// إحصائيات الأسعار
const stats = await getItemPriceStats(itemId, locationId);
// Returns: { count, minPrice, maxPrice, avgPrice, lastPrice, priceChange, totalQuantityPurchased }

// مقارنة الأسعار بين المخازن
const comparison = await compareItemPricesByLocation(itemId);
```

## المزايا

1. **شفافية كاملة**: سجل واضح لجميع تغييرات أسعار التكلفة
2. **تسعير تلقائي**: لا حاجة لحساب سعر البيع يدوياً
3. **مرونة**: إمكانية تخصيص هامش الربح لكل صنف
4. **دقة**: استخدام المتوسط المرجح للتكلفة
5. **تتبع**: معرفة مصدر كل تغيير في السعر (فاتورة شراء، تعديل، إلخ)

## أمثلة الاستخدام

### مثال 1: إضافة صنف جديد

```javascript
const result = await addItem({
  name: "منتج أ",
  sku: "PROD-001",
  costPrice: 100,      // التكلفة الأولية
  profitMargin: 20,    // هامش ربح 20%
  quantity: 50,
  locationId: "warehouse-1"
});

// النتيجة:
// - sellPrice = 100 × 1.20 = 120
// - سجل في price_history بمصدر INITIAL
```

### مثال 2: فاتورة شراء جديدة

```javascript
await addPurchase({
  items: [{
    itemId: "item-123",
    quantity: 30,
    purchasePrice: 110  // سعر جديد
  }],
  // ... باقي بيانات الفاتورة
});

// النتيجة:
// - حساب المتوسط المرجح: ((50×100) + (30×110)) / 80 = 103.75
// - sellPrice = 103.75 × 1.20 = 124.50
// - سجل في price_history بمصدر PURCHASE
```

### مثال 3: عرض سجل الأسعار

```javascript
const history = await getItemPriceHistory("item-123");

// النتيجة:
[
  {
    date: 1234567890,
    costPrice: 110,
    source: "PURCHASE",
    sourceId: "purchase-456",
    quantity: 30,
    notes: "فاتورة شراء رقم INV-002"
  },
  {
    date: 1234567800,
    costPrice: 100,
    source: "INITIAL",
    quantity: 50,
    notes: "التكلفة الأولية عند إنشاء الصنف"
  }
]
```

## ملاحظات مهمة

1. **سعر البيع هو المرجع الوحيد**: يتم استخدامه في جميع فواتير البيع
2. **التحديث التلقائي**: يتم تحديث سعر البيع تلقائياً مع كل فاتورة شراء
3. **الاحتفاظ بالسجل**: لا يتم حذف أي سجل من `price_history` للحفاظ على التتبع الكامل
4. **المتوسط المرجح**: يتم استخدام المتوسط المرجح للتكلفة بناءً على الكميات
5. **التخصيص**: يمكن تخصيص هامش الربح لكل صنف على حدة

## الترقية من النظام القديم

عند الترقية، سيتم:
1. إنشاء جدول `price_history` تلقائياً
2. الأصناف الموجودة ستحتفظ بأسعارها الحالية
3. يمكن إضافة `profitMargin` للأصناف الموجودة (افتراضياً 15%)
4. سيتم تسجيل أي تغييرات جديدة في الأسعار في `price_history`
