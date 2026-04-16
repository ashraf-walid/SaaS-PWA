// src/app/core/services/customer.service.js

import { initDB, trackDataChange } from "../../utils/db";
import CustomerSchema from "../schemas/customer.schema";
import { validateCustomer } from "../validators/customer.validator";
import { addLog } from "./log.service";
import { EVENT_TYPES } from "../../../constants/eventTypes";
import { LOG_SEVERITY } from "../../../constants/logSeverity";

const STORE_NAME = "customers";

// Add new customer
export async function addCustomer(rawCustomer) {
    try {
        const now = Date.now();

        // Prepare data based on schema
        const { currentBalance, ...cleanRawData } = rawCustomer; // Ignore any external currentBalance

        const customer = {
            ...CustomerSchema,
            ...cleanRawData,
            id: crypto.randomUUID(),
            currentBalance: cleanRawData.openingBalance || 0, // Initialize from openingBalance
            createdAt: now,
            updatedAt: now,
        };

        // Validate
        const validation = validateCustomer(customer);
        if (!validation.isValid) {
            return { success: false, errors: validation.errors };
        }

        // Save to DB
        const db = await initDB();
        await db.put(STORE_NAME, customer);
        await trackDataChange();

        await addLog(EVENT_TYPES.CUSTOMER_CREATED, {
            customerId: customer.id,
            name: customer.name
        }, LOG_SEVERITY.INFO, 'customers');

        return { success: true, data: customer };
    } catch (error) {
        console.error("Add Customer Error:", error);
        return { success: false, errors: ["حدث خطأ أثناء إضافة العميل"] };
    }
}

// Get all customers
export async function getCustomers() {
    const db = await initDB();
    return db.getAll(STORE_NAME);
}

// Get customer by ID
export async function getCustomerById(id) {
    const db = await initDB();
    return db.get(STORE_NAME, id);
}

// Update customer
export async function updateCustomer(id, updates) {
    try {
        const db = await initDB();
        const customer = await db.get(STORE_NAME, id);

        if (!customer) {
            return { success: false, errors: ["العميل غير موجود"] };
        }

        const { currentBalance: _, ...safeUpdates } = updates; // Protect system field from direct input

        // If openingBalance is being updated, we need to adjust currentBalance
        // currentBalance = (newOpeningBalance - oldOpeningBalance) + oldCurrentBalance
        let updatedCurrentBalance = customer.currentBalance;
        if (safeUpdates.openingBalance !== undefined && safeUpdates.openingBalance !== customer.openingBalance) {
            const balanceDiff = safeUpdates.openingBalance - customer.openingBalance;
            updatedCurrentBalance += balanceDiff;
        }

        const updatedCustomer = {
            ...customer,
            ...safeUpdates,
            currentBalance: updatedCurrentBalance,
            updatedAt: Date.now(),
        };

        // Validate
        const validation = validateCustomer(updatedCustomer);
        if (!validation.isValid) {
            return { success: false, errors: validation.errors };
        }

        await db.put(STORE_NAME, updatedCustomer);
        await trackDataChange();

        await addLog(EVENT_TYPES.CUSTOMER_UPDATED, {
            customerId: id,
            name: updatedCustomer.name
        }, LOG_SEVERITY.INFO, 'customers');
        return { success: true, data: updatedCustomer };
    } catch (error) {
        console.error("Update Customer Error:", error);
        return { success: false, errors: ["حدث خطأ أثناء تحديث العميل"] };
    }
}

// Delete (Soft or Hard? Let's do a basic delete for now or soft delete if isActive)
export async function toggleCustomerStatus(id) {
    const customer = await getCustomerById(id);
    if (!customer) return { success: false };

    return updateCustomer(id, { isActive: !customer.isActive });
}

/**
 * Import customer (Smart Upsert)
 * If customer exists (by phone or name), update their data.
 * If not, create a new customer.
 */
export async function importCustomer(rawCustomer) {
    try {
        const db = await initDB();
        const allCustomers = await db.getAll(STORE_NAME);
        const now = Date.now();

        const safeName = rawCustomer.name ? String(rawCustomer.name).trim() : '';
        const safePhone = rawCustomer.phone ? String(rawCustomer.phone).trim() : '';

        // Try to find existing customer by phone first, then by name
        let existing = null;
        if (safePhone) {
            existing = allCustomers.find(c => c.phone && c.phone.trim() === safePhone);
        }
        if (!existing && safeName) {
            existing = allCustomers.find(c => c.name.trim().toLowerCase() === safeName.toLowerCase());
        }

        if (existing) {
            // Update existing customer (preserve currentBalance, only update info fields)
            const updated = {
                ...existing,
                name: safeName || existing.name,
                phone: safePhone || existing.phone,
                email: rawCustomer.email ? String(rawCustomer.email).trim() : existing.email,
                address: rawCustomer.address ? String(rawCustomer.address).trim() : existing.address,
                updatedAt: now
            };

            const validation = validateCustomer(updated);
            if (!validation.isValid) {
                return { success: false, errors: validation.errors };
            }

            await db.put(STORE_NAME, updated);
            await trackDataChange();
            return { success: true, data: updated, isUpdate: true };
        }

        // Create new customer
        return addCustomer({
            name: safeName,
            phone: safePhone,
            email: rawCustomer.email ? String(rawCustomer.email).trim() : '',
            address: rawCustomer.address ? String(rawCustomer.address).trim() : '',
            openingBalance: parseFloat(rawCustomer.openingBalance) || 0,
            balanceType: ['DEBIT', 'CREDIT'].includes(rawCustomer.balanceType)
                ? rawCustomer.balanceType
                : 'DEBIT'
        });
    } catch (error) {
        console.error("Import Customer Error:", error);
        return { success: false, errors: ["حدث خطأ أثناء استيراد العميل"] };
    }
}
