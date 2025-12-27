// src/app/core/schemas/supplier.schema.js

const SupplierSchema = {
    id: "",
    name: "",
    phone: "",
    email: "",
    address: "",
    companyName: "",

    openingBalance: 0,
    balanceType: "DEBIT", // DEBIT (له - رصيد لديه) or CREDIT (عليه - رصيد لنا)
    currentBalance: 0, // System field

    isActive: true,
    createdAt: 0,
    updatedAt: 0
};

export default SupplierSchema;
