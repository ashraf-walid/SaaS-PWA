// src/app/core/schemas/reconciliation.schema.js

const ReconciliationSchema = {
  id: "",
  itemId: "",
  itemName: "",
  locationId: "",
  systemQuantity: 0,      // الكمية في النظام
  physicalQuantity: 0,    // الكمية الفعلية
  difference: 0,          // الفرق
  reason: "",             // سبب الفرق
  notes: "",              // ملاحظات
  costPrice: 0,           // سعر التكلفة وقت التسوية
  totalValue: 0,          // قيمة الفرق (difference × costPrice)
  createdAt: 0,
  createdBy: ""
};

export default ReconciliationSchema;
