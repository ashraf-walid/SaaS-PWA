import { Suspense } from 'react';
import PurchaseReturn from '@/app/features/purchases/PurchaseReturn';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({ params }) {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'Purchases' });
    const appName = locale === 'ar' ? 'نظام POS' : 'POS System';
    return {
        title: `${t('return_title')} | ${appName}`,
        description: t('description'),
    };
}

export default function PurchaseReturnPage() {
    return (
        <Suspense fallback={null}>
            <PurchaseReturn />
        </Suspense>
    );
}
