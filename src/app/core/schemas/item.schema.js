// src/app/core/schemas/item.schema.js

const ItemSchema = {
  id: "",
  sku: "",
  name: "",
  description: "",
  categoryId: "",
  unit: "pcs",
  // costPrice removed - now tracked in price_history
  sellPrice: 0, // Auto-calculated from latest cost + 15%
  profitMargin: 15, // Default profit margin percentage
  isActive: true,
  isDeleted: false,

  createdAt: 0,
  updatedAt: 0
};

export default ItemSchema;
