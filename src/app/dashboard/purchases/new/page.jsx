import { Suspense } from 'react';
import AddPurchase from '@/app/features/purchases/AddPurchase';
import DashboardLayout from '@/app/components/DashboardLayout';

export const metadata = {
  title: 'فاتورة شراء جديدة | نظام المبيعات',
  description: 'تسجيل فاتورة شراء جديدة وتحديث المخزون وحساب المورد',
};

export default function NewPurchasePage() {
  return (
    <DashboardLayout>
      <Suspense fallback={null}>
        <AddPurchase />
      </Suspense>
    </DashboardLayout>
  );
}
