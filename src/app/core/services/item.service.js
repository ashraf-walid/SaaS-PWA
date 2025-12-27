import { initDB } from "../../utils/db";
import { validateItem } from "../validators/item.validator";
import ItemSchema from "../schemas/item.schema";

// DB constants
const STORE_NAME = "items";

// Add new item
export async function addItem(rawItem) {
  try {
    // 1. Prepare item based on schema
    const now = Date.now();

    const item = {
      ...ItemSchema,
      ...rawItem,
      id: crypto.randomUUID(), // Generate local UUID
      createdAt: now,
      updatedAt: now,
      isDeleted: false,
    };

    // 2. Validate item
    const validation = validateItem(item);
    if (!validation.isValid) {
      return {
        success: false,
        errors: validation.errors,
      };
    }

    // 3. Save to IndexedDB
    const db = await initDB();
    await db.put(STORE_NAME, item);

    // 4. Return success result
    return {
      success: true,
      data: item,
    };
  } catch (error) {
    console.error("Add Item Error:", error);

    return {
      success: false,
      errors: ["Unexpected error while adding item"],
    };
  }
}

// Read all items
export async function getItems() {
  const db = await initDB();
  const items = await db.getAll(STORE_NAME);

  // Exclude soft-deleted items
  return items.filter(item => !item.isDeleted);
}

export async function toggleItemStatus(itemId) {
  const db = await initDB();
  const item = await db.get(STORE_NAME, itemId);

  if (!item) {
    return { success: false, error: "Item not found" };
  }

  item.isActive = !item.isActive;
  item.updatedAt = Date.now();

  await db.put(STORE_NAME, item);

  return { success: true, data: item };
}

export async function updateItem(itemId, updates) {
  const db = await initDB();
  const item = await db.get(STORE_NAME, itemId);

  if (!item) {
    return { success: false, errors: ["Item not found"] };
  }

  const updatedItem = {
    ...item,
    ...updates,
    updatedAt: Date.now(),
  };

  const validation = validateItem(updatedItem);
  if (!validation.isValid) {
    return { success: false, errors: validation.errors };
  }

  await db.put(STORE_NAME, updatedItem);

  return { success: true, data: updatedItem };
}

export async function getItemById(itemId) {
  const db = await initDB();
  return db.get(STORE_NAME, itemId);
}
