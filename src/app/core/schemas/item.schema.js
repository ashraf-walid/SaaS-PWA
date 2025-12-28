// src/app/core/schemas/item.schema.js

const ItemSchema = {
  id: "",
  sku: "",
  name: "",
  description: "",
  categoryId: "",
  unit: "pcs",
  
  isActive: true,
  isDeleted: false,

  createdAt: 0,
  updatedAt: 0
};

export default ItemSchema;
