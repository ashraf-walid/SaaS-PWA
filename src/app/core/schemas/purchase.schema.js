// src/app/core/schemas/purchase.schema.js
const PurchaseSchema = {
  id: "",
  supplierId: "",
  supplierName: "",
  locationId: "default", // Target location for the items
  invoiceNumber: "",
  invoiceDate: 0,

  items: [
    {
      itemId: "",
      name: "",
      quantity: 0,
      purchasePrice: 0,
      total: 0
    }
  ],

  subTotal: 0,
  discount: 0,
  tax: 0,
  grandTotal: 0,

  paidAmount: 0,
  remainingAmount: 0,

  status: "OPEN", // OPEN | PAID | PARTIAL

  notes: "",
  createdAt: 0,
  updatedAt: 0
};

export default PurchaseSchema;

