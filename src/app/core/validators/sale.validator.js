// src/app/core/validators/sale.validator.js

import { getItemById } from "../services/item.service";
import { getCustomerById } from "../services/customer.service";
import { getStock } from "../services/stock.service";

/**
 * Validates a sale transaction
 */
export async function validateSale(sale) {
    const errors = [];
    const locationId = sale.locationId || 'default';

    // 1. Customer Validation
    if (sale.customerId !== "CASH") {
        const customer = await getCustomerById(sale.customerId);
        if (!customer) {
            errors.push("العميل المختار غير موجود");
        }
    }

    // 2. Items Validation
    if (!sale.items || !Array.isArray(sale.items) || sale.items.length === 0) {
        errors.push("يجب إضافة صنف واحد على الأقل");
    } else {
        for (let i = 0; i < sale.items.length; i++) {
            const saleItem = sale.items[i];
            
            if (!saleItem.itemId) {
                errors.push(`الصنف رقم ${i+1} غير صحيح`);
                continue;
            }

            const item = await getItemById(saleItem.itemId);
            if (!item) {
                errors.push(`الصنف "${saleItem.name}" غير موجود في النظام`);
                continue;
            }

            // Get stock for this specific location
            const stock = await getStock(saleItem.itemId, locationId);

            // A. Check Quantity > 0
            if (parseFloat(saleItem.quantity) <= 0) {
                errors.push(`كمية الصنف "${saleItem.name}" يجب أن تكون أكبر من صفر`);
            }

            // B. Check Stock Availability
            if (parseFloat(stock.quantity) < parseFloat(saleItem.quantity)) {
                errors.push(`الكمية المطلوبة من "${saleItem.name}" غير متوفرة في هذا الفرع (المتوفر: ${stock.quantity})`);
            }

            // C. Check Sale Price vs Cost Price
            const currentCostPrice = parseFloat(stock.costPrice) || 0;
            const salePrice = parseFloat(saleItem.unitPrice) || 0;

            if (salePrice < currentCostPrice) {
                errors.push(`لا يمكن بيع "${saleItem.name}" بسعر (${salePrice}) أقل من سعر التكلفة (${currentCostPrice})`);
            }
        }
    }

    // 3. Financial Validation
    if (sale.grandTotal < 0) {
        errors.push("المبلغ الإجمالي لا يمكن أن يكون سالباً");
    }

    if (sale.paidAmount < 0) {
        errors.push("المبلغ المدفوع لا يمكن أن يكون سالباً");
    }

    if (sale.paidAmount > sale.grandTotal) {
        errors.push("لا يمكن تحصيل مبلغ أكبر من إجمالي الفاتورة");
    }

    return {
        isValid: errors.length === 0,
        errors
    };
}
