# سيناريوهات اختبار نظام التسعير

## 🧪 اختبارات أساسية

### 1. إضافة صنف جديد بتكلفة أولية

**الإدخال:**
```javascript
await addItem({
  name: "صنف اختبار 1",
  sku: "TEST-001",
  costPrice: 100,
  profitMargin: 15,
  quantity: 50,
  locationId: "default"
});
```

**النتيجة المتوقعة:**
- ✅ `sellPrice = 115` (100 × 1.15)
- ✅ سجل في `price_history`:
  - `source: "INITIAL"`
  - `costPrice: 100`
  - `quantity: 50`
  - `notes: "التكلفة الأولية عند إنشاء الصنف"`

**التحقق:**
```javascript
const item = await getItemById("item-id");
console.assert(item.sellPrice === 115, "سعر البيع غير صحيح");

const history = await getItemPriceHistory("item-id");
console.assert(history.length === 1, "يجب أن يكون هناك سجل واحد");
console.assert(history[0].source === "INITIAL", "المصدر يجب أن يكون INITIAL");
```

---

### 2. إضافة صنف بدون تكلفة أولية

**الإدخال:**
```javascript
await addItem({
  name: "صنف اختبار 2",
  sku: "TEST-002",
  costPrice: 0,
  profitMargin: 15,
  quantity: 0,
  locationId: "default"
});
```

**النتيجة المتوقعة:**
- ✅ `sellPrice = 0`
- ✅ لا يوجد سجل في `price_history` (لأن التكلفة = 0)

**التحقق:**
```javascript
const item = await getItemById("item-id");
console.assert(item.sellPrice === 0, "سعر البيع يجب أن يكون 0");

const history = await getItemPriceHistory("item-id");
console.assert(history.length === 0, "لا يجب أن يكون هناك سجل");
```

---

### 3. فاتورة شراء أولى

**الإدخال:**
```javascript
// صنف موجود: costPrice=100, sellPrice=115, quantity=50

await addPurchase({
  invoiceNumber: "INV-001",
  supplierId: "supplier-1",
  locationId: "default",
  items: [{
    itemId: "item-id",
    quantity: 30,
    purchasePrice: 110
  }],
  grandTotal: 3300,
  paidAmount: 3300
});
```

**النتيجة المتوقعة:**
- ✅ المتوسط المرجح = `((50×100) + (30×110)) / 80 = 103.75`
- ✅ `sellPrice = 103.75 × 1.15 = 119.31`
- ✅ `quantity = 80`
- ✅ سجل جديد في `price_history`:
  - `source: "PURCHASE"`
  - `costPrice: 110`
  - `quantity: 30`
  - `sourceId: purchase-id`

**التحقق:**
```javascript
const stock = await db.get("stocks", "item-id_default");
console.assert(stock.costPrice === 103.75, "المتوسط المرجح غير صحيح");
console.assert(stock.quantity === 80, "الكمية غير صحيحة");

const item = await getItemById("item-id");
console.assert(Math.abs(item.sellPrice - 119.31) < 0.01, "سعر البيع غير صحيح");

const history = await getItemPriceHistory("item-id");
console.assert(history.length === 2, "يجب أن يكون هناك سجلان");
console.assert(history[0].source === "PURCHASE", "آخر سجل يجب أن يكون PURCHASE");
```

---

### 4. فاتورة شراء ثانية بسعر مختلف

**الإدخال:**
```javascript
// الحالة الحالية: costPrice=103.75, quantity=80

await addPurchase({
  invoiceNumber: "INV-002",
  items: [{
    itemId: "item-id",
    quantity: 20,
    purchasePrice: 120
  }],
  grandTotal: 2400,
  paidAmount: 2400
});
```

**النتيجة المتوقعة:**
- ✅ المتوسط المرجح = `((80×103.75) + (20×120)) / 100 = 107`
- ✅ `sellPrice = 107 × 1.15 = 123.05`
- ✅ `quantity = 100`
- ✅ سجل ثالث في `price_history`

