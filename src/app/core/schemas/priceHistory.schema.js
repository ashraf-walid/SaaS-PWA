// src/app/core/schemas/priceHistory.schema.js

const PriceHistorySchema = {
  id: "",
  itemId: "",
  costPrice: 0,
  source: "INITIAL", // INITIAL, PURCHASE, ADJUSTMENT
  sourceId: null, // Reference to purchase ID or null for initial
  locationId: "default",
  quantity: 0, // Quantity purchased at this price (for weighted average)
  notes: "",
  date: 0,
  createdAt: 0
};

export default PriceHistorySchema;
