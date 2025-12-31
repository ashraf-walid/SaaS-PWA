// src/app/core/validators/item.validator.js

// Validate descriptive item data
export function validateItem(item) {
  const errors = [];

  if (!item.name || item.name.trim() === "") {
    errors.push("اسم الصنف مطلوب");
  }

  // if (!item.categoryId) {
  //   errors.push("التصنيف مطلوب");
  // }

  if (!item.unit || item.unit.trim() === "") {
    errors.push("وحدة القياس مطلوبة");
  }

  if (typeof item.isActive !== "boolean") {
    errors.push("حالة النشاط يجب أن تكون قيمة منطقية");
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}
