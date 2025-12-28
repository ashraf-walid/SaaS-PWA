// src/app/core/validators/stock.validator.js

export function validateStock(stock) {
    const errors = [];

    if (!stock.itemId) {
        errors.push("معرف الصنف مطلوب");
    }

    if (!stock.locationId) {
        errors.push("معرف الموقع مطلوب");
    }

    if (typeof stock.quantity !== "number" || stock.quantity < 0) {
        errors.push("الكمية يجب أن تكون رقماً غير سالب");
    }

    if (typeof stock.costPrice !== "number" || stock.costPrice < 0) {
        errors.push("سعر التكلفة يجب أن يكون رقماً غير سالب");
    }

    if (typeof stock.sellPrice !== "number" || stock.sellPrice < 0) {
        errors.push("سعر البيع يجب أن يكون رقماً غير سالب");
    }

    return {
        isValid: errors.length === 0,
        errors
    };
}
