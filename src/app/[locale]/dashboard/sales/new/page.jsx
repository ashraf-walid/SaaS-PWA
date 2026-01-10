import { Suspense } from 'react';
import AddSale from '@/app/features/sales/AddSale';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Sales' });

  return {
    title: t('new_invoice_title'),
    description: t('desc'),
  };
}

export default function NewSalePage() {
  return (
    <Suspense fallback={null}>
      <AddSale />
    </Suspense>
  );
}
