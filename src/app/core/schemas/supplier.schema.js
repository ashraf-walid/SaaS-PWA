// src/app/core/schemas/supplier.schema.js

const SupplierSchema = {
    id: "",
    name: "",
    phone: "",
    email: "",
    address: "",
    companyName: "",

    openingBalance: 0,
    balanceType: "CREDIT", 
    currentBalance: 0, 

    isActive: true,
    createdAt: 0,
    updatedAt: 0
};

export default SupplierSchema;