**التحقق:**
```javascript
const stock = await db.get("stocks", "item-id_default");
console.assert(stock.costPrice === 107, "المتوسط المرجح غير صحيح");

const history = await getItemPriceHistory("item-id");
console.assert(history.length === 3, "يجب أن يكون هناك 3 سجلات");
```

---

### 5. تحديث هامش الربح

**الإدخال:**
```javascript
// الحالة الحالية: costPrice=107, profitMargin=15, sellPrice=123.05

await updateItem("item-id", {
  profitMargin: 25
});
```

**النتيجة المتوقعة:**
- ✅ `sellPrice = 107 × 1.25 = 133.75`
- ✅ `profitMargin = 25`
- ✅ لا يتغير `costPrice`
- ✅ لا يُضاف سجل جديد في `price_history` (فقط تغيير الهامش)

**التحقق:**
```javascript
const item = await getItemById("item-id");
console.assert(item.profitMargin === 25, "هامش الربح غير صحيح");
console.assert(Math.abs(item.sellPrice - 133.75) < 0.01, "سعر البيع غير صحيح");

const latestCost = await getLatestCostPrice("item-id");
console.assert(latestCost === 107, "سعر التكلفة لا يجب أن يتغير");
```

---

### 6. استيراد صنف موجود

**الإدخال:**
```javascript
await importItem({
  sku: "TEST-001",  // صنف موجود
  costPrice: 115,   // سعر جديد
  quantity: 100,
  locationId: "default"
});
```

**النتيجة المتوقعة:**
- ✅ تحديث `quantity = 100`
- ✅ `costPrice = 115`
- ✅ `sellPrice = 115 × 1.15 = 132.25` (بناءً على profitMargin الموجود)
- ✅ سجل جديد في `price_history`:
  - `source: "ADJUSTMENT"`
  - `costPrice: 115`

**التحقق:**
```javascript
const result = await importItem({...});
console.assert(result.isUpdate === true, "يجب أن يكون تحديث");

const history = await getItemPriceHistory("item-id");
const lastRecord = history[0];
console.assert(lastRecord.source === "ADJUSTMENT", "المصدر يجب أن يكون ADJUSTMENT");
```

---

## 📊 اختبارات الإحصائيات

### 7. إحصائيات الأسعار

**الإدخال:**
```javascript
// بعد 3 فواتير شراء: 100, 110, 120
const stats = await getItemPriceStats("item-id");
```

**النتيجة المتوقعة:**
```javascript
{
  count: 3,
  minPrice: 100,
  maxPrice: 120,
  avgPrice: 107,  // المتوسط المرجح
  lastPrice: 120,
  priceChange: 20,  // (120-100)/100 * 100 = 20%
  totalQuantityPurchased: 100
}
```

---

### 8. مقارنة الأسعار بين المخازن

**الإدخال:**
```javascript
// شراء نفس الصنف في مخزنين مختلفين
await addPurchase({
  locationId: "warehouse-1",
  items: [{ itemId: "item-id", quantity: 50, purchasePrice: 100 }]
});

await addPurchase({
  locationId: "warehouse-2",
  items: [{ itemId: "item-id", quantity: 30, purchasePrice: 110 }]
});

const comparison = await compareItemPricesByLocation("item-id");
```

**النتيجة المتوقعة:**
```javascript
[
  {
    locationId: "warehouse-1",
    recordCount: 1,
    totalQuantity: 50,
    avgPrice: 100,
    minPrice: 100,
    maxPrice: 100,
    lastPrice: 100
  },
  {
    locationId: "warehouse-2",
    recordCount: 1,
    totalQuantity: 30,
    avgPrice: 110,
    minPrice: 110,
    maxPrice: 110,
    lastPrice: 110
  }
]
```

---

## 🔍 اختبارات الحالات الخاصة

### 9. فاتورة شراء بسعر أقل من السابق

**الإدخال:**
```javascript
// الحالة الحالية: costPrice=110

await addPurchase({
  items: [{
    itemId: "item-id",
    quantity: 50,
    purchasePrice: 90  // أقل من السابق
  }]
});
```

