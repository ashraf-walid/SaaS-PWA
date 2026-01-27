import AddCustomer from '@/app/features/customers/AddCustomer';
import DashboardLayout from '@/app/components/DashboardLayout';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({ params }) {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'AddCustomer' });
    return {
        title: `${t('title')} | نظام POS`,
        description: t('description'),
    };
}

export default function AddCustomerPage() {
    return (
        <DashboardLayout>
            <AddCustomer />
        </DashboardLayout>
    );
}
