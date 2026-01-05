import { Suspense } from 'react';
import AddSale from '@/app/features/sales/AddSale';

export const metadata = {
  title: 'فاتورة مبيعات جديدة | نظام POS',
  description: 'تسجيل عملية بيع جديدة وتحديث المخزن وحسابات العملاء',
};

export default function NewSalePage() {
  return (
      <Suspense fallback={null}>
        <AddSale />
      </Suspense>
  );
}
