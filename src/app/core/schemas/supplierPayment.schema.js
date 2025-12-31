// src/app/core/schemas/supplierPayment.schema.js

const SupplierPaymentSchema = {
    id: "",
    supplierId: "",
    supplierName: "",

    amount: 0,
    paymentMethod: "CASH", // CASH | BANK_TRANSFER | CHECK

    // Optional fields for bank transfer
    bankName: "",
    transferReference: "",

    // Optional fields for check
    checkNumber: "",
    checkDate: 0,

    notes: "",
    paymentDate: 0,
    createdAt: 0,
    updatedAt: 0
};

export default SupplierPaymentSchema;
