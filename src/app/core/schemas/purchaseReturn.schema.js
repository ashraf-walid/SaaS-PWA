const PurchaseReturnSchema = {
    id: "",
    purchaseId: "", // Link to original purchase
    supplierId: "",
    supplierName: "",
    locationId: "default",
    returnNumber: "", // SR-XXXXX or PR-XXXXX
    returnDate: 0,

    items: [
        {
            itemId: "",
            name: "",
            quantity: 0,
            purchasePrice: 0, // Price at which it was bought
            total: 0
        }
    ],

    subTotal: 0,
    discount: 0, // Discount returned/reversed
    tax: 0,      // Tax returned/reversed
    grandTotal: 0,

    refundedAmount: 0, // Cash received back from supplier
    remainingAmount: 0, // Amount deducted from debt

    notes: "",
    createdAt: 0,
    updatedAt: 0
};

export default PurchaseReturnSchema;
