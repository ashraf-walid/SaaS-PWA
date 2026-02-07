// src/app/core/services/expense.service.js

import { initDB, trackDataChange } from "../../utils/db";
import { addLog } from "./log.service";
import { EVENT_TYPES } from "../../../constants/eventTypes";
import { LOG_SEVERITY } from "../../../constants/logSeverity";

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
 * Delete an expense (Warning: This doesn't currently revert treasury, but can be added if needed)
 */
export async function deleteExpense(id) {
    const db = await initDB();
    await db.delete(STORE_EXPENSES, id);
    await trackDataChange();
    return { success: true };
}
