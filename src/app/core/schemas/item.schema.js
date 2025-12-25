// src/app/core/schemas/item.schema.js

const ItemSchema = {
  id: "",
  sku: "",
  name: "",
  description: "",
  categoryId: "",

  costPrice: 0,
  sellPrice: 0,
  currency: "EGP",

  quantity: 0,
  minQuantity: 0,
  unit: "pcs",

  isActive: true,
  isDeleted: false,

  createdAt: 0,
  updatedAt: 0,
  createdBy: "",
  updatedBy: ""
};

export default ItemSchema;
