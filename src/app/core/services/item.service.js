// src/app/core/services/item.service.js

import { initDB } from "../../utils/db";
import { validateItem } from "../validators/item.validator";
import { validateStock } from "../validators/stock.validator";
import ItemSchema from "../schemas/item.schema";
import StockSchema from "../schemas/stock.schema";

const STORE_ITEMS = "items";
const STORE_STOCKS = "stocks";

/**
 * Add new item and its initial stock at a location
 */
export async function addItem(rawItem) {
  try {
    const db = await initDB();
    const now = Date.now();

    // 0. Check for duplicate name or SKU
    const allItems = await db.getAll(STORE_ITEMS);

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

    // 1. Prepare descriptive item
    const item = {
      ...ItemSchema,
      id: crypto.randomUUID(),
      name: rawItem.name,
      sku: rawItem.sku,
      categoryId: rawItem.categoryId,
      unit: rawItem.unit,
      costPrice: parseFloat(rawItem.costPrice) || 0,
      sellPrice: parseFloat(rawItem.sellPrice) || 0,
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
      // Move prices to stock as they are "current price" (non-descriptive)
      costPrice: parseFloat(rawItem.costPrice) || 0,
      sellPrice: parseFloat(rawItem.sellPrice) || 0,
      lastUpdated: now
    };

    // 4. Validate Stock
    const stockValidation = validateStock(stock);
    if (!stockValidation.isValid) {
      return { success: false, errors: stockValidation.errors };
    }

    // Pre-import stock service to avoid closing the transaction due to await import()
    const { recordMovement } = await import("./stock.service");

    // 5. Atomic Save
    const tx = db.transaction([STORE_ITEMS, STORE_STOCKS, "stock_movements"], 'readwrite');
    await tx.objectStore(STORE_ITEMS).add(item);
    await tx.objectStore(STORE_STOCKS).add(stock);

    // 6. Record Initial Movement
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
  const items = await db.getAll(STORE_ITEMS);
  const activeItems = items.filter(i => !i.isDeleted);

  if (!includeStock) return activeItems;

  const stocks = await db.getAll(STORE_STOCKS);

  // Aggregate stock for each item (sum of all locations)
  return activeItems.map(item => {
    const itemStocks = stocks.filter(s => s.itemId === item.id);
    const totalQuantity = itemStocks.reduce((sum, s) => sum + (parseFloat(s.quantity) || 0), 0);

    // For display, we might pick the primary location's price or just the first one found
    const firstStock = itemStocks[0] || {};

    return {
      ...item,
      quantity: totalQuantity, // Aggregate
      costPrice: firstStock.costPrice || 0,
      sellPrice: firstStock.sellPrice || 0,
      minQuantity: firstStock.minQuantity || 0
    };
  });
}

export async function getItemById(itemId, locationId = null) {
  const db = await initDB();
  const item = await db.get(STORE_ITEMS, itemId);
  if (!item) return null;

  if (locationId) {
    const stockId = `${itemId}_${locationId}`;
    const stock = await db.get(STORE_STOCKS, stockId);
    return { ...item, stock };
  }

  // Get all stocks if no specific location requested
  const allStocks = await db.getAll(STORE_STOCKS);
  const itemStocks = allStocks.filter(s => s.itemId === itemId);
  return { ...item, stocks: itemStocks };
}

export async function toggleItemStatus(itemId) {
  const db = await initDB();
  const item = await db.get(STORE_ITEMS, itemId);
  if (!item) return { success: false, error: "Item not found" };

  item.isActive = !item.isActive;
  item.updatedAt = Date.now();
  await db.put(STORE_ITEMS, item);
  return { success: true, data: item };
}

export async function updateItem(itemId, updates) {
  const db = await initDB();
  const item = await db.get(STORE_ITEMS, itemId);
  if (!item) return { success: false, errors: ["Item not found"] };

  // Check for duplicate name or SKU if being changed
  const allItems = await db.getAll(STORE_ITEMS);

  if (updates.name && updates.name.trim().toLowerCase() !== item.name.toLowerCase()) {
    const isDuplicate = allItems.some(i => !i.isDeleted && i.id !== itemId && i.name.trim().toLowerCase() === updates.name.trim().toLowerCase());
    if (isDuplicate) {
      return { success: false, errors: ["اسم الصنف موجود بالفعل"] };
    }
  }

  if (updates.sku && updates.sku.trim() !== "" && updates.sku.trim().toLowerCase() !== (item.sku || "").toLowerCase()) {
    const isDuplicate = allItems.some(i => !i.isDeleted && i.id !== itemId && i.sku?.trim().toLowerCase() === updates.sku.trim().toLowerCase());
    if (isDuplicate) {
      return { success: false, errors: ["كود الصنف (SKU) مستخدم بالفعل لصنف آخر"] };
    }
  }

  const updatedItem = {
    ...item,
    name: updates.name !== undefined ? updates.name : item.name,
    sku: updates.sku !== undefined ? updates.sku : item.sku,
    categoryId: updates.categoryId !== undefined ? updates.categoryId : item.categoryId,
    unit: updates.unit !== undefined ? updates.unit : item.unit,
    costPrice: updates.costPrice !== undefined ? parseFloat(updates.costPrice) : item.costPrice,
    sellPrice: updates.sellPrice !== undefined ? parseFloat(updates.sellPrice) : item.sellPrice,
    description: updates.description !== undefined ? updates.description : item.description,
    updatedAt: Date.now()
  };

  const validation = validateItem(updatedItem);
  if (!validation.isValid) return { success: false, errors: validation.errors };

  await db.put(STORE_ITEMS, updatedItem);

  // If stock updates are provided for a specific location
  if (updates.locationId && (updates.quantity !== undefined || updates.costPrice !== undefined || updates.sellPrice !== undefined)) {
    const stockId = `${itemId}_${updates.locationId}`;
    let stock = await db.get(STORE_STOCKS, stockId);

    if (!stock) {
      stock = { ...StockSchema, id: stockId, itemId, locationId: updates.locationId };
    }

    if (updates.quantity !== undefined) stock.quantity = parseFloat(updates.quantity);
    if (updates.costPrice !== undefined) stock.costPrice = parseFloat(updates.costPrice);
    if (updates.sellPrice !== undefined) stock.sellPrice = parseFloat(updates.sellPrice);
    if (updates.minQuantity !== undefined) stock.minQuantity = parseFloat(updates.minQuantity);

    stock.lastUpdated = Date.now();
    await db.put(STORE_STOCKS, stock);
  }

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
    const allItems = await db.getAll(STORE_ITEMS);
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
      let stock = await db.get(STORE_STOCKS, stockId);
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

      // Update Stock Values (Always overwrite with imported values if present)
      stock.quantity = newQuantity;

      if (rawItem.costPrice !== undefined) stock.costPrice = parseFloat(rawItem.costPrice) || 0;
      if (rawItem.sellPrice !== undefined) stock.sellPrice = parseFloat(rawItem.sellPrice) || 0;
      if (rawItem.minQuantity !== undefined) stock.minQuantity = parseFloat(rawItem.minQuantity) || 0;

      stock.lastUpdated = now;

      // Update Item Global Prices (Reflect latest import)
      if (rawItem.costPrice !== undefined) existingItem.costPrice = parseFloat(rawItem.costPrice) || existingItem.costPrice;
      if (rawItem.sellPrice !== undefined) existingItem.sellPrice = parseFloat(rawItem.sellPrice) || existingItem.sellPrice;
      existingItem.updatedAt = now;

      // Persist
      const tx = db.transaction([STORE_ITEMS, STORE_STOCKS, "stock_movements"], 'readwrite');
      await tx.objectStore(STORE_STOCKS).put(stock);
      await tx.objectStore(STORE_ITEMS).put(existingItem);

      // Record Movement if quantity changed
      // Import usually sets the "Balance", so the movement is the difference (Adjustment)
      // OR we can log it as 'IMPORT' type if we had one, but 'ADJUSTMENT' or 'INITIAL' is close enough.
      // If it's new stock record, it's INITIAL.
      if (newQuantity !== oldQuantity) {
        const diff = newQuantity - oldQuantity;
        // Import stock service dynamically
        const { recordMovement } = await import("./stock.service");

        await recordMovement(tx, {
          itemId: itemId,
          toLocationId: locationId, // For IN
          fromLocationId: null,      // For OUT/ADJUSTMENT
          quantity: Math.abs(diff),
          type: isNewStock ? 'INITIAL' : 'ADJUSTMENT',
          description: isNewStock ? `رصيد استيراد (جديد)` : `تحديث استيراد (تغيير رصيد)`
        });
      }

      await tx.done;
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
    const allStocks = await db.getAll(STORE_STOCKS);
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

    const item = await db.get(STORE_ITEMS, itemId);
    if (!item) return { success: false, errors: ["الصنف غير موجود"] };

    item.isDeleted = true;
    item.isActive = false;
    item.updatedAt = Date.now();

    await db.put(STORE_ITEMS, item);
    return { success: true };

  } catch (error) {
    console.error("Delete Item Error:", error);
    return { success: false, errors: ["حدث خطأ أثناء حذف الصنف"] };
  }
}
