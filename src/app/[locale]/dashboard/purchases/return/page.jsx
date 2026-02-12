'use client';

import { Suspense } from 'react';
import PurchaseReturn from '@/app/features/purchases/PurchaseReturn';

export default function PurchaseReturnPage() {
    return (
        <Suspense fallback={null}>
            <PurchaseReturn />
        </Suspense>
    );
}
