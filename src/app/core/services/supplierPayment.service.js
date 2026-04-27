// src/app/core/services/supplierPayment.service.js

import { initDB, trackDataChange } from "../../utils/db";
import SupplierPaymentSchema from "../schemas/supplierPayment.schema";
import { validateSupplierPayment } from "../validators/supplierPayment.validator";
import { addLog } from "./log.service";
import { EVENT_TYPES } from "../constants/eventTypes";
import { LOG_SEVERITY } from "../constants/logSeverity";

const STORE_PAYMENTS = "supplier_payments";
const STORE_SUPPLIERS = "suppliers";
const STORE_TREASURY = "treasury";

/**
 * Add a new supplier payment
 * This handles supplier balance reduction and treasury updates
 */
export async function addSupplierPayment(rawPayment) {
    try {
        const db = await initDB();
        const now = Date.now();

        // Prepare payment object
        const payment = {
            ...SupplierPaymentSchema,
            ...rawPayment,
            id: crypto.randomUUID(),
            amount: parseFloat(rawPayment.amount) || 0,
            paymentDate: rawPayment.paymentDate || now,
            checkDate: rawPayment.checkDate || 0,
            createdAt: now,
            updatedAt: now
        };

        // Validation
        const validation = validateSupplierPayment(payment);
        if (!validation.isValid) {
            return { success: false, errors: validation.errors };
        }

        // Start transaction
        const tx = db.transaction([STORE_PAYMENTS, STORE_SUPPLIERS, STORE_TREASURY], 'readwrite');

        // A. Store the payment
        await tx.objectStore(STORE_PAYMENTS).add(payment);

        // B. Update supplier balance (reduce the debt we owe them)
        const supplierStore = tx.objectStore(STORE_SUPPLIERS);
        const supplier = await supplierStore.get(payment.supplierId);

        if (!supplier) {
            throw new Error("المورد غير موجود");
        }

        // Reduce supplier balance (we're paying them, so our debt decreases)
        const currentBalance = parseFloat(supplier.currentBalance) || 0;
        const newBalance = currentBalance - payment.amount;

        // Update balance type if needed
        let newBalanceType = supplier.balanceType;
        if (newBalance < 0) {
            // If balance becomes negative, we switch from DEBIT to CREDIT (or vice versa)
            newBalanceType = supplier.balanceType === "DEBIT" ? "CREDIT" : "DEBIT";
        }

        supplier.currentBalance = Math.abs(newBalance);
        supplier.balanceType = newBalanceType;
        supplier.updatedAt = now;

        await supplierStore.put(supplier);

        // C. Update Treasury (Cash decrease for cash payments)
        if (payment.paymentMethod === "CASH") {
            const treasuryStore = tx.objectStore(STORE_TREASURY);
            await treasuryStore.add({
                type: 'EXPENSE',
                category: 'SUPPLIER_PAYMENT',
                supplierId: payment.supplierId,
                paymentId: payment.id,
                amount: payment.amount,
                description: `دفعة للمورد ${payment.supplierName}`,
                createdBy: payment.userId,
                assignedTo: payment.assignedUserId || payment.userId,
                createdAt: now
            });
        }

        await tx.done;
        await trackDataChange();

        await addLog(EVENT_TYPES.SUPPLIER_PAYMENT_CREATED, {
            paymentId: payment.id,
            supplierId: payment.supplierId,
            supplierName: payment.supplierName,
            amount: payment.amount
        }, LOG_SEVERITY.INFO, 'suppliers');

        return { success: true, data: payment };
    } catch (error) {
        console.error("Add Supplier Payment Error:", error);
        return { success: false, errors: [error.message || "حدث خطأ أثناء معالجة الدفعة"] };
    }
}

/**
 * Get all supplier payments
 */
export async function getSupplierPayments() {
    const db = await initDB();
    return db.getAll(STORE_PAYMENTS);
}

/**
 * Get payments for a specific supplier
 */
export async function getSupplierPaymentsBySupplierId(supplierId) {
    const db = await initDB();
    const allPayments = await db.getAll(STORE_PAYMENTS);
    return allPayments.filter(p => p.supplierId === supplierId);
}

/**
 * Get payment by ID
 */
export async function getSupplierPaymentById(id) {
    const db = await initDB();
    return db.get(STORE_PAYMENTS, id);
}

/**
 * Delete a supplier payment (with rollback)
 */
export async function deleteSupplierPayment(id) {
    try {
        const db = await initDB();
        const payment = await db.get(STORE_PAYMENTS, id);

        if (!payment) {
            return { success: false, errors: ["الدفعة غير موجودة"] };
        }

        const tx = db.transaction([STORE_PAYMENTS, STORE_SUPPLIERS, STORE_TREASURY], 'readwrite');

        // A. Remove payment
        await tx.objectStore(STORE_PAYMENTS).delete(id);

        // B. Reverse supplier balance update
        const supplierStore = tx.objectStore(STORE_SUPPLIERS);
        const supplier = await supplierStore.get(payment.supplierId);

        if (supplier) {
            // Add back the payment amount (reverse the payment)
            const currentBalance = parseFloat(supplier.currentBalance) || 0;
            const restoredBalance = currentBalance + payment.amount;

            // Recalculate balance type
            let newBalanceType = supplier.balanceType;
            if (restoredBalance < 0) {
                newBalanceType = supplier.balanceType === "DEBIT" ? "CREDIT" : "DEBIT";
            }

            supplier.currentBalance = Math.abs(restoredBalance);
            supplier.balanceType = newBalanceType;
            supplier.updatedAt = Date.now();

            await supplierStore.put(supplier);
        }

        // C. Remove treasury entry (if cash payment)
        if (payment.paymentMethod === "CASH") {
            const treasuryStore = tx.objectStore(STORE_TREASURY);
            const allTreasury = await treasuryStore.getAll();
            const treasuryEntry = allTreasury.find(t => t.paymentId === id);
            if (treasuryEntry) {
                await treasuryStore.delete(treasuryEntry.createdAt);
            }
        }

        await tx.done;
        await trackDataChange();

        return { success: true };
    } catch (error) {
        console.error("Delete Supplier Payment Error:", error);
        return { success: false, errors: ["حدث خطأ أثناء حذف الدفعة"] };
    }
}
