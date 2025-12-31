// src/app/core/services/location.service.js

import { initDB } from "../../utils/db";
import LocationSchema from "../schemas/location.schema";

const STORE_LOCATIONS = "locations";
const STORE_CONFIG = "app-config";

export async function getLocations() {
    const db = await initDB();
    const locations = await db.getAll(STORE_LOCATIONS);
    return locations.filter(l => l.isActive);
}

export async function getAllLocations() {
    const db = await initDB();
    return db.getAll(STORE_LOCATIONS);
}

export async function addLocation(rawLocation) {
    try {
        const db = await initDB();
        const now = Date.now();
        const location = {
            ...LocationSchema,
            ...rawLocation,
            id: crypto.randomUUID(),
            createdAt: now,
            updatedAt: now
        };

        await db.add(STORE_LOCATIONS, location);
        return { success: true, data: location };
    } catch (error) {
        console.error("Add Location Error:", error);
        return { success: false, errors: ["فشل إضافة المخزن"] };
    }
}

export async function updateLocation(id, updates) {
    try {
        const db = await initDB();
        const location = await db.get(STORE_LOCATIONS, id);
        if (!location) return { success: false, errors: ["المخزن غير موجود"] };

        const updated = {
            ...location,
            ...updates,
            updatedAt: Date.now()
        };

        await db.put(STORE_LOCATIONS, updated);
        return { success: true, data: updated };
    } catch (error) {
        console.error("Update Location Error:", error);
        return { success: false, errors: ["فشل تحديث المخزن"] };
    }
}

export async function setDefaultLocation(locationId) {
    try {
        const db = await initDB();
        const config = await db.get(STORE_CONFIG, 'config');
        if (config) {
            config.defaultLocationId = locationId;
            await db.put(STORE_CONFIG, config);
        }
        return { success: true };
    } catch (error) {
        return { success: false, errors: ["فشل تعيين المخزن الافتراضي"] };
    }
}

export async function getDefaultLocationId() {
    try {
        const db = await initDB();
        const config = await db.get(STORE_CONFIG, 'config');
        return config?.defaultLocationId || null;
    } catch (error) {
        return null;
    }
}

export async function deleteLocation(id) {
    try {
        const db = await initDB();

        // 1. Check Stocks (using Index)
        const locationStocks = await db.getAllFromIndex('stocks', 'locationId', id);
        if (locationStocks.length > 0) {
            const hasQuantity = locationStocks.some(s => (parseFloat(s.quantity) || 0) > 0);
            if (hasQuantity) {
                return { success: false, errors: ["لا يمكن حذف المخزن لوجود بضاعة متوفرة به حالياً. قم بتحويل البضاعة أولاً."] };
            }
            return { success: false, errors: ["لا يمكن حذف المخزن لأنه مرتبط بأصناف في قاعدة البيانات. يمكنك تعطيله بدلاً من الحذف."] };
        }

        // 2. Check Movements (using Index)
        const fromCount = await db.countFromIndex('stock_movements', 'fromLocationId', id);
        const toCount = await db.countFromIndex('stock_movements', 'toLocationId', id);

        if (fromCount > 0 || toCount > 0) {
            return { success: false, errors: ["لا يمكن حذف المخزن لوجود سجل حركات مخزنية قديمة مرتبطة به."] };
        }

        // 3. Check Sales & Purchases (using Index)
        const salesCount = await db.countFromIndex('sales', 'locationId', id);
        if (salesCount > 0) {
            return { success: false, errors: ["لا يمكن حذف المخزن لوجود فواتير مبيعات مسجلة عليه."] };
        }

        const purchasesCount = await db.countFromIndex('purchases', 'locationId', id);
        if (purchasesCount > 0) {
            return { success: false, errors: ["لا يمكن حذف المخزن لوجود فواتير مشتريات مسجلة عليه."] };
        }

        // 4. Final safety check: Is it the default location?
        const config = await db.get(STORE_CONFIG, 'config');
        if (config?.defaultLocationId === id) {
            return { success: false, errors: ["لا يمكن حذف المخزن الافتراضي للنظام. قم بتعيين مخزن آخر كافتراضي أولاً."] };
        }

        await db.delete(STORE_LOCATIONS, id);
        return { success: true };
    } catch (error) {
        console.error("Delete Location Error:", error);
        return { success: false, errors: ["حدث خطأ غير متوقع أثناء محاولة حذف المخزن"] };
    }
}
