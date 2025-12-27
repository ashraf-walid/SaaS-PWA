// src/app/core/services/purchase.service.js

import { initDB } from "../../utils/db";
import PurchaseSchema from "../schemas/purchase.schema";
import { validatePurchase } from "../validators/purchase.validator";

const STORE_PURCHASES = "purchases";
const STORE_ITEMS = "items";
const STORE_SUPPLIERS = "suppliers";

/**
 * Add a new purchase transaction
 * This handles invoice saving, inventory updates, and supplier balance updates.
 */
export async function addPurchase(rawPurchase) {
    try {
        const db = await initDB();
        const now = Date.now();

        // 1. Calculate Status and Remaining Amount
        let status = "OPEN";
        const grandTotal = rawPurchase.grandTotal || 0;
        const paidAmount = rawPurchase.paidAmount || 0;
        const remainingAmount = grandTotal - paidAmount;

        if (paidAmount === grandTotal) {
            status = "PAID";
        } else if (paidAmount > 0 && paidAmount < grandTotal) {
            status = "PARTIAL";
        } else if (paidAmount === 0) {
            status = "OPEN";
        }

        // 2. Prepare Purchase Object
        const purchase = {
            ...PurchaseSchema,
            ...rawPurchase,
            id: crypto.randomUUID(),
            remainingAmount,
            status,
            createdAt: now,
            updatedAt: now
        };

        // 3. Validate
        const validation = await validatePurchase(purchase);
        if (!validation.isValid) {
            return { success: false, errors: validation.errors };
        }

        // 4. Execute Transaction
        const tx = db.transaction([STORE_PURCHASES, STORE_ITEMS, STORE_SUPPLIERS], 'readwrite');

        // A. Save Purchase Invoice
        await tx.objectStore(STORE_PURCHASES).add(purchase);

        // B. Update Inventory for each item
        const itemStore = tx.objectStore(STORE_ITEMS);
        for (const pItem of purchase.items) {
            const item = await itemStore.get(pItem.itemId);
            if (item) {
                item.quantity = (item.quantity || 0) + pItem.quantity;
                item.costPrice = pItem.purchasePrice; // Update to last purchase price
                item.updatedAt = now;
                await itemStore.put(item);
            }
        }

        // C. Update Supplier Balance
        if (remainingAmount > 0) {
            const supplierStore = tx.objectStore(STORE_SUPPLIERS);
            const supplier = await supplierStore.get(purchase.supplierId);
            if (supplier) {
                supplier.currentBalance = (supplier.currentBalance || 0) + remainingAmount;
                supplier.updatedAt = now;
                await supplierStore.put(supplier);
            }
        }

        await tx.done;

        return { success: true, data: purchase };
    } catch (error) {
        console.error("Add Purchase Error:", error);
        return { success: false, errors: ["حدث خطأ أثناء معالجة عملية الشراء (Error processing purchase)"] };
    }
}

/**
 * Get all purchases
 */
export async function getPurchases() {
    const db = await initDB();
    return db.getAll(STORE_PURCHASES);
}

/**
 * Get purchase by ID
 */
export async function getPurchaseById(id) {
    const db = await initDB();
    return db.get(STORE_PURCHASES, id);
}
