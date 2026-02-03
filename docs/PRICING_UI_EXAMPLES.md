# أمثلة واجهة المستخدم لنظام التسعير

## 1. نموذج إضافة صنف جديد

### الحقول المطلوبة:

```jsx
<form onSubmit={handleAddItem}>
  {/* معلومات أساسية */}
  <input name="name" placeholder="اسم الصنف" required />
  <input name="sku" placeholder="كود الصنف (اختياري)" />
  
  {/* التسعير */}
  <input 
    name="costPrice" 
    type="number" 
    placeholder="سعر التكلفة الأولي"
    onChange={(e) => {
      const cost = parseFloat(e.target.value) || 0;
      const margin = parseFloat(profitMargin) || 15;
      const sellPrice = cost * (1 + margin / 100);
      setSellPricePreview(sellPrice.toFixed(2));
    }}
  />
  
  <input 
    name="profitMargin" 
    type="number" 
    placeholder="هامش الربح %" 
    defaultValue="15"
    onChange={(e) => {
      const margin = parseFloat(e.target.value) || 15;
      const cost = parseFloat(costPrice) || 0;
      const sellPrice = cost * (1 + margin / 100);
      setSellPricePreview(sellPrice.toFixed(2));
    }}
  />
  
  {/* عرض سعر البيع المحسوب */}
  <div className="preview">
    <label>سعر البيع (محسوب تلقائياً):</label>
    <strong>{sellPricePreview}</strong>
  </div>
  
  {/* باقي الحقول */}
  <input name="quantity" type="number" placeholder="الكمية الأولية" />
  <select name="locationId">
    <option value="default">المخزن الرئيسي</option>
  </select>
  
  <button type="submit">إضافة الصنف</button>
</form>
```

## 2. عرض سجل أسعار الصنف

### مكون عرض السجل:

```jsx
import { getItemPriceHistory, getItemPriceStats } from '@/app/core/services/priceHistory.service';

function PriceHistoryView({ itemId }) {
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    loadPriceHistory();
  }, [itemId]);

  const loadPriceHistory = async () => {
    const historyData = await getItemPriceHistory(itemId);
    const statsData = await getItemPriceStats(itemId);
    setHistory(historyData);
    setStats(statsData);
  };

  return (
    <div className="price-history">
      <h3>سجل أسعار التكلفة</h3>
      
      {/* إحصائيات */}
      {stats && (
        <div className="stats-grid">
          <div className="stat-card">
            <label>آخر سعر</label>
            <strong>{stats.lastPrice.toFixed(2)}</strong>
          </div>
          <div className="stat-card">
            <label>المتوسط المرجح</label>
            <strong>{stats.avgPrice.toFixed(2)}</strong>
          </div>
          <div className="stat-card">
            <label>أقل سعر</label>
            <strong>{stats.minPrice.toFixed(2)}</strong>
          </div>
          <div className="stat-card">
            <label>أعلى سعر</label>
            <strong>{stats.maxPrice.toFixed(2)}</strong>
          </div>
          <div className="stat-card">
            <label>التغيير</label>
            <strong className={stats.priceChange >= 0 ? 'positive' : 'negative'}>
              {stats.priceChange.toFixed(1)}%
            </strong>
          </div>
        </div>
      )}

      {/* جدول السجل */}
      <table className="history-table">
        <thead>
          <tr>
            <th>التاريخ</th>
            <th>سعر التكلفة</th>
            <th>الكمية</th>
            <th>المصدر</th>
            <th>الملاحظات</th>
          </tr>
        </thead>
        <tbody>
          {history.map((record) => (
            <tr key={record.id}>
              <td>{new Date(record.date).toLocaleDateString('ar-EG')}</td>
              <td>{record.costPrice.toFixed(2)}</td>
              <td>{record.quantity}</td>
              <td>
                <span className={`badge badge-${record.source.toLowerCase()}`}>
                  {getSourceLabel(record.source)}
                </span>
              </td>
              <td>{record.notes}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function getSourceLabel(source) {
  const labels = {
    'INITIAL': 'تكلفة أولية',
    'PURCHASE': 'فاتورة شراء',
    'ADJUSTMENT': 'تعديل'
  };
  return labels[source] || source;
}
```

## 3. نموذج تعديل هامش الربح

```jsx
function EditProfitMarginForm({ item }) {
  const [profitMargin, setProfitMargin] = useState(item.profitMargin || 15);
  const [newSellPrice, setNewSellPrice] = useState(item.sellPrice);
  const [latestCost, setLatestCost] = useState(0);

  useEffect(() => {
    loadLatestCost();
  }, [item.id]);

  const loadLatestCost = async () => {
    const cost = await getLatestCostPrice(item.id);
    setLatestCost(cost);
    calculateNewPrice(profitMargin, cost);
  };

  const calculateNewPrice = (margin, cost) => {
    const newPrice = cost * (1 + margin / 100);
    setNewSellPrice(newPrice.toFixed(2));
  };

  const handleMarginChange = (e) => {
    const margin = parseFloat(e.target.value) || 0;
    setProfitMargin(margin);
    calculateNewPrice(margin, latestCost);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const result = await updateItem(item.id, { profitMargin });
    if (result.success) {
      alert('تم تحديث هامش الربح وسعر البيع بنجاح');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="profit-margin-form">
      <h3>تعديل هامش الربح</h3>
      
      <div className="info-row">
        <label>آخر سعر تكلفة:</label>
        <strong>{latestCost.toFixed(2)}</strong>
      </div>

      <div className="info-row">
        <label>سعر البيع الحالي:</label>
        <strong>{item.sellPrice.toFixed(2)}</strong>
      </div>

      <div className="form-group">
        <label>هامش الربح الجديد (%):</label>
        <input 
          type="number" 
          value={profitMargin}
          onChange={handleMarginChange}
          min="0"
          step="0.1"
        />
      </div>

      <div className="preview-box">
        <label>سعر البيع الجديد (محسوب):</label>
        <strong className="highlight">{newSellPrice}</strong>
      </div>

      <button type="submit" className="btn-primary">
        تحديث
      </button>
    </form>
  );
}
```

