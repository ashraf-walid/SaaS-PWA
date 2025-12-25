// src/app/core/services/item.service.js

import { validateItem } from "../validators/item.validator";
import ItemSchema from "../schemas/item.schema";
import { openDB } from "idb";

// DB constants
const DB_NAME = "app-db";
const STORE_NAME = "items";

// Initialize items store if not exists
async function initItemDB() {
  return openDB(DB_NAME, 2, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    },
  });
}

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
    const db = await initItemDB();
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
