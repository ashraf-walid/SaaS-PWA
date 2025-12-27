import AddSupplier from '@/app/features/suppliers/AddSupplier';
import DashboardLayout from '@/app/components/DashboardLayout';

export const metadata = {
    title: 'إضافة مورد جديد | نظام المبيعات والأصناف',
    description: 'إضافة بيانات مورد جديد وتحديد المديونية الافتتاحية',
};

export default function AddSupplierPage() {
    return (
        <DashboardLayout>
            <AddSupplier />
        </DashboardLayout>
    );
}
