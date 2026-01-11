import { Suspense } from 'react';
import AddPurchase from '@/app/features/purchases/AddPurchase';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({ params: { locale } }) {
  const t = await getTranslations({ locale, namespace: 'AddPurchase' });
  return {
    title: `${t('title')} | نظام POS`,
    description: t('description'),
  };
}

export default function NewPurchasePage() {
  return (
    <Suspense fallback={null}>
      <AddPurchase />
    </Suspense>
  );
}
