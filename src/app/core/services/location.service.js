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
