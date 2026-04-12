'use client';

import { Suspense } from 'react';
import AddSale from '@/app/features/sales/AddSale';
import ProtectedRoute from '@/components/ProtectedRoute';

export default function NewSalePage() {
  return (
    <ProtectedRoute resource="sales" action="create">
      <Suspense fallback={null}>
        <AddSale />
      </Suspense>
    </ProtectedRoute>
  );
}
