// src/app/core/services/location.service.js

import { initDB } from "../../utils/db";
import LocationSchema from "../schemas/location.schema";

const STORE_NAME = "locations";

export async function getLocations() {
    const db = await initDB();
    const locations = await db.getAll(STORE_NAME);
    
    // Ensure at least one default location exists
    if (locations.length === 0) {
        const defaultLocation = {
            ...LocationSchema,
            id: 'default',
            name: 'المحل الرئيسي',
            type: 'STORE',
            createdAt: Date.now()
        };
        await db.add(STORE_NAME, defaultLocation);
        return [defaultLocation];
    }
    
    return locations;
}

export async function addLocation(location) {
    const db = await initDB();
    const newLocation = {
        ...LocationSchema,
        ...location,
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        updatedAt: Date.now()
    };
    await db.add(STORE_NAME, newLocation);
    return { success: true, data: newLocation };
}

export async function getLocationById(id) {
    const db = await initDB();
    return db.get(STORE_NAME, id);
}
