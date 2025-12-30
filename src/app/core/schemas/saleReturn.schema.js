// src/app/core/schemas/saleReturn.schema.js

const SaleReturnSchema = {
    id: "",
    saleId: "", // Reference to the original sale invoice
    customerId: "CASH",
    customerName: "عميل نقدي",
    locationId: "default",
    returnNumber: "",
    returnDate: 0,

    items: [
        {
            itemId: "",
            name: "",
            quantity: 0,
            unitPrice: 0,
            total: 0
        }
    ],

    subTotal: 0,
    discount: 0,
    tax: 0,
    grandTotal: 0,

    refundedAmount: 0,
    remainingAmount: 0, // In case of credit return

    status: "COMPLETED", // COMPLETED | PENDING
    paymentType: "CASH", // CASH | CREDIT | PARTIAL

    notes: "",
    createdAt: 0,
    updatedAt: 0
};

export default SaleReturnSchema;
