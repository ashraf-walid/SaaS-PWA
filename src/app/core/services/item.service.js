// src/app/core/services/item.service.js

import { initDB, trackDataChange } from "../../utils/db";
import { validateItem } from "../validators/item.validator";
import { validateStock } from "../validators/stock.validator";
import ItemSchema from "../schemas/item.schema";
import StockSchema from "../schemas/stock.schema";
import { addLog } from "./log.service";
import { EVENT_TYPES } from "../../../constants/eventTypes";
import { LOG_SEVERITY } from "../../../constants/logSeverity";
import { recordMovement } from "./stock.service";
import { STORES } from "../constants/database";


/**
 * Add new item and its initial stock at a location
 */
export async function addItem(rawItem) {
  try {
    const db = await initDB();
    const now = Date.now();

    // 0. Check for duplicate name or SKU
    const allItems = await db.getAll(STORES.ITEMS);

    // Safely handle inputs
    const safeName = rawItem.name ? String(rawItem.name).trim() : "";

    if (!safeName) {
      return { success: false, errors: ["اسم الصنف مطلوب"] };
    }

    const nameDuplicate = allItems.some(item => !item.isDeleted && item.name.trim().toLowerCase() === safeName.toLowerCase());
    if (nameDuplicate) {
      return { success: false, errors: ["اسم الصنف موجود بالفعل"] };
    }

    if (rawItem.sku && String(rawItem.sku).trim() !== "") {
      const safeSku = String(rawItem.sku).trim();
      const skuDuplicate = allItems.some(item => !item.isDeleted && item.sku?.trim().toLowerCase() === safeSku.toLowerCase());
      if (skuDuplicate) {
        return { success: false, errors: ["كود الصنف (SKU) مستخدم بالفعل لصنف آخر"] };
      }
    }

    const initialCostPrice = parseFloat(rawItem.costPrice) || 0;
    let profitMargin = parseFloat(rawItem.profitMargin) || 15;
    let sellPrice = parseFloat(rawItem.sellPrice) || 0;

    // If sellPrice is provided but profitMargin is not, calculate margin from it
    if (sellPrice > 0 && initialCostPrice > 0 && !rawItem.profitMargin) {
      profitMargin = Math.round(((sellPrice / initialCostPrice) - 1) * 100 * 100) / 100;
    } 
    // Else if we only have costPrice, auto-calculate sellPrice
    else if (initialCostPrice > 0 && sellPrice <= 0) {
      sellPrice = Math.round(initialCostPrice * (1 + profitMargin / 100) * 100) / 100;
    }

    // 1. Prepare descriptive item
    const item = {
      ...ItemSchema,
      id: crypto.randomUUID(),
      name: rawItem.name,
      sku: rawItem.sku,
      categoryId: rawItem.categoryId,
      unit: rawItem.unit,
      sellPrice: sellPrice,
      profitMargin: profitMargin,
      description: rawItem.description || "",
      createdAt: now,
      updatedAt: now
    };

    // 2. Validate Item
    const itemValidation = validateItem(item);
    if (!itemValidation.isValid) {
      return { success: false, errors: itemValidation.errors };
    }

    // 3. Prepare initial stock (at specific location)
    const locationId = rawItem.locationId || 'default';
    const stockId = `${item.id}_${locationId}`;
    const stock = {
      ...StockSchema,
      id: stockId,
      itemId: item.id,
      locationId: locationId,
      quantity: parseFloat(rawItem.quantity) || 0,
      minQuantity: parseFloat(rawItem.minQuantity) || 0,
      costPrice: initialCostPrice,
      sellPrice: sellPrice,
      lastUpdated: now
    };

    // 4. Validate Stock
    const stockValidation = validateStock(stock);
    if (!stockValidation.isValid) {
      return { success: false, errors: stockValidation.errors };
    }

    // Pre-import services
    const { addPriceHistory } = await import("./priceHistory.service");

    // 5. Atomic Save
    const tx = db.transaction([STORES.ITEMS, STORES.STOCKS, STORES.STOCK_MOVEMENTS, STORES.PRICE_HISTORY], 'readwrite');
    await tx.objectStore(STORES.ITEMS).add(item);
    await tx.objectStore(STORES.STOCKS).add(stock);

    // 6. Record Initial Price History (if cost price provided)
    if (initialCostPrice > 0) {
      await addPriceHistory({
        itemId: item.id,
        costPrice: initialCostPrice,
        source: 'INITIAL',
        sourceId: null,
        locationId: locationId,
        quantity: stock.quantity,
        notes: 'التكلفة الأولية عند إنشاء الصنف',
        date: now
      }, tx);
    }

    // 7. Record Initial Movement
    if (stock.quantity > 0) {
      await recordMovement(tx, {
        itemId: item.id,
        toLocationId: locationId,
        quantity: stock.quantity,
        type: 'INITIAL',
        description: `رصيد أول مدة`
      });
    }

    await tx.done;
    trackDataChange();

    await addLog(EVENT_TYPES.ITEM_CREATED, {
      itemId: item.id,
      name: item.name,
      sku: item.sku
    }, LOG_SEVERITY.INFO, 'items');

    return { success: true, data: { ...item, stock } };
  } catch (error) {
    console.error("Add Item Error:", error);
    return { success: false, errors: ["حدث خطأ أثناء إضافة الصنف"] };
  }
}

