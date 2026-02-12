'use client';

import AddItem from '@/app/features/items/AddItem';
import DashboardLayout from '@/app/components/DashboardLayout';

export default function AddItemPage() {
  return (
    <DashboardLayout>
      <AddItem />
    </DashboardLayout>
  );
}
