import { Suspense } from 'react';
import AddSale from '@/app/features/sales/AddSale';
import DashboardLayout from '@/app/components/DashboardLayout';

export const metadata = {
  title: 'فاتورة مبيعات جديدة | نظام POS',
  description: 'تسجيل عملية بيع جديدة وتحديث المخزن وحسابات العملاء',
};

export default function NewSalePage() {
  return (
    <DashboardLayout>
      <Suspense fallback={null}>
        <AddSale />
      </Suspense>
    </DashboardLayout>
  );
}
