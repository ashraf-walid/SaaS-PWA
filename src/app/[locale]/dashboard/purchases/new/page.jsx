'use client';

import { Suspense } from 'react';
import AddPurchase from '@/app/features/purchases/AddPurchase';

export default function NewPurchasePage() {
  return (
    <Suspense fallback={null}>
      <AddPurchase />
    </Suspense>
  );
}
