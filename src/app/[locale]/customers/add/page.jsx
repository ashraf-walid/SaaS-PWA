import AddCustomer from '@/app/features/customers/AddCustomer';
import DashboardLayout from '@/app/components/DashboardLayout';

export const metadata = {
    title: 'إضافة عميل جديد | نظام المبيعات',
    description: 'قم بإضافة عميل جديد إلى قاعدة البيانات وتحديد الرصيد الافتتاحي',
};

export default function AddCustomerPage() {
    return (
        <DashboardLayout>
            <AddCustomer />
        </DashboardLayout>
    );
}