## 4. عرض معلومات الصنف مع السجل

```jsx
function ItemDetailsPage({ itemId }) {
  const [item, setItem] = useState(null);
  const [latestCost, setLatestCost] = useState(0);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    loadItemDetails();
  }, [itemId]);

  const loadItemDetails = async () => {
    const itemData = await getItemById(itemId);
    const cost = await getLatestCostPrice(itemId);
    setItem(itemData);
    setLatestCost(cost);
  };

  if (!item) return <div>جاري التحميل...</div>;

  const actualMargin = latestCost > 0 
    ? ((item.sellPrice - latestCost) / latestCost * 100).toFixed(1)
    : 0;

  return (
    <div className="item-details">
      <h2>{item.name}</h2>
      
      <div className="pricing-section">
        <h3>معلومات التسعير</h3>
        
        <div className="price-grid">
          <div className="price-card">
            <label>آخر سعر تكلفة</label>
            <div className="price-value">{latestCost.toFixed(2)}</div>
            <small>من سجل الأسعار</small>
          </div>

          <div className="price-card highlight">
            <label>سعر البيع</label>
            <div className="price-value">{item.sellPrice.toFixed(2)}</div>
            <small>المرجع الوحيد للبيع</small>
          </div>

          <div className="price-card">
            <label>هامش الربح المستهدف</label>
            <div className="price-value">{item.profitMargin}%</div>
            <small>قابل للتعديل</small>
          </div>

          <div className="price-card">
            <label>هامش الربح الفعلي</label>
            <div className="price-value">{actualMargin}%</div>
            <small>بناءً على آخر تكلفة</small>
          </div>
        </div>

        <button 
          onClick={() => setShowHistory(!showHistory)}
          className="btn-secondary"
        >
          {showHistory ? 'إخفاء' : 'عرض'} سجل الأسعار
        </button>

        {showHistory && <PriceHistoryView itemId={itemId} />}
      </div>
    </div>
  );
}
```

## 5. تنبيهات وإشعارات

```jsx
function PriceChangeAlert({ itemId }) {
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    checkPriceChanges();
  }, [itemId]);

  const checkPriceChanges = async () => {
    const stats = await getItemPriceStats(itemId);
    
    if (stats && Math.abs(stats.priceChange) > 10) {
      setAlert({
        type: stats.priceChange > 0 ? 'warning' : 'info',
        message: `تغير سعر التكلفة بنسبة ${Math.abs(stats.priceChange).toFixed(1)}% ${stats.priceChange > 0 ? 'زيادة' : 'انخفاض'}`
      });
    }
  };

  if (!alert) return null;

  return (
    <div className={`alert alert-${alert.type}`}>
      <i className="icon-alert"></i>
      {alert.message}
    </div>
  );
}
```

## 6. مقارنة الأسعار بين المخازن

```jsx
function LocationPriceComparison({ itemId }) {
  const [comparison, setComparison] = useState([]);

  useEffect(() => {
    loadComparison();
  }, [itemId]);

  const loadComparison = async () => {
    const data = await compareItemPricesByLocation(itemId);
    setComparison(data);
  };

  return (
    <div className="location-comparison">
      <h3>مقارنة الأسعار بين المخازن</h3>
      
      <table>
        <thead>
          <tr>
            <th>المخزن</th>
            <th>عدد السجلات</th>
            <th>آخر سعر</th>
            <th>المتوسط</th>
            <th>الحد الأدنى</th>
            <th>الحد الأقصى</th>
          </tr>
        </thead>
        <tbody>
          {comparison.map((loc) => (
            <tr key={loc.locationId}>
              <td>{loc.locationId}</td>
              <td>{loc.recordCount}</td>
              <td>{loc.lastPrice.toFixed(2)}</td>
              <td>{loc.avgPrice.toFixed(2)}</td>
              <td>{loc.minPrice.toFixed(2)}</td>
              <td>{loc.maxPrice.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

## ملاحظات التصميم

### الألوان المقترحة:

```css
.badge-initial {
  background: #3b82f6; /* أزرق للتكلفة الأولية */
}

.badge-purchase {
  background: #10b981; /* أخضر لفواتير الشراء */
}

.badge-adjustment {
  background: #f59e0b; /* برتقالي للتعديلات */
}

.price-value {
  font-size: 2rem;
  font-weight: bold;
  color: #1f2937;
}

.highlight {
  border: 2px solid #3b82f6;
  background: #eff6ff;
}

.positive {
  color: #10b981;
}

.negative {
  color: #ef4444;
}
```

### رسائل المستخدم:

- ✅ "تم حساب سعر البيع تلقائياً بناءً على التكلفة وهامش الربح"
- ⚠️ "سيتم تحديث سعر البيع تلقائياً مع كل فاتورة شراء جديدة"
- ℹ️ "سعر البيع المعروض هو المرجع الوحيد المستخدم في فواتير البيع"
- 📊 "يمكنك عرض سجل كامل لجميع تغييرات أسعار التكلفة"
