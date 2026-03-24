// src/app/core/validators/purchase.validator.js

import { getSupplierById } from "../services/supplier.service";
import { getItemById } from "../services/item.service";

export async function validatePurchase(purchase) {
    const errors = [];

    // 1. Supplier Exists
    if (!purchase.supplierId) {
        errors.push("يجب اختيار مورد (Supplier is required)");
    } else if (purchase.supplierId !== "CASH") {
        const supplier = await getSupplierById(purchase.supplierId);
        if (!supplier) {
            errors.push("المورد المختار غير موجود (Supplier not found)");
        }
    }

    // 2. At Least One Item
    if (!purchase.items || !Array.isArray(purchase.items) || purchase.items.length === 0) {
        errors.push("يجب إضافة صنف واحد على الأقل (At least one item is required)");
    } else {
        // 3. Correct Quantities and Prices
        for (let i = 0; i < purchase.items.length; i++) {
            const item = purchase.items[i];
            if (!item.itemId) {
                errors.push(`الصنف رقم ${i + 1} غير صحي (Item ID is missing for item ${i + 1})`);
                continue;
            }

            const dbItem = await getItemById(item.itemId);
            if (!dbItem) {
                errors.push(`الصنف "${item.name || item.itemId}" غير موجود في النظام`);
            }

            if (item.quantity <= 0) {
                errors.push(`كمية الصنف "${item.name}" يجب أن تكون أكبر من صفر`);
            }

            if (item.purchasePrice < 0) {
                errors.push(`سعر شراء الصنف "${item.name}" لا يمكن أن يكون سالباً`);
            }
        }
    }

    // 4. Payment <= Total
    if (purchase.paidAmount < 0) {
        errors.push("المبلغ المدفوع لا يمكن أن يكون سالباً");
    }

    if (purchase.paidAmount > purchase.grandTotal) {
        errors.push("المبلغ المدفوع لا يمكن أن يكون أكبر من إجمالي الفاتورة");
    }

    return {
        isValid: errors.length === 0,
        errors
    };
}
