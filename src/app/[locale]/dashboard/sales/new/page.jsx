import { Suspense } from 'react';
import AddSale from '@/app/features/sales/AddSale';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'AddSale' });
  return {
    title: `${t('title')} | نظام POS`,
    description: t('checkout.disclaimer'),
  };
}

export default function NewSalePage() {
  return (
    <Suspense fallback={null}>
      <AddSale />
    </Suspense>
  );
}
