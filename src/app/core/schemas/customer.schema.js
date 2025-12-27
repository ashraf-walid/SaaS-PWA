// src/app/core/schemas/customer.schema.js

const CustomerSchema = {
    id: "",
    name: "",
    phone: "",
    email: "",
    address: "",

    openingBalance: 0,
    balanceType: "DEBIT", 
    currentBalance: 0, 

    isActive: true,
    createdAt: 0,
    updatedAt: 0
};

export default CustomerSchema;
