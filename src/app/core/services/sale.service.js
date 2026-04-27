// src/app/core/services/sale.service.js

import { initDB, trackDataChange } from "../../utils/db";
import SaleSchema from "../schemas/sale.schema";
import { validateSale } from "../validators/sale.validator";
import { addLog } from "./log.service";
import { EVENT_TYPES } from "../constants/eventTypes";
import { LOG_SEVERITY } from "../constants/logSeverity";

const STORE_SALES = "sales";
const STORE_CUSTOMERS = "customers";
const STORE_TREASURY = "treasury";
const STORE_STOCKS = "stocks";
const STORE_MOVEMENTS = "stock_movements";

/**
 * Add a new sale transaction (Atomic)
 * This handles inventory reduction, treasury updates, and customer balance updates.
 */
export async function addSale(rawSale) {
    try {
        const db = await initDB();
        const now = Date.now();

        // 1. Calculations & Sanity Check
        const grandTotal = parseFloat(rawSale.grandTotal) || 0;
        const paidAmount = parseFloat(rawSale.paidAmount) || 0;

        let remainingAmount = 0;
        let changeDue = 0;
        let status = "OPEN";
        let totalCost = 0;
        let totalProfit = 0;

        if (paidAmount >= grandTotal) {
            status = "PAID";
            changeDue = paidAmount - grandTotal;
            remainingAmount = 0;
        } else if (paidAmount > 0) {
            status = "PARTIAL";
            remainingAmount = grandTotal - paidAmount;
            changeDue = 0;
        } else {
            status = "OPEN";
            remainingAmount = grandTotal;
            changeDue = 0;
        }

        // 2. Prepare Sale Object
        // Extract the calculated fields to avoid being overwritten by rawSale
        const {
            grandTotal: _,
            paidAmount: __,
            remainingAmount: ___,
            changeDue: ____,
            status: _____,
            ...safeRawSale
        } = rawSale;

        const sale = {
            ...SaleSchema,
            ...safeRawSale,  // Spread safe properties (no calculated fields)
            id: crypto.randomUUID(),
            grandTotal,       // Use calculated values
            paidAmount,
            remainingAmount,
            changeDue,
            status,
            createdAt: now,
            updatedAt: now
        };

        const locationId = sale.locationId || 'default';

        // 3. Validation
        const validation = await validateSale(sale);
        if (!validation.isValid) {
            await addLog(EVENT_TYPES.SALE_CREATE_FAILED, {
                reason: 'Validation Failed',
                errors: validation.errors,
                customer: sale.customerName
            }, LOG_SEVERITY.WARNING, 'sales');
            return { success: false, errors: validation.errors };
        }

        // Pre-import stock service to avoid closing the transaction due to await import()
        const { recordMovement } = await import("./stock.service");

        // 4. Execution (Atomic Transaction)
        const tx = db.transaction([STORE_SALES, STORE_CUSTOMERS, STORE_TREASURY, STORE_STOCKS, STORE_MOVEMENTS], 'readwrite');

        // A. Update Inventory (Reduce Stock at location) and Calculate Profit
        const stockStore = tx.objectStore(STORE_STOCKS);
        for (const sItem of sale.items) {
            const stockId = `${sItem.itemId}_${locationId}`;
            const stock = await stockStore.get(stockId);
            const saleQty = parseFloat(sItem.quantity) || 0;
            const currentQty = stock ? (parseFloat(stock.quantity) || 0) : 0;

            if (currentQty < saleQty) {
                // We don't log here because the transaction will abort and we catch it below
                throw new Error(`الكمية غير كافية في هذا المخزن للصنف ${sItem.name || sItem.itemId}`);
            }

            // Profit Calculation
            const currentItemCost = parseFloat(stock.costPrice) || 0;
            sItem.costPriceSnapshot = currentItemCost;

            const itemPrice = parseFloat(sItem.unitPrice) || 0;
            const itemProfit = (itemPrice - currentItemCost) * saleQty;

            totalCost += (currentItemCost * saleQty);
            totalProfit += itemProfit;

            stock.quantity = currentQty - saleQty;
            stock.lastUpdated = now;
            await stockStore.put(stock);

            // Record Movement
            await recordMovement(tx, {
                itemId: sItem.itemId,
                fromLocationId: locationId,
                quantity: saleQty,
                type: 'SALE',
                referenceId: sale.id,
                description: `بيع فاتورة رقم ${sale.invoiceNumber}`
            });
        }

        sale.totalCost = parseFloat(totalCost.toFixed(2));
        sale.totalProfit = parseFloat(totalProfit.toFixed(2));

        // B. Store the Invoice (After profit is calculated and attached to sale)
        await tx.objectStore(STORE_SALES).add(sale);

        // C. Update Customer Balance (If not CASH customer)
        if (sale.customerId !== "CASH" && remainingAmount > 0) {
            const customerStore = tx.objectStore(STORE_CUSTOMERS);
            const customer = await customerStore.get(sale.customerId);
            if (customer) {
                const currentBalance = parseFloat(customer.currentBalance) || 0;
                customer.currentBalance = currentBalance + remainingAmount;
                customer.updatedAt = now;
                await customerStore.put(customer);
            }
        }

        // D. Update Treasury (Cash Increase)
        if (paidAmount > 0) {
            const actualCashIncrease = paidAmount - changeDue; // If they paid 100 on 80, only 80 goes to treasury
            const cashAmount = Math.min(paidAmount, grandTotal); // Or simply paidAmount - changeDue

            const treasuryStore = tx.objectStore(STORE_TREASURY);
            await treasuryStore.add({
                type: 'INCOME',
                category: 'SALE',
                saleId: sale.id,
                amount: cashAmount,
                description: `بيع فاتورة رقم ${sale.invoiceNumber}`,
                createdBy: sale.userId,
                assignedTo: sale.assignedUserId || sale.userId, // Use assigned user if provided
                createdAt: now
            });
        }

        await tx.done;
        trackDataChange();

        // Log Success
        await addLog(EVENT_TYPES.SALE_CREATED, {
            saleId: sale.id,
            invoiceNumber: sale.invoiceNumber,
            amount: grandTotal,
            by: sale.userId || 'Unknown'
        }, LOG_SEVERITY.INFO, 'sales');

        return { success: true, data: sale };
    } catch (error) {
        console.error("Add Sale Error:", error);

        await addLog(EVENT_TYPES.SALE_CREATE_FAILED, {
            reason: 'Exception',
            error: error.message,
            stack: error.stack
        }, LOG_SEVERITY.ERROR, 'sales');

        return { success: false, errors: ["حدث خطأ أثناء معالجة عملية البيع"] };
    }
}

/**
 * Get all sales
 */
export async function getSales() {
    const db = await initDB();
    return db.getAll(STORE_SALES);
}

/**
 * Get sale by ID
 */
export async function getSaleById(id) {
    const db = await initDB();
    return db.get(STORE_SALES, id);
}
/**
 * Get next invoice number
 */
export async function getNextInvoiceNumber() {
    try {
        const db = await initDB();
        const sales = await db.getAll(STORE_SALES);
        const count = sales.length;
        // Return next number formatted as SQ-XXXXXX
        return `SQ-${(count + 1).toString().padStart(6, '0')}`;
    } catch (error) {
        console.error("Get Next Invoice Number Error:", error);
        return `SQ-${Math.floor(100000 + Math.random() * 900000)}`;
    }
}
