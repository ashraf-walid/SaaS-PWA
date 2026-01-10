import { Suspense } from 'react';
import SaleReturn from "@/app/features/sales/SaleReturn";
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Returns' });

  return {
    title: t('title_sales'),
    description: t('search_invoice_desc'),
  };
}

export default function SaleReturnPage() {
  return (
    <Suspense fallback={null}>
      <SaleReturn />
    </Suspense>
  );
}