**النتيجة المتوقعة:**
- ✅ يتم حساب المتوسط المرجح بشكل صحيح
- ✅ ينخفض سعر البيع تلقائياً
- ✅ يُسجل السعر الجديد في `price_history`

---

### 10. صنف بهامش ربح 0%

**الإدخال:**
```javascript
await addItem({
  name: "صنف بدون ربح",
  costPrice: 100,
  profitMargin: 0,
  quantity: 10
});
```

**النتيجة المتوقعة:**
- ✅ `sellPrice = 100` (نفس التكلفة)
- ✅ يعمل النظام بشكل طبيعي

---

### 11. صنف بهامش ربح سالب (خصم)

**الإدخال:**
```javascript
await addItem({
  name: "صنف مخفض",
  costPrice: 100,
  profitMargin: -10,  // خصم 10%
  quantity: 10
});
```

**النتيجة المتوقعة:**
- ✅ `sellPrice = 90` (100 × 0.90)
- ✅ يعمل النظام بشكل طبيعي

---

## 🎯 اختبارات التكامل

### 12. سيناريو كامل: من الإضافة إلى البيع

```javascript
// 1. إضافة صنف
const addResult = await addItem({
  name: "منتج كامل",
  costPrice: 100,
  profitMargin: 20,
  quantity: 100
});
const itemId = addResult.data.id;

// 2. فاتورة شراء أولى
await addPurchase({
  items: [{ itemId, quantity: 50, purchasePrice: 110 }]
});

// 3. فاتورة شراء ثانية
await addPurchase({
  items: [{ itemId, quantity: 30, purchasePrice: 105 }]
});

// 4. تحديث هامش الربح
await updateItem(itemId, { profitMargin: 25 });

// 5. التحقق من السجل الكامل
const history = await getItemPriceHistory(itemId);
console.assert(history.length === 3, "يجب أن يكون هناك 3 سجلات");

// 6. التحقق من الإحصائيات
const stats = await getItemPriceStats(itemId);
console.assert(stats.count === 3, "عدد السجلات غير صحيح");

// 7. التحقق من سعر البيع النهائي
const item = await getItemById(itemId);
const latestCost = await getLatestCostPrice(itemId);
const expectedSellPrice = latestCost * 1.25;
console.assert(
  Math.abs(item.sellPrice - expectedSellPrice) < 0.01,
  "سعر البيع النهائي غير صحيح"
);
```

---

## ✅ قائمة التحقق النهائية

- [ ] إضافة صنف بتكلفة أولية يسجل في `price_history`
- [ ] إضافة صنف بدون تكلفة لا يسجل في `price_history`
- [ ] فاتورة شراء تحدث المتوسط المرجح بشكل صحيح
- [ ] فاتورة شراء تحدث سعر البيع تلقائياً
- [ ] فاتورة شراء تسجل في `price_history`
- [ ] تحديث هامش الربح يعيد حساب سعر البيع
- [ ] `getLatestCostPrice()` يرجع آخر سعر صحيح
- [ ] `getItemPriceHistory()` يرجع السجل مرتباً (الأحدث أولاً)
- [ ] `getItemPriceStats()` يحسب الإحصائيات بشكل صحيح
- [ ] `compareItemPricesByLocation()` يقارن بين المخازن
- [ ] استيراد صنف موجود يحدث البيانات ويسجل في `price_history`
- [ ] النظام يعمل مع هامش ربح 0% أو سالب
- [ ] المتوسط المرجح يُحسب بشكل صحيح مع أسعار متفاوتة

---

## 🐛 اختبارات الأخطاء

### 13. محاولة الحصول على سعر لصنف غير موجود

```javascript
const cost = await getLatestCostPrice("non-existent-id");
console.assert(cost === 0, "يجب أن يرجع 0 للصنف غير الموجود");
```

### 14. محاولة حساب سعر بيع بدون سجل أسعار

```javascript
const autoPrice = await calculateAutoSellPrice("item-without-history", 15);
console.assert(autoPrice === 0, "يجب أن يرجع 0 إذا لم يكن هناك سجل");
```

---

**ملاحظة:** يُنصح بتشغيل هذه الاختبارات على بيئة تطوير منفصلة قبل النشر.
