'use client';

import { Suspense } from 'react';
import AddPurchase from '@/app/features/purchases/AddPurchase';
import ProtectedRoute from '@/components/ProtectedRoute';

export default function NewPurchasePage() {
  return (
    <ProtectedRoute resource="purchases" action="create">
      <Suspense fallback={null}>
        <AddPurchase />
      </Suspense>
    </ProtectedRoute>
  );
}
