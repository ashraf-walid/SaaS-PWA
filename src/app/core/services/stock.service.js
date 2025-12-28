// src/app/core/services/stock.service.js

import { initDB } from "../../utils/db";
import StockSchema from "../schemas/stock.schema";

const STORE_NAME = "stocks";

/**
 * Get stock for a specific item at a specific location
 */
export async function getStock(itemId, locationId) {
    const db = await initDB();
    const id = `${itemId}_${locationId}`;
    const stock = await db.get(STORE_NAME, id);
    
    if (!stock) {
        return {
            ...StockSchema,
            id,
            itemId,
            locationId,
            quantity: 0
        };
    }
    return stock;
}

/**
 * Get all stock records for an item (across all locations)
 */
export async function getItemStocks(itemId) {
    const db = await initDB();
    const allStocks = await db.getAll(STORE_NAME);
    return allStocks.filter(s => s.itemId === itemId);
}

/**
 * Update stock quantity and prices
 */
export async function updateStock(itemId, locationId, data) {
    const db = await initDB();
    const id = `${itemId}_${locationId}`;
    let stock = await db.get(STORE_NAME, id);

    if (!stock) {
        stock = {
            ...StockSchema,
            id,
            itemId,
            locationId,
            ...data,
            lastUpdated: Date.now()
        };
    } else {
        stock = {
            ...stock,
            ...data,
            lastUpdated: Date.now()
        };
    }

    await db.put(STORE_NAME, stock);
    return stock;
}

/**
 * Add or subtract quantity from specific location
 */
export async function adjustQuantity(itemId, locationId, amount) {
    const db = await initDB();
    const id = `${itemId}_${locationId}`;
    let stock = await db.get(STORE_NAME, id);

    if (!stock) {
        stock = {
            ...StockSchema,
            id,
            itemId,
            locationId,
            quantity: amount,
            lastUpdated: Date.now()
        };
    } else {
        stock.quantity = (parseFloat(stock.quantity) || 0) + amount;
        stock.lastUpdated = Date.now();
    }

    // Ensure we don't go negative if needed (handled by caller or here)
    // stock.quantity = Math.max(0, stock.quantity);

    await db.put(STORE_NAME, stock);
    return stock;
}
