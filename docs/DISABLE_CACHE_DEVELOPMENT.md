# تعطيل التخزين المؤقت في بيئة التطوير

## Disable Cache in Development Mode

---

## ✅ التغييرات المُطبقة

### 1. **تعطيل Service Worker في التطوير**

تم تعديل `ClientWrapper.js` لتعطيل Service Worker تماماً في وضع التطوير:

```javascript
if (process.env.NODE_ENV === "development") {
  console.log("🚧 Service Worker disabled in development mode - No caching");
  return; // Completely skip service worker in development
}
```

**النتيجة:**

- ❌ لا يتم تسجيل Service Worker
- ❌ لا تخزين مؤقت للصفحات
- ❌ لا تخزين للكود
- ✅ جميع الطلبات تذهب مباشرة للشبكة

---

### 2. **تعطيل Cache-Control في Next.js**

تم إضافة إعدادات `Cache-Control` في `next.config.mjs`:

```javascript
headers: async () => {
  return [
    {
      source: "/:path*",
      headers: [
        {
          key: "Cache-Control",
          value:
            process.env.NODE_ENV === "development"
              ? "no-store, no-cache, must-revalidate, max-age=0"
              : "public, max-age=31536000, immutable",
        },
      ],
    },
  ];
};
```

**النتيجة:**

- ❌ المتصفح لا يخزن أي ملفات
- ✅ كل طلب يجلب أحدث نسخة من الخادم
- ✅ التحديثات تظهر فوراً

---

### 3. **تعطيل Service Worker Fetch Handler**

تم إضافة حماية إضافية في `sw.js`:

```javascript
// Disable all caching in development mode
if (
  typeof self !== "undefined" &&
  self.location &&
  self.location.hostname === "localhost"
) {
  // In development, let all requests go to network only
  return;
}
```

**النتيجة:**

- ✅ حتى لو تم تسجيل Service Worker، لن يقوم بالتخزين
- ✅ جميع الطلبات تذهب للشبكة فقط

---

## 🧪 كيف تتأكد من أن التخزين معطل؟

### 1. **افتح Chrome DevTools**

```
F12 أو Ctrl+Shift+I
```

### 2. **اذهب إلى Console**

سترى رسالة:

```
🚧 Service Worker disabled in development mode - No caching
```

### 3. **تحقق من Network Tab**

- افتح تبويب **Network**
- قم بتحديث الصفحة (Ctrl+R)
- لاحظ أن جميع الملفات تأتي من الشبكة **(server)** وليس من cache

### 4. **تحقق من Application Tab**

- اذهب إلى **Application** → **Service Workers**
- لن تجد أي Service Worker مسجل
- اذهب إلى **Application** → **Cache**
- لن تجد أي cache مخزن

---

## 🔄 إعادة تفعيل التخزين (للاختبار)

إذا أردت اختبار التخزين المؤقت في التطوير:

### الخيار 1: استخدام Production Build

```bash
npm run build
npm start
```

### الخيار 2: تعديل ClientWrapper.js

```javascript
// علّق هذا السطر مؤقتاً
// if (process.env.NODE_ENV === "development") {
//   return;
// }
```

---

## ⚠️ ملاحظات مهمة

### 1. **إعادة تشغيل السيرفر**

بعد تطبيق هذه التغييرات، يجب إعادة تشغيل سيرفر التطوير:

```bash
# إيقاف السيرفر (Ctrl+C)
# ثم إعادة التشغيل
npm run dev
```

### 2. **مسح الـ Cache القديم**

إذا كان لديك cache قديم من جلسات سابقة:

1. افتح Chrome DevTools
2. اذهب إلى **Application** → **Storage**
3. اضغط **Clear site data**
4. أو استخدم:
   ```javascript
   // في Console
   caches.keys().then((keys) => {
     keys.forEach((key) => caches.delete(key));
   });
   ```

### 3. **Hard Refresh**

استخدم **Ctrl+Shift+R** لإجراء تحديث كامل بدون cache.

---

## 📊 الفرق بين Development و Production

| الميزة         | Development | Production        |
| -------------- | ----------- | ----------------- |
| Service Worker | ❌ معطل     | ✅ مفعّل          |
| Cache Storage  | ❌ لا يوجد  | ✅ مفعّل          |
| Cache-Control  | `no-store`  | `immutable`       |
| التحديثات      | فورية       | تحتاج refresh     |
| الأداء         | أبطأ        | أسرع (بسبب cache) |

---

## ✅ الفوائد

### 1. **في التطوير:**

- ✅ ترى التحديثات فوراً
- ✅ لا مشاكل في cache القديم
- ✅ تصحيح أسهل
- ✅ اختبار حقيقي للشبكة

### 2. **في الإنتاج:**

- ✅ أداء أفضل
- ✅ عمل بدون إنترنت
- ✅ تجربة مستخدم أفضل

---

## 🎯 الخلاصة

الآن نظامك:

- ❌ **لا يخزن** أي صفحات أو كود في المتصفح أثناء التطوير
- ✅ **يعمل بالشبكة فقط** في وضع التطوير
- ✅ **يخزن بكفاءة** في وضع الإنتاج
- ✅ **تحديثات فورية** في التطوير

**جرب الآن:** شغّل `npm run dev` وافتح التطبيق - كل شيء سيُجلب من الشبكة مباشرة! 🚀
