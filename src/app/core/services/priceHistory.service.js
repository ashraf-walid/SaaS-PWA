// src/app/core/services/priceHistory.service.js

import { initDB } from "../../utils/db";
import PriceHistorySchema from "../schemas/priceHistory.schema";

const STORE_PRICE_HISTORY = "price_history";
const STORE_ITEMS = "items";

/**
 * Add a price history record
 * @param {Object} priceData - Price history data
 * @param {IDBTransaction} transaction - Optional existing transaction
 */
export async function addPriceHistory(priceData, transaction = null) {
    try {
        const db = transaction ? null : await initDB();
        const now = Date.now();

        const priceRecord = {
            ...PriceHistorySchema,
            ...priceData,
            id: crypto.randomUUID(),
            date: priceData.date || now,
            createdAt: now
        };

        if (transaction) {
            await transaction.objectStore(STORE_PRICE_HISTORY).add(priceRecord);
        } else {
            const db = await initDB();
            await db.add(STORE_PRICE_HISTORY, priceRecord);
        }

        return { success: true, data: priceRecord };
    } catch (error) {
        console.error("Add Price History Error:", error);
        return { success: false, errors: ["حدث خطأ أثناء تسجيل سعر التكلفة"] };
    }
}

/**
 * Get complete price history for an item (including initial cost and all purchases)
 * @param {string} itemId - The item ID
 * @param {string} locationId - Optional: filter by location
 * @returns {Array} Array of price history records sorted by date (newest first)
 */
export async function getItemPriceHistory(itemId, locationId = null) {
    try {
        const db = await initDB();
        const allHistory = await db.getAllFromIndex(STORE_PRICE_HISTORY, 'itemId', itemId);
        
        let history = allHistory;
        
        // Filter by location if specified
        if (locationId) {
            history = history.filter(h => h.locationId === locationId);
        }

        // Sort by date (newest first)
        history.sort((a, b) => b.date - a.date);

        return history;
    } catch (error) {
        console.error("Get Price History Error:", error);
        return [];
    }
}

/**
 * Get the latest cost price for an item
 * @param {string} itemId - The item ID
 * @param {string} locationId - Optional: filter by location
 * @returns {number} Latest cost price
 */
export async function getLatestCostPrice(itemId, locationId = null) {
    try {
        const history = await getItemPriceHistory(itemId, locationId);
        
        if (history.length === 0) {
            return 0;
        }

        return history[0].costPrice;
    } catch (error) {
        console.error("Get Latest Cost Price Error:", error);
        return 0;
    }
}

/**
 * Calculate auto sell price based on latest cost + profit margin
 * @param {string} itemId - The item ID
 * @param {number} profitMargin - Profit margin percentage (default 15%)
 * @param {string} locationId - Optional: filter by location
 * @returns {number} Calculated sell price
 */
export async function calculateAutoSellPrice(itemId, profitMargin = 15, locationId = null) {
    try {
        const latestCost = await getLatestCostPrice(itemId, locationId);
        
        if (latestCost === 0) {
            return 0;
        }

        const sellPrice = latestCost * (1 + profitMargin / 100);
        return Math.round(sellPrice * 100) / 100; // Round to 2 decimals
    } catch (error) {
        console.error("Calculate Auto Sell Price Error:", error);
        return 0;
    }
}

/**
 * Get price statistics for an item
 * @param {string} itemId - The item ID
 * @param {string} locationId - Optional: filter by location
 * @returns {Object} Price statistics
 */
export async function getItemPriceStats(itemId, locationId = null) {
    try {
        const history = await getItemPriceHistory(itemId, locationId);
        
        if (history.length === 0) {
            return {
                count: 0,
                minPrice: 0,
                maxPrice: 0,
                avgPrice: 0,
                lastPrice: 0,
                priceChange: 0,
                totalQuantityPurchased: 0
            };
        }

        const prices = history.map(h => h.costPrice);
        const quantities = history.map(h => h.quantity || 0);
        
        // Calculate weighted average
        const totalCost = history.reduce((sum, h) => sum + (h.costPrice * (h.quantity || 0)), 0);
        const totalQty = quantities.reduce((sum, qty) => sum + qty, 0);
        const weightedAvg = totalQty > 0 ? totalCost / totalQty : 0;

        const lastPrice = history[0].costPrice;
        const firstPrice = history[history.length - 1].costPrice;
        const priceChange = firstPrice > 0 ? ((lastPrice - firstPrice) / firstPrice) * 100 : 0;

        return {
            count: history.length,
            minPrice: Math.min(...prices),
            maxPrice: Math.max(...prices),
            avgPrice: weightedAvg,
            lastPrice: lastPrice,
            priceChange: priceChange, // Percentage change
            totalQuantityPurchased: totalQty
        };
    } catch (error) {
        console.error("Get Price Stats Error:", error);
        return null;
    }
}

/**
 * Compare prices across different locations for an item
 * @param {string} itemId - The item ID
 * @returns {Object} Price comparison by location
 */
export async function compareItemPricesByLocation(itemId) {
    try {
        const db = await initDB();
        const allHistory = await db.getAllFromIndex(STORE_PRICE_HISTORY, 'itemId', itemId);
        
        const locationPrices = {};

        for (const record of allHistory) {
            const locId = record.locationId || 'default';
            
            if (!locationPrices[locId]) {
                locationPrices[locId] = {
                    locationId: locId,
                    records: [],
                    totalQuantity: 0,
                    totalCost: 0
                };
            }

            locationPrices[locId].records.push({
                date: record.date,
                price: record.costPrice,
                quantity: record.quantity || 0,
                source: record.source
            });
            
            locationPrices[locId].totalQuantity += record.quantity || 0;
            locationPrices[locId].totalCost += record.costPrice * (record.quantity || 0);
        }

        // Calculate averages for each location
        const result = Object.values(locationPrices).map(loc => {
            const prices = loc.records.map(p => p.price);
            return {
                locationId: loc.locationId,
                recordCount: loc.records.length,
                totalQuantity: loc.totalQuantity,
                avgPrice: loc.totalQuantity > 0 ? loc.totalCost / loc.totalQuantity : 0,
                minPrice: Math.min(...prices),
                maxPrice: Math.max(...prices),
                lastPrice: loc.records.sort((a, b) => b.date - a.date)[0].price
            };
        });

        return result;
    } catch (error) {
        console.error("Compare Prices Error:", error);
        return [];
    }
}
