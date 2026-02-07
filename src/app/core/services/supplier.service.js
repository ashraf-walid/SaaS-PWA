// src/app/core/services/supplier.service.js

import { initDB, trackDataChange } from "../../utils/db";
import SupplierSchema from "../schemas/supplier.schema";
import { validateSupplier } from "../validators/supplier.validator";
import { addLog } from "./log.service";
import { EVENT_TYPES } from "../../../constants/eventTypes";
import { LOG_SEVERITY } from "../../../constants/logSeverity";

const STORE_NAME = "suppliers";

// Add new supplier
export async function addSupplier(rawSupplier) {
    try {
        const now = Date.now();

        // Protect system field
        const { currentBalance: _, ...cleanRawData } = rawSupplier;

        const supplier = {
            ...SupplierSchema,
            ...cleanRawData,
            id: crypto.randomUUID(),
            currentBalance: cleanRawData.openingBalance || 0,
            createdAt: now,
            updatedAt: now,
        };

        // Validate
        const validation = validateSupplier(supplier);
        if (!validation.isValid) {
            return { success: false, errors: validation.errors };
        }

        const db = await initDB();
        await db.put(STORE_NAME, supplier);
        await trackDataChange();

        await addLog(EVENT_TYPES.SUPPLIER_CREATED, {
            supplierId: supplier.id,
            name: supplier.name
        }, LOG_SEVERITY.INFO, 'suppliers');

        return { success: true, data: supplier };
    } catch (error) {
        console.error("Add Supplier Error:", error);
        return { success: false, errors: ["حدث خطأ أثناء إضافة المورد"] };
    }
}

// Get all suppliers
export async function getSuppliers() {
    const db = await initDB();
    return db.getAll(STORE_NAME);
}

// Get supplier by ID
export async function getSupplierById(id) {
    const db = await initDB();
    return db.get(STORE_NAME, id);
}

// Update supplier
export async function updateSupplier(id, updates) {
    try {
        const db = await initDB();
        const supplier = await db.get(STORE_NAME, id);

        if (!supplier) {
            return { success: false, errors: ["المورد غير موجود"] };
        }

        const { currentBalance: _, ...safeUpdates } = updates;

        // Recalculate balance if opening balance changed
        let updatedCurrentBalance = supplier.currentBalance;
        if (safeUpdates.openingBalance !== undefined && safeUpdates.openingBalance !== supplier.openingBalance) {
            const balanceDiff = safeUpdates.openingBalance - supplier.openingBalance;
            updatedCurrentBalance += balanceDiff;
        }

        const updatedSupplier = {
            ...supplier,
            ...safeUpdates,
            currentBalance: updatedCurrentBalance,
            updatedAt: Date.now(),
        };

        // Validate
        const validation = validateSupplier(updatedSupplier);
        if (!validation.isValid) {
            return { success: false, errors: validation.errors };
        }

        await db.put(STORE_NAME, updatedSupplier);
        await trackDataChange();

        await addLog(EVENT_TYPES.SUPPLIER_UPDATED, {
            supplierId: id,
            name: updatedSupplier.name
        }, LOG_SEVERITY.INFO, 'suppliers');
        return { success: true, data: updatedSupplier };
    } catch (error) {
        console.error("Update Supplier Error:", error);
        return { success: false, errors: ["حدث خطأ أثناء تحديث المورد"] };
    }
}

// Toggle Status
export async function toggleSupplierStatus(id) {
    const supplier = await getSupplierById(id);
    if (!supplier) return { success: false };

    return updateSupplier(id, { isActive: !supplier.isActive });
}
