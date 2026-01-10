import { Suspense } from 'react';
import PurchaseReturn from '@/app/features/purchases/PurchaseReturn';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({ params }) {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'Returns' });

    return {
        title: t('title_purchases'),
        description: t('search_invoice_desc'),
    };
}

export default function PurchaseReturnPage() {
    return (
        <Suspense fallback={null}>
            <PurchaseReturn />
        </Suspense>
    );
}
