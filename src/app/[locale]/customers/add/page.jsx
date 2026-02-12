'use client';

import AddCustomer from '@/app/features/customers/AddCustomer';
import DashboardLayout from '@/app/components/DashboardLayout';

export default function AddCustomerPage() {
    return (
        <DashboardLayout>
            <AddCustomer />
        </DashboardLayout>
    );
}
