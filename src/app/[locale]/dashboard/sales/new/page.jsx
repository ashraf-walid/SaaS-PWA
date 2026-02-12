'use client';

import { Suspense } from 'react';
import AddSale from '@/app/features/sales/AddSale';

export default function NewSalePage() {
  return (
    <Suspense fallback={null}>
      <AddSale />
    </Suspense>
  );
}
