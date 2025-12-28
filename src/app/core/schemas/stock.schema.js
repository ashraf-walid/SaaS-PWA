// src/app/core/schemas/stock.schema.js

const StockSchema = {
    id: "", // itemID + "_" + locationId
    itemId: "",
    locationId: "",
    quantity: 0,
    minQuantity: 0,
    costPrice: 0, // Current average cost at this location
    sellPrice: 0, // Selling price at this location
    lastUpdated: 0
};

export default StockSchema;
