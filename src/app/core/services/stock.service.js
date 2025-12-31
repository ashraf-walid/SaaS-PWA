// src/app/core/services/stock.service.js

import { initDB } from "../../utils/db";
import StockSchema from "../schemas/stock.schema";
import StockMovementSchema from "../schemas/stockMovement.schema";

const STORE_STOCKS = "stocks";
const STORE_MOVEMENTS = "stock_movements";
const STORE_ITEMS = "items";

/**
 * Record a stock movement (Ledger)
 */
export async function recordMovement(tx, movementData) {
    const movement = {
        ...StockMovementSchema,
        ...movementData,
        id: crypto.randomUUID(),
        createdAt: Date.now()
    };
    await tx.objectStore(STORE_MOVEMENTS).add(movement);
}

/**
 * Internal Transfer between locations
 */
export async function transferStock({ itemId, fromLocationId, toLocationId, quantity, description }) {
    if (fromLocationId === toLocationId) {
        return { success: false, errors: ["لا يمكن التحويل لنفس المخزن"] };
    }

    try {
        const db = await initDB();
        const tx = db.transaction([STORE_STOCKS, STORE_MOVEMENTS, STORE_ITEMS], 'readwrite');

        const fromStockId = `${itemId}_${fromLocationId}`;
        const toStockId = `${itemId}_${toLocationId}`;

        const fromStock = await tx.objectStore(STORE_STOCKS).get(fromStockId);
        if (!fromStock || (parseFloat(fromStock.quantity) || 0) < quantity) {
            return { success: false, errors: ["الكمية المتوفرة في المخزن المصدر غير كافية"] };
        }

        let toStock = await tx.objectStore(STORE_STOCKS).get(toStockId);
        if (!toStock) {
            const item = await tx.objectStore(STORE_ITEMS).get(itemId);
            toStock = {
                ...StockSchema,
                id: toStockId,
                itemId,
                locationId: toLocationId,
                costPrice: fromStock.costPrice,
                sellPrice: item.sellPrice || 0
            };
        }

        // Update Quantities
        fromStock.quantity = (parseFloat(fromStock.quantity) || 0) - quantity;
        toStock.quantity = (parseFloat(toStock.quantity) || 0) + quantity;

        fromStock.lastUpdated = Date.now();
        toStock.lastUpdated = Date.now();

        await tx.objectStore(STORE_STOCKS).put(fromStock);
        await tx.objectStore(STORE_STOCKS).put(toStock);

        // Record Movement
        await recordMovement(tx, {
            itemId,
            fromLocationId,
            toLocationId,
            quantity,
            type: 'TRANSFER',
            description: description || `تحويل مخزني`
        });

        await tx.done;
        return { success: true };
    } catch (error) {
        console.error("Transfer Error:", error);
        return { success: false, errors: ["حدث خطأ أثناء عملية التحويل"] };
    }
}

/**
 * Get specific stock record for an item at a location
 */
export async function getStock(itemId, locationId) {
    const db = await initDB();
    const stockId = `${itemId}_${locationId}`;
    const stock = await db.get(STORE_STOCKS, stockId);

    if (stock) return stock;

    // Default if not exists
    const item = await db.get(STORE_ITEMS, itemId);
    return {
        ...StockSchema,
        id: stockId,
        itemId,
        locationId,
        quantity: 0,
        costPrice: item?.costPrice || 0,
        sellPrice: item?.sellPrice || 0,
        lastUpdated: Date.now()
    };
}

/**
 * Get item stock availability across all locations
 */
export async function getItemStock(itemId) {
    const db = await initDB();
    const allStocks = await db.getAll(STORE_STOCKS);
    const itemStocks = allStocks.filter(s => s.itemId === itemId);

    const { getLocations } = await import('./location.service');
    const locations = await getLocations();

    return itemStocks.map(stock => {
        const loc = locations.find(l => l.id === stock.locationId);
        return {
            ...stock,
            locationName: loc ? loc.name : "غير معروف"
        };
    });
}

/**
 * Get movement history for an item or location
 */
export async function getStockMovements(itemId = null) {
    const db = await initDB();
    if (itemId) {
        return db.getAllFromIndex(STORE_MOVEMENTS, 'itemId', itemId);
    }
    return db.getAll(STORE_MOVEMENTS);
}

/**
 * Get all stocks for a specific location
 */
export async function getLocationStock(locationId) {
    const db = await initDB();
    const allStocks = await db.getAll(STORE_STOCKS);
    const locationStocks = allStocks.filter(s => s.locationId === locationId);

    // Get all items to join with stock data
    const items = await db.getAll(STORE_ITEMS);

    return locationStocks.map(stock => {
        const item = items.find(i => i.id === stock.itemId);
        return {
            ...stock,
            itemName: item ? item.name : "صنف محذوف",
            itemSku: item ? item.sku : "---",
            itemUnit: item ? item.unit : "",
            itemCategoryId: item ? item.categoryId : null
        };
    });
}
