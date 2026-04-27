// src/app/core/services/expense.service.js

import { initDB, trackDataChange } from "../../utils/db";
import { addLog } from "./log.service";
import { EVENT_TYPES } from "../constants/eventTypes";
import { LOG_SEVERITY } from "../constants/logSeverity";

const STORE_EXPENSES = "expenses";
const STORE_EXP_CATS = "expense_categories";
const STORE_TREASURY = "treasury";

/**
 * Get all expense categories
 */
export async function getExpenseCategories() {
    const db = await initDB();
    const cats = await db.getAll(STORE_EXP_CATS);

    // Default categories if empty
    if (cats.length === 0) {
        const defaults = [
            { id: 'rent', name: 'إيجار', createdAt: Date.now() },
            { id: 'electricity', name: 'كهرباء ومياه', createdAt: Date.now() },
            { id: 'salaries', name: 'رواتب موظفين', createdAt: Date.now() },
            { id: 'maintenance', name: 'صيانة', createdAt: Date.now() },
            { id: 'other', name: 'مصروفات أخرى', createdAt: Date.now() }
        ];
        const tx = db.transaction(STORE_EXP_CATS, 'readwrite');
        for (const cat of defaults) {
            await tx.store.add(cat);
        }
        await tx.done;
        return defaults;
    }

    return cats;
}

/**
 * Add a new expense category
 */
export async function addExpenseCategory(name) {
    const db = await initDB();
    const category = {
        id: crypto.randomUUID(),
        name,
        createdAt: Date.now()
    };
    await db.add(STORE_EXP_CATS, category);
    await trackDataChange();
    return { success: true, data: category };
}

/**
 * Get all expenses
 */
export async function getExpenses() {
    const db = await initDB();
    const expenses = await db.getAll(STORE_EXPENSES);
    return expenses.sort((a, b) => b.date - a.date);
}

/**
 * Helper to check if a timestamp is from today
 * Handles device clock manipulation by comparing with current time and ensuring
 * it's the same calendar day.
 */
function isCreatedToday(createdAt) {
    if (!createdAt) return false;

    const now = new Date();
    const created = new Date(createdAt);

    // Basic calendar day check
    const isSameDay =
        now.getFullYear() === created.getFullYear() &&
        now.getMonth() === created.getMonth() &&
        now.getDate() === created.getDate();

    if (!isSameDay) return false;

    // Clock Manipulation Check: 
    // If the current time is EARLIER than the creation time, 
    // it means the user likely moved the clock back.
    if (Date.now() < createdAt - 60000) { // 1 minute grace period for small drifts
        return false;
    }

    return true;
}

/**
 * Add a new expense record
 */
export async function addExpense(expenseData) {
    try {
        const db = await initDB();
        const now = Date.now();

        const expense = {
            id: crypto.randomUUID(),
            ...expenseData,
            amount: parseFloat(expenseData.amount) || 0,
            date: expenseData.date ? new Date(expenseData.date).getTime() : now,
            createdAt: now,
            updatedAt: now
        };

        const tx = db.transaction([STORE_EXPENSES, STORE_TREASURY], 'readwrite');

        // 1. Add Expense Record
        await tx.objectStore(STORE_EXPENSES).add(expense);

        // 2. Add Treasury Entry (EXPENSE)
        await tx.objectStore(STORE_TREASURY).add({
            type: 'EXPENSE',
            category: 'EXPENSE', // Type of treasury entry
            expenseId: expense.id,
            expenseCategory: expense.categoryName,
            amount: expense.amount,
            description: `مصروفات: ${expense.categoryName} - ${expense.note || ''}`,
            createdBy: expense.createdBy, // Tracking the user
            assignedTo: expense.assignedUserId || expense.createdBy, // Track custody
            createdAt: now
        });

        await tx.done;
        await trackDataChange();

        await addLog(EVENT_TYPES.CASH_OUT, {
            amount: expense.amount,
            category: expense.categoryName,
            note: expense.note
        }, LOG_SEVERITY.INFO, 'treasury');

        return { success: true, data: expense };
    } catch (error) {
        console.error("Add Expense Error:", error);
        return { success: false, error: "فشل إضافة المصروف" };
    }
}

/**
 * Update an existing expense record (Atomic)
 */
export async function updateExpense(id, updates) {
    try {
        const db = await initDB();
        const now = Date.now();

        // 1. Fetch current record
        const currentExpense = await db.get(STORE_EXPENSES, id);
        if (!currentExpense) {
            return { success: false, error: "المصروف غير موجود" };
        }

        // 2. Security Check: Only allow updates for expenses created TODAY
        if (!isCreatedToday(currentExpense.createdAt)) {
            return { success: false, error: "لا يمكن تعديل المصروفات التي تمت في أيام سابقة" };
        }

        const tx = db.transaction([STORE_EXPENSES, STORE_TREASURY], 'readwrite');
        const expenseStore = tx.objectStore(STORE_EXPENSES);
        const treasuryStore = tx.objectStore(STORE_TREASURY);

        // 3. Update Expense Object
        const updatedExpense = {
            ...currentExpense,
            ...updates,
            amount: parseFloat(updates.amount) || currentExpense.amount,
            updatedAt: now
        };

        await expenseStore.put(updatedExpense);

        // 4. Update Treasury Entry
        const treasuryEntries = await treasuryStore.getAll();
        const treasuryEntry = treasuryEntries.find(e => e.expenseId === id);

        if (treasuryEntry) {
            await treasuryStore.put({
                ...treasuryEntry,
                amount: updatedExpense.amount,
                expenseCategory: updatedExpense.categoryName,
                description: `تعديل مصروف: ${updatedExpense.categoryName} - ${updatedExpense.note || ''}`,
                updatedAt: now
            });
        }

        await tx.done;
        await trackDataChange();

        return { success: true, data: updatedExpense };
    } catch (error) {
        console.error("Update Expense Error:", error);
        return { success: false, error: "فشل تحديث المصروف" };
    }
}

/**
 * Delete an expense record (Atomic)
 */
export async function deleteExpense(id) {
    try {
        const db = await initDB();

        // 1. Fetch current record
        const currentExpense = await db.get(STORE_EXPENSES, id);
        if (!currentExpense) {
            return { success: false, error: "المصروف غير موجود" };
        }

        // 2. Security Check: Only allow deletion for expenses created TODAY
        if (!isCreatedToday(currentExpense.createdAt)) {
            return { success: false, error: "لا يمكن حذف المصروفات التي تمت في أيام سابقة" };
        }

        const tx = db.transaction([STORE_EXPENSES, STORE_TREASURY], 'readwrite');
        const expenseStore = tx.objectStore(STORE_EXPENSES);
        const treasuryStore = tx.objectStore(STORE_TREASURY);

        // 3. Delete Expense
        await expenseStore.delete(id);

        // 4. Delete Treasury Entry
        const treasuryEntries = await treasuryStore.getAll();
        const treasuryEntry = treasuryEntries.find(e => e.expenseId === id);

        if (treasuryEntry) {
            await treasuryStore.delete(treasuryEntry.id);
        }

        await tx.done;
        await trackDataChange();

        return { success: true };
    } catch (error) {
        console.error("Delete Expense Error:", error);
        return { success: false, error: "فشل حذف المصروف" };
    }
}
