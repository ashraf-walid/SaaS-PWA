// src/app/core/constants/reconciliationReasons.js

export const RECONCILIATION_REASONS = [
  { value: 'DAMAGED', labelAr: 'تالف', labelEn: 'Damaged' },
  { value: 'EXPIRED', labelAr: 'منتهي الصلاحية', labelEn: 'Expired' },
  { value: 'THEFT', labelAr: 'سرقة/فقدان', labelEn: 'Theft/Loss' },
  { value: 'COUNTING_ERROR', labelAr: 'خطأ في العد السابق', labelEn: 'Counting Error' },
  { value: 'SYSTEM_ERROR', labelAr: 'خطأ في التسجيل', labelEn: 'System Error' },
  { value: 'RETURNED_DEFECTIVE', labelAr: 'مرتجع معيب', labelEn: 'Returned Defective' },
  { value: 'SAMPLES', labelAr: 'عينات', labelEn: 'Samples' },
  { value: 'INTERNAL_USE', labelAr: 'استخدام داخلي', labelEn: 'Internal Use' },
  { value: 'FOUND', labelAr: 'عثور على كمية إضافية', labelEn: 'Found Additional Quantity' },
  { value: 'OTHER', labelAr: 'أخرى', labelEn: 'Other' }
];
