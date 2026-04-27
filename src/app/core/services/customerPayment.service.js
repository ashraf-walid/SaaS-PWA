import { initDB, trackDataChange } from "../../utils/db";
import { CustomerPaymentSchema } from "../schemas/customerPayment.schema";
import { addLog } from "./log.service";
import { EVENT_TYPES } from "../constants/eventTypes";
import { LOG_SEVERITY } from "../constants/logSeverity";

const STORE_PAYMENTS = 'customer_payments';
const STORE_CUSTOMERS = 'customers';
const STORE_TREASURY = 'treasury';

export async function addCustomerPayment(paymentData) {
    try {
        const db = await initDB();
        const now = Date.now();

        const payment = {
            ...CustomerPaymentSchema,
            ...paymentData,
            id: crypto.randomUUID(),
            createdAt: now,
            updatedAt: now
        };

        const tx = db.transaction([STORE_PAYMENTS, STORE_CUSTOMERS, STORE_TREASURY], 'readwrite');

        // A. Save Payment Record
        await tx.objectStore(STORE_PAYMENTS).add(payment);

        // B. Update Customer Balance (Reduce debt)
        const customerStore = tx.objectStore(STORE_CUSTOMERS);
        const customer = await customerStore.get(payment.customerId);

        if (customer) {
            const currentBalance = parseFloat(customer.currentBalance) || 0;
            // Payment reduces the customer's debt (what they owe us)
            // Assuming currentBalance is standardly "Debit" (they owe us) represented as positive

            const newBalance = currentBalance - parseFloat(payment.amount);

            customer.currentBalance = newBalance;
            // Determine balance type based on sign if needed, or stick to simple number logic
            customer.updatedAt = now;

            await customerStore.put(customer);
        }

        // C. Record in Treasury (If Cash)
        // Cash In = Income
        if (payment.paymentMethod === 'CASH') {
            const treasuryStore = tx.objectStore(STORE_TREASURY);
            await treasuryStore.add({
                type: 'INCOME',
                category: 'CUSTOMER_PAYMENT',
                amount: parseFloat(payment.amount),
                date: paymentData.paymentDate,
                description: `تحصيل من العميل: ${payment.customerName}`,
                referenceId: payment.id,
                createdBy: payment.userId,
                assignedTo: payment.assignedUserId || payment.userId, // Use assigned user if provided
                createdAt: now
            });
        }

        await tx.done;
        await trackDataChange();

        await addLog(EVENT_TYPES.CUSTOMER_PAYMENT_CREATED, {
            paymentId: payment.id,
            customerId: payment.customerId,
            customerName: payment.customerName,
            amount: payment.amount
        }, LOG_SEVERITY.INFO, 'customers');

        return { success: true, id: payment.id };

    } catch (error) {
        console.error("Add Customer Payment Error:", error);
        return { success: false, error: "فشل في تسجيل عملية التحصيل" };
    }
}

export async function getCustomerPayments() {
    const db = await initDB();
    return db.getAll(STORE_PAYMENTS);
}

export async function getCustomerPaymentsByCustomerId(customerId) {
    const db = await initDB();
    const payments = await db.getAll(STORE_PAYMENTS);
    return payments.filter(p => p.customerId === customerId).sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
}

export async function deleteCustomerPayment(id) {
    try {
        const db = await initDB();
        const tx = db.transaction([STORE_PAYMENTS, STORE_CUSTOMERS, STORE_TREASURY], 'readwrite');

        const paymentStore = tx.objectStore(STORE_PAYMENTS);
        const payment = await paymentStore.get(id);

        if (!payment) throw new Error("Payment not found");

        // A. Delete Payment
        await paymentStore.delete(id);

        // B. Rollback Customer Balance (Add debt back)
        const customerStore = tx.objectStore(STORE_CUSTOMERS);
        const customer = await customerStore.get(payment.customerId);

        if (customer) {
            const currentBalance = parseFloat(customer.currentBalance) || 0;
            customer.currentBalance = currentBalance + parseFloat(payment.amount);
            customer.updatedAt = Date.now();
            await customerStore.put(customer);
        }

        // C. Remove Treasury Entry (If Cash)
        // Note: Removing treasury entry logic would require finding it by referenceId.
        // For simplicity in this atomic transaction block without an index on referenceId in Treasury Store (unless added),
        // we might leave it or perform a scan. Given expected volume, scan is acceptable for deletion, or we should add Index.
        // Let's assume we scan for now or skip if complex. 
        // Better: Find entry with referenceId = payment.id

        if (payment.paymentMethod === 'CASH') {
            const treasuryStore = tx.objectStore(STORE_TREASURY);
            let cursor = await treasuryStore.openCursor();
            while (cursor) {
                if (cursor.value.referenceId === id && cursor.value.category === 'CUSTOMER_PAYMENT') {
                    await cursor.delete();
                    break;
                }
                cursor = await cursor.continue();
            }
        }

        await tx.done;
        await trackDataChange();
        return { success: true };

    } catch (error) {
        console.error("Delete Customer Payment Error:", error);
        return { success: false, error: error.message };
    }
}
