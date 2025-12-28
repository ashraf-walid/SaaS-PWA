// src/app/core/schemas/stockMovement.schema.js

const StockMovementSchema = {
    id: "",
    itemId: "",
    fromLocationId: null, // null for initial stock or purchase
    toLocationId: null,   // null for sales
    quantity: 0,
    type: "PURCHASE", // PURCHASE | SALE | TRANSFER | INITIAL | ADJUSTMENT
    referenceId: "", // Sale ID, Purchase ID, etc.
    description: "",
    createdAt: 0
};

export default StockMovementSchema;
