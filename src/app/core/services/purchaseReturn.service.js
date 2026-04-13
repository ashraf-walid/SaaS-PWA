import { initDB, trackDataChange } from "../../utils/db";
import PurchaseReturnSchema from "../schemas/purchaseReturn.schema";
import { addLog } from "./log.service";
import { EVENT_TYPES } from "../../../constants/eventTypes";
import { LOG_SEVERITY } from "../../../constants/logSeverity";

const STORE_PURCHASE_RETURNS = "purchase_returns";
const STORE_PURCHASES = "purchases";
const STORE_SUPPLIERS = "suppliers";
const STORE_TREASURY = "treasury";
const STORE_STOCKS = "stocks";
const STORE_MOVEMENTS = "stock_movements";

/**
 * Add a new purchase return transaction (Atomic)
 */
export async function addPurchaseReturn(rawReturn) {
    try {
        const db = await initDB();
        const now = Date.now();

        const grandTotal = parseFloat(rawReturn.grandTotal) || 0;
        const refundedAmount = parseFloat(rawReturn.refundedAmount) || 0;
        const remainingAmount = grandTotal - refundedAmount;

        const purchaseReturn = {
            ...PurchaseReturnSchema,
            ...rawReturn,
            id: crypto.randomUUID(),
            grandTotal,
            refundedAmount,
            remainingAmount,
            createdAt: now,
            updatedAt: now
        };

        const locationId = purchaseReturn.locationId || 'default';

        // Pre-import stock service
        const { recordMovement } = await import("./stock.service");

        // Execution (Atomic Transaction)
        const tx = db.transaction(
            [STORE_PURCHASE_RETURNS, STORE_PURCHASES, STORE_SUPPLIERS, STORE_TREASURY, STORE_STOCKS, STORE_MOVEMENTS],
            'readwrite'
        );

        // A. Store the Return Invoice
        await tx.objectStore(STORE_PURCHASE_RETURNS).add(purchaseReturn);

        // B. Update Inventory (Decrease Stock) - We are sending items back
        const stockStore = tx.objectStore(STORE_STOCKS);
        for (const rItem of purchaseReturn.items) {
            const stockId = `${rItem.itemId}_${locationId}`;
            const stock = await stockStore.get(stockId);
            const returnQty = parseFloat(rItem.quantity) || 0;

            if (stock) {
                // Ensure we don't go below zero (though application logic should prevent this)
                stock.quantity = Math.max(0, (parseFloat(stock.quantity) || 0) - returnQty);
                stock.lastUpdated = now;
                await stockStore.put(stock);
            }
            // Use console warn if stock not found? Usually strict check before submit is handled in UI.

            // Record Movement (OUT)
            await recordMovement(tx, {
                itemId: rItem.itemId,
                fromLocationId: locationId,
                quantity: returnQty,
                type: 'PURCHASE_RETURN',
                referenceId: purchaseReturn.id,
                description: `مرتجع مشتريات فاتورة رقم ${purchaseReturn.returnNumber}`
            });
        }

        // C. Update Supplier Balance
        // Reduce the debt we owe to the supplier (Debit the supplier account in accounting terms, decreasing Liability)
        if (remainingAmount > 0) {
            const supplierStore = tx.objectStore(STORE_SUPPLIERS);
            const supplier = await supplierStore.get(purchaseReturn.supplierId);
            if (supplier) {
                const currentBalance = parseFloat(supplier.currentBalance) || 0;
                // Assuming currentBalance is "We Owe Them" (Credit Balance)
                supplier.currentBalance = currentBalance - remainingAmount;
                supplier.updatedAt = now;
                await supplierStore.put(supplier);
            }
        }

        // D. Update Treasury (Cash In/Refund)
        if (refundedAmount > 0) {
            const treasuryStore = tx.objectStore(STORE_TREASURY);
            await treasuryStore.add({
                type: 'INCOME', // Money coming back to us
                category: 'PURCHASE_RETURN',
                saleReturnId: purchaseReturn.id, // Re-using field or should add purchaseReturnId? Let's use generic referenceId if possible or just add field. Schema is flexible.
                purchaseReturnId: purchaseReturn.id,
                amount: refundedAmount,
                description: `استرداد نقدي - مرتجع مشتريات ${purchaseReturn.returnNumber}`,
                createdBy: purchaseReturn.userId,
                createdAt: now
            });
        }

        await tx.done;
        await trackDataChange();

        await addLog(EVENT_TYPES.PURCHASE_RETURN_CREATED, {
            returnId: purchaseReturn.id,
            returnNumber: purchaseReturn.returnNumber,
            amount: grandTotal
        }, LOG_SEVERITY.INFO, 'purchases');

        return { success: true, data: purchaseReturn };
    } catch (error) {
        console.error("Add Purchase Return Error:", error);
        return { success: false, errors: ["حدث خطأ أثناء معالجة مرتجع المشتريات"] };
    }
}

export async function getPurchaseReturns() {
    const db = await initDB();
    return db.getAll(STORE_PURCHASE_RETURNS);
}

export async function getPurchaseReturnsByPurchaseId(purchaseId) {
    const db = await initDB();
    const allReturns = await db.getAll(STORE_PURCHASE_RETURNS);
    return allReturns.filter(r => r.purchaseId === purchaseId);
}
export async function getPurchaseReturnById(id) {
    const db = await initDB();
    return db.get(STORE_PURCHASE_RETURNS, id);
}
