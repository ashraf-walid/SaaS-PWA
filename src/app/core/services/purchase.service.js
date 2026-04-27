// src/app/core/services/purchase.service.js

import { initDB, trackDataChange } from "../../utils/db";
import PurchaseSchema from "../schemas/purchase.schema";
import { validatePurchase } from "../validators/purchase.validator";
import { addLog } from "./log.service";
import { EVENT_TYPES } from "../constants/eventTypes";
import { LOG_SEVERITY } from "../constants/logSeverity";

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

        // Pre-import services
        const { recordMovement } = await import("./stock.service");
        const { addPriceHistory } = await import("./priceHistory.service");

        // 4. Execute Transaction
        const tx = db.transaction([STORE_PURCHASES, STORE_SUPPLIERS, STORE_STOCKS, STORE_ITEMS, STORE_TREASURY, STORE_MOVEMENTS, "price_history"], 'readwrite');

        // A. Save Purchase Invoice
        await tx.objectStore(STORE_PURCHASES).add(purchase);

        // B. Update Inventory for each item in the specific location
        const stockStore = tx.objectStore(STORE_STOCKS);
        const itemStore = tx.objectStore("items");

        for (const pItem of purchase.items) {
            const stockId = `${pItem.itemId}_${locationId}`;
            let stock = await stockStore.get(stockId);
            const item = await itemStore.get(pItem.itemId);

            if (!stock) {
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
            const currentCost = parseFloat(stock.costPrice) || 0;
            const newCost = parseFloat(pItem.purchasePrice) || 0;

            // Calculate weighted average cost
            const totalQty = currentQty + newQty;
            const newAvgCost = totalQty > 0
                ? ((currentQty * currentCost) + (newQty * newCost)) / totalQty
                : newCost;

            // Update stock quantity and cost
            stock.quantity = totalQty;
            stock.costPrice = newAvgCost;

            // Auto-update sell price based on profit margin
            const profitMargin = item?.profitMargin || 15;
            stock.sellPrice = Math.round(newAvgCost * (1 + profitMargin / 100) * 100) / 100;

            // Update item's sell price as well
            if (item) {
                item.sellPrice = stock.sellPrice;
                item.updatedAt = now;
                await itemStore.put(item);
            }

            stock.lastUpdated = now;
            await stockStore.put(stock);

            // Record Price History
            await addPriceHistory({
                itemId: pItem.itemId,
                costPrice: newCost,
                source: 'PURCHASE',
                sourceId: purchase.id,
                locationId: locationId,
                quantity: newQty,
                notes: `فاتورة شراء رقم ${purchase.invoiceNumber}`,
                date: purchase.invoiceDate || now
            }, tx);

            // Record Movement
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
                createdBy: purchase.userId,
                createdAt: now
            });
        }

        await tx.done;
        await trackDataChange();

        await addLog(EVENT_TYPES.PURCHASE_CREATED, {
            purchaseId: purchase.id,
            invoiceNumber: purchase.invoiceNumber,
            amount: grandTotal,
            supplier: purchase.supplierName
        }, LOG_SEVERITY.INFO, 'purchases');

        return { success: true, data: purchase };
    } catch (error) {
        console.error("Add Purchase Error:", error);
        await addLog(EVENT_TYPES.PURCHASE_CREATE_FAILED, {
            error: error.message
        }, LOG_SEVERITY.ERROR, 'purchases');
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
/**
 * Get next purchase invoice number
 */
export async function getNextPurchaseNumber() {
    try {
        const db = await initDB();
        const purchases = await db.getAll(STORE_PURCHASES);
        const count = purchases.length;
        return `PUR-${(count + 1).toString().padStart(5, '0')}`;
    } catch (error) {
        console.error("Get Next Purchase Number Error:", error);
        return `PUR-${Math.floor(1000 + Math.random() * 9000)}`;
    }
}