/**
 * Read all items with aggregated stock quantity (optional)
 */
export async function getItems(includeStock = true) {
  const db = await initDB();
  const items = await db.getAll(STORES.ITEMS);
  const activeItems = items.filter(i => !i.isDeleted);

  if (!includeStock) return activeItems;

  const stocks = await db.getAll(STORES.STOCKS);

  // Import price history service
  const { getLatestCostPrice } = await import("./priceHistory.service");

  // Aggregate stock for each item (sum of all locations)
  const itemsWithStock = await Promise.all(activeItems.map(async (item) => {
    const itemStocks = stocks.filter(s => s.itemId === item.id);
    const totalQuantity = itemStocks.reduce((sum, s) => sum + (parseFloat(s.quantity) || 0), 0);

    // Get latest cost price from price history
    const latestCostPrice = await getLatestCostPrice(item.id);

    // For display, we might pick the primary location's price or just the first one found
    const firstStock = itemStocks[0] || {};

    return {
      ...item,
      quantity: totalQuantity, // Aggregate
      costPrice: latestCostPrice, // From price history
      sellPrice: item.sellPrice || firstStock.sellPrice || 0,
      minQuantity: firstStock.minQuantity || 0
    };
  }));

  return itemsWithStock;
}

export async function getItemById(itemId, locationId = null) {
  const db = await initDB();
  const item = await db.get(STORES.ITEMS, itemId);
  if (!item) return null;

  if (locationId) {
    const stockId = `${itemId}_${locationId}`;
    const stock = await db.get(STORES.STOCKS, stockId);
    return { ...item, stock };
  }

  // Get all stocks if no specific location requested
  const allStocks = await db.getAll(STORES.STOCKS);
  const itemStocks = allStocks.filter(s => s.itemId === itemId);
  return { ...item, stocks: itemStocks };
}

export async function toggleItemStatus(itemId) {
  const db = await initDB();
  const item = await db.get(STORES.ITEMS, itemId);
  if (!item) return { success: false, error: "Item not found" };

  item.isActive = !item.isActive;
  item.updatedAt = Date.now();
  await db.put(STORES.ITEMS, item);
  trackDataChange();
  return { success: true, data: item };
}

