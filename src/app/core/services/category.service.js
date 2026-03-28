// src/app/core/services/category.service.js

import { initDB, trackDataChange } from "../../utils/db";
import CategorySchema from "../schemas/category.schema";
import { addLog } from "./log.service";
import { EVENT_TYPES } from "../../../constants/eventTypes";
import { LOG_SEVERITY } from "../../../constants/logSeverity";

import { STORES } from "../constants/database";

// Add new category
export async function addCategory(rawCategory) {
    try {
        const now = Date.now();
        const category = {
            ...CategorySchema,
            ...rawCategory,
            id: crypto.randomUUID(),
            createdAt: now,
            updatedAt: now,
        };

        const db = await initDB();
    await db.put(STORES.CATEGORIES, category);
        await trackDataChange();

        await addLog(EVENT_TYPES.CATEGORY_CREATED, {
            categoryId: category.id,
            name: category.name
        }, LOG_SEVERITY.INFO, 'items');

        return { success: true, data: category };
    } catch (error) {
        console.error("Add Category Error:", error);
        return { success: false, errors: ["Unexpected error while adding category"] };
    }
}

// Get all categories with dynamic itemCount
export async function getCategories() {
    const db = await initDB();
    const categories = await db.getAll(STORES.CATEGORIES);

    // Fallback: Get all items to calculate counts if itemCount in DB is not reliable or if we want on-the-fly accuracy
    const items = await db.getAll(STORES.ITEMS);

    return categories.map(cat => ({
        ...cat,
        itemCount: items.filter(i => i.categoryId === cat.id && !i.isDeleted).length
    }));
}

// Get category by ID with dynamic itemCount
export async function getCategoryById(id) {
    const db = await initDB();
    const category = await db.get(STORES.CATEGORIES, id);
    if (!category) return null;

    const items = await db.getAll(STORES.ITEMS);
    return {
        ...category,
        itemCount: items.filter(i => i.categoryId === id && !i.isDeleted).length
    };
}

// Update category
export async function updateCategory(id, updates) {
    const db = await initDB();
    const category = await db.get(STORES.CATEGORIES, id);

    if (!category) {
        return { success: false, errors: ["Category not found"] };
    }

    const updatedCategory = {
        ...category,
        ...updates,
        updatedAt: Date.now(),
    };

    await db.put(STORES.CATEGORIES, updatedCategory);
    await trackDataChange();

    await addLog(EVENT_TYPES.CATEGORY_UPDATED, {
        categoryId: id,
        name: updatedCategory.name
    }, LOG_SEVERITY.INFO, 'items');
    return { success: true, data: updatedCategory };
}

// Get or Create category by name (useful for simple string categorization)
export async function getOrCreateCategoryByName(name) {
    if (!name || name.trim() === "") return null;

    const all = await getCategories();
    const existing = all.find(c => c.name.toLowerCase() === name.trim().toLowerCase());

    if (existing) return existing;

    const result = await addCategory({ name: name.trim() });
    return result.success ? result.data : null;
}
