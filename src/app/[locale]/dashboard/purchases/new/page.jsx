import { Suspense } from 'react';
import AddPurchase from '@/app/features/purchases/AddPurchase';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Purchases' });

  return {
    title: t('new_invoice_title'),
    description: t('desc'),
  };
}

export default function NewPurchasePage() {
  return (
    <Suspense fallback={null}>
      <AddPurchase />
    </Suspense>
  );
}