export async function updateItem(itemId, updates) {
  const db = await initDB();
  
  // Pre-fetch async logic that might break transaction flow
  const { getLatestCostPrice, addPriceHistory } = await import("./priceHistory.service");
  let latestCost = 0;
  if (updates.profitMargin !== undefined) {
    latestCost = await getLatestCostPrice(itemId);
  }

  // Use a transaction for atomic update of item, stock, movements, and price history
  const tx = db.transaction([STORES.ITEMS, STORES.STOCKS, STORES.STOCK_MOVEMENTS, STORES.EVENT_LOGS, STORES.PRICE_HISTORY], 'readwrite');
  const itemStore = tx.objectStore(STORES.ITEMS);
  const stockStore = tx.objectStore(STORES.STOCKS);

  const item = await itemStore.get(itemId);
  if (!item) {
    await tx.done;
    return { success: false, errors: ["Item not found"] };
  }

  // Check for duplicate name or SKU if being changed
  const allItems = await itemStore.getAll();

  if (updates.name && updates.name.trim().toLowerCase() !== item.name.toLowerCase()) {
    const isDuplicate = allItems.some(i => !i.isDeleted && i.id !== itemId && i.name.trim().toLowerCase() === updates.name.trim().toLowerCase());
    if (isDuplicate) {
      // No need to await tx.done on error, just let it abort
      return { success: false, errors: ["اسم الصنف موجود بالفعل"] };
    }
  }

  if (updates.sku && updates.sku.trim() !== "" && updates.sku.trim().toLowerCase() !== (item.sku || "").toLowerCase()) {
    const isDuplicate = allItems.some(i => !i.isDeleted && i.id !== itemId && i.sku?.trim().toLowerCase() === updates.sku.trim().toLowerCase());
    if (isDuplicate) {
      return { success: false, errors: ["كود الصنف (SKU) مستخدم بالفعل لصنف آخر"] };
    }
  }

  // If profit margin is updated, recalculate sell price
  let newSellPrice = item.sellPrice;
  if (updates.profitMargin !== undefined) {
    if (latestCost > 0) {
      const profitMargin = parseFloat(updates.profitMargin) || 15;
      newSellPrice = Math.round(latestCost * (1 + profitMargin / 100) * 100) / 100;
    }
  }

  const updatedItem = {
    ...item,
    name: updates.name !== undefined ? updates.name : item.name,
    sku: updates.sku !== undefined ? updates.sku : item.sku,
    categoryId: updates.categoryId !== undefined ? updates.categoryId : item.categoryId,
    unit: updates.unit !== undefined ? updates.unit : item.unit,
    profitMargin: updates.profitMargin !== undefined ? parseFloat(updates.profitMargin) : item.profitMargin,
    sellPrice: updates.sellPrice !== undefined ? parseFloat(updates.sellPrice) : (updates.profitMargin !== undefined ? newSellPrice : item.sellPrice),
    description: updates.description !== undefined ? updates.description : item.description,
    updatedAt: Date.now()
  };

  const validation = validateItem(updatedItem);
  if (!validation.isValid) {
    await tx.done;
    return { success: false, errors: validation.errors };
  }

  await itemStore.put(updatedItem);

  // If stock/price updates are provided for a specific location
  if (updates.locationId && (updates.quantity !== undefined || updates.minQuantity !== undefined || updates.sellPrice !== undefined || updates.costPrice !== undefined || updates.profitMargin !== undefined)) {
    const stockId = `${itemId}_${updates.locationId}`;
    let stock = await stockStore.get(stockId);

    if (!stock) {
      stock = { ...StockSchema, id: stockId, itemId, locationId: updates.locationId, quantity: 0 };
    }

    const oldQuantity = parseFloat(stock.quantity) || 0;
    const newQuantity = updates.quantity !== undefined ? parseFloat(updates.quantity) : oldQuantity;

    // Record Movement if quantity changed manually
    if (newQuantity !== oldQuantity) {
      const diff = newQuantity - oldQuantity;
      await recordMovement(tx, {
        itemId: itemId,
        [diff > 0 ? 'toLocationId' : 'fromLocationId']: updates.locationId,
        quantity: Math.abs(diff),
        type: 'ADJUSTMENT',
        description: `تعديل رصيد يدوي من صفحة البيانات`
      });
    }

    stock.quantity = newQuantity;
    if (updates.minQuantity !== undefined) stock.minQuantity = parseFloat(updates.minQuantity);

    // Update prices in stock if provided or calculated
    if (updates.sellPrice !== undefined) {
      stock.sellPrice = parseFloat(updates.sellPrice);
    } else if (updates.profitMargin !== undefined) {
      stock.sellPrice = newSellPrice;
    }

    if (updates.costPrice !== undefined && parseFloat(updates.costPrice) !== stock.costPrice) {
      stock.costPrice = parseFloat(updates.costPrice);
      
      // Record in price history as ADJUSTMENT so stats are updated
      await addPriceHistory({
        itemId: itemId,
        costPrice: stock.costPrice,
        source: 'ADJUSTMENT',
        sourceId: null,
        locationId: updates.locationId,
        quantity: stock.quantity,
        notes: 'تعديل سعر التكلفة يدوياً',
        date: Date.now()
      }, tx);
    }

    stock.lastUpdated = Date.now();
    await stockStore.put(stock);
  }

  await tx.done;
  trackDataChange();

  // Log update (outside tx is fine)
  addLog(EVENT_TYPES.ITEM_UPDATED, {
    itemId: itemId,
    name: updatedItem.name
  }, LOG_SEVERITY.INFO, 'items');

  return { success: true, data: updatedItem };
}


