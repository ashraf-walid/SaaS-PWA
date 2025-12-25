// src/app/core/validators/item.validator.js

// Validate item data before any storage or business action
export function validateItem(item) {
  const errors = [];

  // Required fields
  if (!item.name || item.name.trim() === "") {
    errors.push("Item name is required");
  }

  if (!item.sku || item.sku.trim() === "") {
    errors.push("SKU is required");
  }

  if (!item.categoryId) {
    errors.push("Category is required");
  }

  // Pricing rules
  if (typeof item.costPrice !== "number" || item.costPrice < 0) {
    errors.push("Cost price must be a positive number");
  }

  if (typeof item.sellPrice !== "number" || item.sellPrice < 0) {
    errors.push("Sell price must be a positive number");
  }

  if (item.sellPrice < item.costPrice) {
    errors.push("Sell price cannot be less than cost price");
  }

  // Inventory rules
  if (!Number.isInteger(item.quantity) || item.quantity < 0) {
    errors.push("Quantity must be a non-negative integer");
  }

  if (!Number.isInteger(item.minQuantity) || item.minQuantity < 0) {
    errors.push("Min quantity must be a non-negative integer");
  }

  // Unit check
  if (!item.unit || item.unit.trim() === "") {
    errors.push("Unit is required");
  }

  // Status flags
  if (typeof item.isActive !== "boolean") {
    errors.push("isActive must be boolean");
  }

  if (typeof item.isDeleted !== "boolean") {
    errors.push("isDeleted must be boolean");
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}
