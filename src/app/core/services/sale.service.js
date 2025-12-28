// src/app/core/services/sale.service.js

import { initDB } from "../../utils/db";
import SaleSchema from "../schemas/sale.schema";
import { validateSale } from "../validators/sale.validator";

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
        const sale = {
            ...SaleSchema,
            ...rawSale,
            id: crypto.randomUUID(),
            grandTotal,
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
            return { success: false, errors: validation.errors };
        }

        // 4. Execution (Atomic Transaction)
        const tx = db.transaction([STORE_SALES, STORE_CUSTOMERS, STORE_TREASURY, STORE_STOCKS, STORE_MOVEMENTS, "app-config"], 'readwrite');

        // A. Store the Invoice
        await tx.objectStore(STORE_SALES).add(sale);

        // B. Update Inventory (Reduce Stock at location)
        const stockStore = tx.objectStore(STORE_STOCKS);
        for (const sItem of sale.items) {
            const stockId = `${sItem.itemId}_${locationId}`;
            const stock = await stockStore.get(stockId);
            const saleQty = parseFloat(sItem.quantity) || 0;
            const currentQty = stock ? (parseFloat(stock.quantity) || 0) : 0;

            if (currentQty < saleQty) {
                throw new Error(`الكمية غير كافية في هذا المخزن للصنف ${sItem.name || sItem.itemId}`);
            }

            stock.quantity = currentQty - saleQty;
            stock.lastUpdated = now;
            await stockStore.put(stock);

            // Record Movement
            const { recordMovement } = await import("./stock.service");
            await recordMovement(tx, {
                itemId: sItem.itemId,
                fromLocationId: locationId,
                quantity: saleQty,
                type: 'SALE',
                referenceId: sale.id,
                description: `بيع فاتورة رقم ${sale.invoiceNumber}`
            });
        }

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
                createdAt: now
            });

            // Note: We don't have a global balance record in a store yet, 
            // but we log the entry. We can calculate total later or add a 'config' balance update.
            const configStore = tx.objectStore('app-config');
            const config = await configStore.get('config');
            if (config) {
                const currentCash = parseFloat(config.cashBalance) || 0;
                config.cashBalance = currentCash + cashAmount;
                await configStore.put(config);
            }
        }

        await tx.done;

        return { success: true, data: sale };
    } catch (error) {
        console.error("Add Sale Error:", error);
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