/**
 * Import Item (Smart Upsert)
 * If item exists (by SKU or Name), update stock for the specific location.
 * If not, create new item.
 */
export async function importItem(rawItem) {
  try {
    const db = await initDB();
    const allItems = await db.getAll(STORES.ITEMS);
    const locationId = rawItem.locationId || 'default';
    const now = Date.now();

    // 1. Try to find existing item
    let existingItem = null;

    // Check SKU first (Strongest Identifier)
    if (rawItem.sku && String(rawItem.sku).trim() !== "") {
      const safeSku = String(rawItem.sku).trim().toLowerCase();
      existingItem = allItems.find(i => !i.isDeleted && i.sku && i.sku.trim().toLowerCase() === safeSku);
    }

    // Check Name if not found by SKU
    if (!existingItem && rawItem.name) {
      const safeName = String(rawItem.name).trim().toLowerCase();
      existingItem = allItems.find(i => !i.isDeleted && i.name.trim().toLowerCase() === safeName);
    }

    if (existingItem) {
      // --- UPDATE EXISTING ITEM STOCK ---
      const itemId = existingItem.id;
      const stockId = `${itemId}_${locationId}`;

      // Get Stock
      let stock = await db.get(STORES.STOCKS, stockId);
      const isNewStock = !stock;

      if (isNewStock) {
        stock = {
          ...StockSchema,
          id: stockId,
          itemId: itemId,
          locationId: locationId,
          quantity: 0,
          createdAt: now
        };
      }

      const oldQuantity = stock.quantity || 0;
      const newQuantity = parseFloat(rawItem.quantity) || 0;
      const importCostPrice = parseFloat(rawItem.costPrice) || 0;

      // Update Stock Values
      stock.quantity = newQuantity;
      if (rawItem.minQuantity !== undefined) stock.minQuantity = parseFloat(rawItem.minQuantity) || 0;

      // Import services
      const { addPriceHistory, getLatestCostPrice } = await import("./priceHistory.service");
      const { recordMovement } = await import("./stock.service");

      // Calculate new cost and sell price
      let newCostPrice = await getLatestCostPrice(itemId, locationId);

      if (importCostPrice > 0) {
        newCostPrice = importCostPrice;
      }

      stock.costPrice = newCostPrice;

      // Logic for sellPrice: 
      // 1. Use provided sellPrice if available
      // 2. Otherwise auto-calculate based on margin
      let finalSellPrice = parseFloat(rawItem.sellPrice) || 0;
      const currentMargin = existingItem.profitMargin || 15;

      if (finalSellPrice <= 0 && newCostPrice > 0) {
        finalSellPrice = Math.round(newCostPrice * (1 + currentMargin / 100) * 100) / 100;
      } else if (finalSellPrice > 0 && newCostPrice > 0) {
        // Update item's profit margin based on the new provided sell price
        existingItem.profitMargin = Math.round(((finalSellPrice / newCostPrice) - 1) * 100 * 100) / 100;
      } else if (finalSellPrice <= 0) {
        finalSellPrice = existingItem.sellPrice;
      }

      stock.sellPrice = finalSellPrice;
      existingItem.sellPrice = finalSellPrice;
      existingItem.updatedAt = now;

      stock.lastUpdated = now;

      // Persist
      const tx = db.transaction([STORES.ITEMS, STORES.STOCKS, STORES.STOCK_MOVEMENTS, STORES.PRICE_HISTORY], 'readwrite');
      await tx.objectStore(STORES.STOCKS).put(stock);
      await tx.objectStore(STORES.ITEMS).put(existingItem);

      // Record Price History if cost changed
      if (importCostPrice > 0) {
        await addPriceHistory({
          itemId: itemId,
          costPrice: importCostPrice,
          source: 'ADJUSTMENT',
          sourceId: null,
          locationId: locationId,
          quantity: newQuantity,
          notes: 'تحديث سعر من الاستيراد',
          date: now
        }, tx);
      }

      // Record Movement if quantity changed
      if (newQuantity !== oldQuantity) {
        const diff = newQuantity - oldQuantity;
        await recordMovement(tx, {
          itemId: itemId,
          toLocationId: locationId,
          fromLocationId: null,
          quantity: Math.abs(diff),
          type: isNewStock ? 'INITIAL' : 'ADJUSTMENT',
          description: isNewStock ? `رصيد استيراد (جديد)` : `تحديث استيراد (تغيير رصيد)`
        });
      }

      await tx.done;
      trackDataChange();
      return { success: true, data: { ...existingItem, stock }, isUpdate: true };

    } else {
      // --- CREATE NEW ITEM ---
      return addItem(rawItem);
    }
  } catch (error) {
    console.error("Import Item Error:", error);
    return { success: false, errors: ["حدث خطأ أثناء استيراد الصنف"] };
  }
}

