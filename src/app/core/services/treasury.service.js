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

        const amount = parseFloat(transaction.amount) || 0;
        const newTx = {
            ...transaction,
            amount: amount,
            createdAt: now
        };

        const tx = db.transaction([STORE_TREASURY, 'app-config'], 'readwrite');
        await tx.objectStore(STORE_TREASURY).add(newTx);

        // Update cached balance in config
        const configStore = tx.objectStore('app-config');
        const config = await configStore.get('config');
        if (config) {
            const currentBalance = parseFloat(config.cashBalance) || 0;
            const change = transaction.type === 'INCOME' ? amount : -amount;
            config.cashBalance = currentBalance + change;
            await configStore.put(config);
        }

        await tx.done;
        return { success: true, data: newTx };
    } catch (error) {
        console.error("Error adding transaction:", error);
        return { success: false, error: "فشل إضافة العملية" };
    }
}
