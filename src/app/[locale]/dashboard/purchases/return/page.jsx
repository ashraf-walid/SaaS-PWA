'use client';

import { Suspense } from 'react';
import PurchaseReturn from '@/app/features/purchases/PurchaseReturn';


export default function PurchaseReturnPage() {
    return (
        <Suspense fallback={
            <div className="flex flex-col items-center justify-center min-h-100 text-muted-foreground">
                <div className="w-10 h-10 animate-spin mb-4 text-primary border-4 border-current border-t-transparent rounded-full" />
                <p className="animate-pulse">Loading Return Form...</p>
            </div>
        }>
            <PurchaseReturn />
        </Suspense>
    );
}
