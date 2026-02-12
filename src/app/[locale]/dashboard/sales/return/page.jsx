'use client';

import { Suspense } from 'react';
import SaleReturn from "@/app/features/sales/SaleReturn";

export default function SaleReturnPage() {
  return (
    <Suspense fallback={null}>
      <SaleReturn />
    </Suspense>
  );
}
