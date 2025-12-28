// src/app/core/services/purchase.service.js

import { initDB } from "../../utils/db";
import PurchaseSchema from "../schemas/purchase.schema";
import { validatePurchase } from "../validators/purchase.validator";

const STORE_PURCHASES = "purchases";
const STORE_SUPPLIERS = "suppliers";
const STORE_STOCKS = "stocks";
const STORE_TREASURY = "treasury";
const STORE_MOVEMENTS = "stock_movements";
const STORE_ITEMS = "items";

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

        const locationId = purchase.locationId || 'default';

        // 3. Validate
        const validation = await validatePurchase(purchase);
        if (!validation.isValid) {
            return { success: false, errors: validation.errors };
        }

        // 4. Execute Transaction
        const tx = db.transaction([STORE_PURCHASES, STORE_SUPPLIERS, STORE_STOCKS, STORE_ITEMS, STORE_TREASURY, STORE_MOVEMENTS, "app-config"], 'readwrite');

        // A. Save Purchase Invoice
        await tx.objectStore(STORE_PURCHASES).add(purchase);

        // B. Update Inventory for each item in the specific location
        const stockStore = tx.objectStore(STORE_STOCKS);
        const itemStore = tx.objectStore("items");

        for (const pItem of purchase.items) {
            const stockId = `${pItem.itemId}_${locationId}`;
            let stock = await stockStore.get(stockId);

            if (!stock) {
                // Get unit conversion or metadata if needed from item, but here we just create stock
                const item = await itemStore.get(pItem.itemId);
                stock = {
                    id: stockId,
                    itemId: pItem.itemId,
                    locationId: locationId,
                    quantity: 0,
                    costPrice: 0,
                    sellPrice: item ? item.sellPrice || 0 : 0
                };
            }

            const currentQty = parseFloat(stock.quantity) || 0;
            const newQty = parseFloat(pItem.quantity) || 0;

            stock.quantity = currentQty + newQty;
            stock.costPrice = parseFloat(pItem.purchasePrice) || 0;
            stock.lastUpdated = now;

            await stockStore.put(stock);

            // Record Movement
            const { recordMovement } = await import("./stock.service");
            await recordMovement(tx, {
                itemId: pItem.itemId,
                toLocationId: locationId,
                quantity: newQty,
                type: 'PURCHASE',
                referenceId: purchase.id,
                description: `شراء فاتورة رقم ${purchase.invoiceNumber}`
            });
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

        // D. Update Treasury (Cash Decrease)
        if (paidAmount > 0) {
            const treasuryStore = tx.objectStore(STORE_TREASURY);
            await treasuryStore.add({
                type: 'EXPENSE',
                category: 'PURCHASE',
                purchaseId: purchase.id,
                amount: paidAmount,
                description: `شراء فاتورة رقم ${purchase.invoiceNumber}`,
                createdAt: now
            });

            const configStore = tx.objectStore('app-config');
            const config = await configStore.get('config');
            if (config) {
                const currentCash = parseFloat(config.cashBalance) || 0;
                config.cashBalance = currentCash - paidAmount;
                await configStore.put(config);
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
