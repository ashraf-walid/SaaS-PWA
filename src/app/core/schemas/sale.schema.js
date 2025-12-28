// src/app/core/schemas/sale.schema.js

const SaleSchema = {
    id: "",
    customerId: "CASH", // Default to virtual cash customer
    customerName: "عميل نقدي",
    locationId: "default", // Location from which items are sold
    invoiceNumber: "",
    invoiceDate: 0,

    items: [
        {
            itemId: "",
            name: "",
            quantity: 0,
            unitPrice: 0,
            costPriceSnapshot: 0, // Profit margin tracking
            total: 0
        }
    ],

    subTotal: 0,
    discount: 0,
    tax: 0,
    grandTotal: 0,

    paidAmount: 0,
    remainingAmount: 0,
    changeDue: 0,

    status: "OPEN", // OPEN | PAID | PARTIAL
    paymentType: "CASH", // CASH | CREDIT | PARTIAL

    notes: "",
    createdAt: 0,
    updatedAt: 0
};

export default SaleSchema;
