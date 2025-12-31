export const CustomerPaymentSchema = {
    id: '', // UUID
    customerId: '',
    customerName: '',
    amount: 0,
    paymentMethod: 'CASH', // CASH, BANK_TRANSFER, CHECK
    paymentDate: '', // ISO Date String

    // Method Specific Details
    bankName: '',
    transferReference: '',
    checkNumber: '',
    checkDate: '',

    notes: '',

    createdAt: 0,
    updatedAt: 0
};
