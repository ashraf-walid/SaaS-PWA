// src/app/core/services/reconciliation.service.js

import { initDB, trackDataChange } from "../../utils/db";
import { addLog } from "./log.service";
import { EVENT_TYPES } from "../../../constants/eventTypes";
import { LOG_SEVERITY } from "../../../constants/logSeverity";

const STORES = {
  ITEMS: "items",
  STOCKS: "stocks",
  STOCK_MOVEMENTS: "stock_movements",
  RECONCILIATIONS: "reconciliations"
};

/**
 * Get items that have had actual movements (sales or purchases)
 */
export async function getItemsWithMovements() {
  try {
    const db = await initDB();
    const [allItems, allStocks, allMovements] = await Promise.all([
      db.getAll(STORES.ITEMS),
      db.getAll(STORES.STOCKS),
      db.getAll(STORES.STOCK_MOVEMENTS)
    ]);

    // Get items that have movements
    const itemsWithMovements = allItems
      .filter(item => !item.isDeleted)
      .map(item => {
        const itemStocks = allStocks.filter(s => s.itemId === item.id);
        const itemMovements = allMovements.filter(m => m.itemId === item.id);

        // Only include items with actual movements (not just INITIAL)
        const hasRealMovements = itemMovements.some(m =>
          m.type === 'SALE' || m.type === 'PURCHASE' || m.type === 'TRANSFER' || m.type === 'ADJUSTMENT'
        );

        if (!hasRealMovements && itemMovements.length === 0) {
          return null;
        }

        const totalQuantity = itemStocks.reduce((sum, s) => sum + (parseFloat(s.quantity) || 0), 0);

        return {
          ...item,
          totalQuantity,
          stocks: itemStocks,
          movementsCount: itemMovements.length,
          lastMovement: itemMovements.length > 0
            ? itemMovements.sort((a, b) => b.createdAt - a.createdAt)[0]
            : null
        };
      })
      .filter(Boolean);

    return itemsWithMovements;
  } catch (error) {
    console.error("Get Items With Movements Error:", error);
    return [];
  }
}

/**
 * Apply reconciliation adjustment to stock
 */
export async function applyReconciliation({
  itemId,
  locationId,
  systemQuantity,
  physicalQuantity,
  reason,
  notes
}) {
  try {
    const db = await initDB();

    // Check if reconciliations store exists
    if (!db.objectStoreNames.contains(STORES.RECONCILIATIONS)) {
      return {
        success: false,
        errors: ["قاعدة البيانات تحتاج إلى تحديث. يرجى إعادة تحميل الصفحة (F5)"]
      };
    }

    const now = Date.now();
    const difference = physicalQuantity - systemQuantity;

    if (difference === 0) {
      return { success: false, errors: ["لا يوجد فرق في الكمية"] };
    }

    // Pre-import services
    const { recordMovement } = await import("./stock.service");

    const tx = db.transaction([STORES.STOCKS, STORES.STOCK_MOVEMENTS, STORES.ITEMS, STORES.RECONCILIATIONS], 'readwrite');

    const stockStore = tx.objectStore(STORES.STOCKS);
    const itemStore = tx.objectStore(STORES.ITEMS);
    const reconciliationStore = tx.objectStore(STORES.RECONCILIATIONS);

    // Get stock
    const stockId = `${itemId}_${locationId}`;
    const stock = await stockStore.get(stockId);

    if (!stock) {
      return { success: false, errors: ["لم يتم العثور على رصيد الصنف في هذا المخزن"] };
    }

    // Get item
    const item = await itemStore.get(itemId);
    if (!item) {
      return { success: false, errors: ["لم يتم العثور على الصنف"] };
    }

    // Update stock quantity
    stock.quantity = physicalQuantity;
    stock.lastUpdated = now;
    await stockStore.put(stock);

    // Record movement
    await recordMovement(tx, {
      itemId,
      fromLocationId: difference < 0 ? locationId : null,
      toLocationId: difference > 0 ? locationId : null,
      quantity: Math.abs(difference),
      type: 'ADJUSTMENT',
      description: `تسوية مخزون: ${reason} - ${notes || 'بدون ملاحظات'}`
    });

    // Save reconciliation record
    const reconciliation = {
      id: crypto.randomUUID(),
      itemId,
      itemName: item.name,
      locationId,
      systemQuantity,
      physicalQuantity,
      difference,
      reason,
      notes: notes || '',
      costPrice: stock.costPrice || 0,
      totalValue: Math.abs(difference) * (stock.costPrice || 0),
      createdAt: now,
      createdBy: 'admin' // TODO: Get from auth context
    };

    await reconciliationStore.add(reconciliation);

    await tx.done;
    trackDataChange();

    await addLog(EVENT_TYPES.STOCK_INCREASED, {
      itemId,
      itemName: item.name,
      difference,
      reason,
      locationId
    }, LOG_SEVERITY.INFO, 'inventory');

    return { success: true, data: reconciliation };
  } catch (error) {
    console.error("Apply Reconciliation Error:", error);
    return { success: false, errors: ["حدث خطأ أثناء تطبيق التسوية"] };
  }
}

/**
 * Get all reconciliation history
 */
export async function getReconciliationHistory(itemId = null) {
  try {
    const db = await initDB();

    // Check if reconciliations store exists
    if (!db.objectStoreNames.contains(STORES.RECONCILIATIONS)) {
      console.warn("Reconciliations store not found. Database needs upgrade.");
      return [];
    }

    const allReconciliations = await db.getAll(STORES.RECONCILIATIONS);

    if (itemId) {
      return allReconciliations
        .filter(r => r.itemId === itemId)
        .sort((a, b) => b.createdAt - a.createdAt);
    }

    return allReconciliations.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    console.error("Get Reconciliation History Error:", error);
    return [];
  }
}

/**
 * Get reconciliation statistics
 */
export async function getReconciliationStats() {
  try {
    const reconciliations = await getReconciliationHistory();

    const totalReconciliations = reconciliations.length;
    const totalLosses = reconciliations
      .filter(r => r.difference < 0)
      .reduce((sum, r) => sum + r.totalValue, 0);
    const totalGains = reconciliations
      .filter(r => r.difference > 0)
      .reduce((sum, r) => sum + r.totalValue, 0);

    const reasonBreakdown = reconciliations.reduce((acc, r) => {
      acc[r.reason] = (acc[r.reason] || 0) + 1;
      return acc;
    }, {});

    return {
      totalReconciliations,
      totalLosses,
      totalGains,
      netImpact: totalGains - totalLosses,
      reasonBreakdown
    };
  } catch (error) {
    console.error("Get Reconciliation Stats Error:", error);
    return {
      totalReconciliations: 0,
      totalLosses: 0,
      totalGains: 0,
      netImpact: 0,
      reasonBreakdown: {}
    };
  }
}
