import { Suspense } from 'react';
import AddPurchase from '@/app/features/purchases/AddPurchase';

export const metadata = {
  title: 'فاتورة شراء جديدة | نظام المبيعات',
  description: 'تسجيل فاتورة شراء جديدة وتحديث المخزون وحساب المورد',
};

export default function NewPurchasePage() {
  return (
      <Suspense fallback={null}>
        <AddPurchase />
      </Suspense>
  );
}
