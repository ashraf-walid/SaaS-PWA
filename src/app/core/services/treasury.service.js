// src/app/core/services/treasury.service.js

import { initDB } from "../../utils/db";

const STORE_TREASURY = "treasury";

/**
 * Get the current cash balance by summing all transactions
 */
export async function getTreasuryBalance() {
    try {
        const db = await initDB();
        const transactions = await db.getAll(STORE_TREASURY);

        return transactions.reduce((balance, tx) => {
            const amount = parseFloat(tx.amount) || 0;
            if (tx.type === 'INCOME') {
                return balance + amount;
            } else if (tx.type === 'EXPENSE') {
                return balance - amount;
            }
            return balance;
        }, 0);
    } catch (error) {
        console.error("Error calculating treasury balance:", error);
        return 0;
    }
}

/**
 * Get all treasury transactions
 */
export async function getTreasuryTransactions() {
    const db = await initDB();
    const txs = await db.getAll(STORE_TREASURY);
    return txs.sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Add a manual transaction (Income/Expense)
 */
export async function addTransaction(transaction) {
    try {
        const db = await initDB();
        const now = Date.now();

        const newTx = {
            ...transaction,
            amount: parseFloat(transaction.amount) || 0,
            createdAt: now
        };

        await db.add(STORE_TREASURY, newTx);

        // Optional: Also update the cached balance in config for faster access 
        // but since we want "correct from transactions", we won't strictly rely on it.

        return { success: true, data: newTx };
    } catch (error) {
        console.error("Error adding transaction:", error);
        return { success: false, error: "فشل إضافة العملية" };
    }
}