export async function deleteItem(itemId) {
  try {
    const db = await initDB();
    const STORE_MOVEMENTS = "stock_movements";

    // 1. Check for any transactions (Movements)
    // We check if there are any movements associated with this item
    // EXCEPTION: 'INITIAL' movement is allowed (just created), unless it was a real transaction.
    // If the ONLY movement is 'INITIAL', we allow delete.
    // If there are 'SALE', 'PURCHASE', 'TRANSFER', etc., we block.

    const allMovements = await db.getAllFromIndex(STORE_MOVEMENTS, 'itemId', itemId);

    // Filter out 'INITIAL' movements which happen on creation
    const realTransactions = allMovements.filter(m => m.type !== 'INITIAL');

    if (realTransactions.length > 0) {
      return {
        success: false,
        errors: [`لا يمكن حذف الصنف لأنه مرتبط بمعاملات مالية أو مخزنية سابقة (${realTransactions.length} حركة). يمكنك تعطيله بدلاً من ذلك.`]
      };
    }

    // 2. Check Stocks (Optional: Check if quantity is > 0)
    const allStocks = await db.getAll(STORES.STOCKS);
    const itemStocks = allStocks.filter(s => s.itemId === itemId);
    const hasInventory = itemStocks.some(s => s.quantity > 0);

    if (hasInventory && realTransactions.length > 0) {
      return {
        success: false,
        errors: ["لا يمكن حذف صنف لديه رصيد حالي في المخازن"]
      };
    }

    // 3. Mark as Deleted (Soft Delete) or Hard Delete?
    // User requested "delete", but usually Soft Delete is safer. 
    // However, if no transactions exist, Hard Delete is acceptable to clean up.
    // Let's do Soft Delete to be safe, OR Hard Delete since we verified no transactions.

    // DECISION: Since we verified NO transactions, a Hard Delete is actually safe and cleaner.
    // BUT to keep history if he changes his mind, let's just mark isDeleted=true

    const item = await db.get(STORES.ITEMS, itemId);
    if (!item) return { success: false, errors: ["الصنف غير موجود"] };

    item.isDeleted = true;
    item.isActive = false;
    item.updatedAt = Date.now();

    await db.put(STORES.ITEMS, item);
    trackDataChange();

    await addLog(EVENT_TYPES.ITEM_DELETED, {
      itemId: itemId,
      name: item.name
    }, LOG_SEVERITY.WARNING, 'items');
    return { success: true };

  } catch (error) {
    console.error("Delete Item Error:", error);
    return { success: false, errors: ["حدث خطأ أثناء حذف الصنف"] };
  }
}

export async function getItemUsageStatus(itemId) {
  try {
    const db = await initDB();
    const movements = await db.getAllFromIndex('stock_movements', 'itemId', itemId);
    
    // 'INITIAL' is the movement created when the item is first added
    const realMovements = movements.filter(m => m.type !== 'INITIAL');
    
    const isUsedInInvoices = movements.some(m => ['SALE', 'PURCHASE', 'SALE_RETURN', 'PURCHASE_RETURN'].includes(m.type));
    const isUsedInInventory = realMovements.length > 0;
    
    // In this system, Invoice use implies Accounting use as well
    // Check treasury for any direct links? (Usually linked through sales/purchases)
    const isLinkedToAccounting = isUsedInInvoices; 

    return {
      isUsedInInvoices,
      isUsedInInventory,
      isLinkedToAccounting,
      isUsedAtAll: movements.length > 0 && (movements.length > 1 || (movements[0] && movements[0].type !== 'INITIAL'))
    };
  } catch (error) {
    console.error("Usage Check Error:", error);
    return { isUsedInInvoices: false, isUsedInInventory: false, isLinkedToAccounting: false, isUsedAtAll: false };
  }
}
