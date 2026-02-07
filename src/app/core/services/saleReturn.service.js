// src/app/core/services/saleReturn.service.js

import { initDB, trackDataChange } from "../../utils/db";
import SaleReturnSchema from "../schemas/saleReturn.schema";
import { addLog } from "./log.service";
import { EVENT_TYPES } from "../../../constants/eventTypes";
import { LOG_SEVERITY } from "../../../constants/logSeverity";

const STORE_RETURNS = "sale_returns";
const STORE_SALES = "sales";
const STORE_CUSTOMERS = "customers";
const STORE_TREASURY = "treasury";
const STORE_STOCKS = "stocks";
const STORE_MOVEMENTS = "stock_movements";

/**
 * Add a new sales return transaction (Atomic)
 */
export async function addSaleReturn(rawReturn) {
    try {
        const db = await initDB();
        const now = Date.now();

        const grandTotal = parseFloat(rawReturn.grandTotal) || 0;
        const refundedAmount = parseFloat(rawReturn.refundedAmount) || 0;
        const remainingAmount = grandTotal - refundedAmount;

        const saleReturn = {
            ...SaleReturnSchema,
            ...rawReturn,
            id: crypto.randomUUID(),
            grandTotal,
            refundedAmount,
            remainingAmount,
            createdAt: now,
            updatedAt: now
        };

        const locationId = saleReturn.locationId || 'default';

        // Pre-import stock service
        const { recordMovement } = await import("./stock.service");

        // Execution (Atomic Transaction)
        const tx = db.transaction(
            [STORE_RETURNS, STORE_SALES, STORE_CUSTOMERS, STORE_TREASURY, STORE_STOCKS, STORE_MOVEMENTS],
            'readwrite'
        );

        // A. Store the Return Invoice
        await tx.objectStore(STORE_RETURNS).add(saleReturn);

        // B. Update Inventory (Increase Stock)
        const stockStore = tx.objectStore(STORE_STOCKS);
        for (const rItem of saleReturn.items) {
            const stockId = `${rItem.itemId}_${locationId}`;
            const stock = await stockStore.get(stockId);
            const returnQty = parseFloat(rItem.quantity) || 0;

            if (stock) {
                stock.quantity = (parseFloat(stock.quantity) || 0) + returnQty;
                stock.lastUpdated = now;
                await stockStore.put(stock);
            } else {
                // If stock record doesn't exist for some reason, create it
                await stockStore.add({
                    id: stockId,
                    itemId: rItem.itemId,
                    locationId: locationId,
                    quantity: returnQty,
                    lastUpdated: now
                });
            }

            // Record Movement
            await recordMovement(tx, {
                itemId: rItem.itemId,
                fromLocationId: locationId,
                quantity: returnQty,
                type: 'SALE_RETURN',
                referenceId: saleReturn.id,
                description: `مرتجع مبيعات فاتورة رقم ${saleReturn.returnNumber}`
            });
        }

        // C. Update Customer Balance (If not CASH customer)
        // For a return, we DECREASE the customer's debt if it was a credit sale return
        if (saleReturn.customerId !== "CASH" && remainingAmount > 0) {
            const customerStore = tx.objectStore(STORE_CUSTOMERS);
            const customer = await customerStore.get(saleReturn.customerId);
            if (customer) {
                const currentBalance = parseFloat(customer.currentBalance) || 0;
                customer.currentBalance = Math.max(0, currentBalance - remainingAmount);
                customer.updatedAt = now;
                await customerStore.put(customer);
            }
        }

        // D. Update Treasury (Cash Decrease)
        if (refundedAmount > 0) {
            const treasuryStore = tx.objectStore(STORE_TREASURY);
            await treasuryStore.add({
                type: 'EXPENSE', // Money going out
                category: 'SALE_RETURN',
                saleReturnId: saleReturn.id,
                amount: refundedAmount,
                description: `مرتجع مبيعات فاتورة رقم ${saleReturn.returnNumber}`,
                createdAt: now
            });
        }

        await tx.done;
        await trackDataChange();

        await addLog(EVENT_TYPES.SALE_RETURN_CREATED, {
            returnId: saleReturn.id,
            returnNumber: saleReturn.returnNumber,
            amount: grandTotal
        }, LOG_SEVERITY.INFO, 'sales');

        return { success: true, data: saleReturn };
    } catch (error) {
        console.error("Add Sale Return Error:", error);
        return { success: false, errors: ["حدث خطأ أثناء معالجة مرتجع المبيعات"] };
    }
}

export async function getSaleReturns() {
    const db = await initDB();
    return db.getAll(STORE_RETURNS);
}

export async function getSaleReturnById(id) {
    const db = await initDB();
    return db.get(STORE_RETURNS, id);
}

export async function getSaleReturnsBySaleId(saleId) {
    const db = await initDB();
    const allReturns = await db.getAll(STORE_RETURNS);
    return allReturns.filter(r => r.saleId === saleId);
}
