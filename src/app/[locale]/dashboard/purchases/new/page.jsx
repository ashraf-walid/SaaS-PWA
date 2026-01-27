import { Suspense } from 'react';
import AddPurchase from '@/app/features/purchases/AddPurchase';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'AddPurchase' });
  const appName = locale === 'ar' ? 'نظام POS' : 'POS System';
  return {
    title: `${t('title')} | ${appName}`,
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
