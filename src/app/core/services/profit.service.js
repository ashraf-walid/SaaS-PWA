// src/app/core/services/profit.service.js

import { getSales } from "./sale.service";
import { getSaleReturns } from "./saleReturn.service";
import { getExpenses } from "./expense.service";

/**
 * Get profit report details for a specific date range
 * @param {number} startDateMs - Start of period in milliseconds
 * @param {number} endDateMs - End of period in milliseconds
 */
export async function getProfitReport(startDateMs, endDateMs) {
    try {
        const rawSales = await getSales();
        const rawReturns = await getSaleReturns();
        const rawExpenses = await getExpenses();

        // Filter out by Date
        const sales = rawSales.filter(s => s.createdAt >= startDateMs && s.createdAt <= endDateMs);
        const returns = rawReturns.filter(r => r.createdAt >= startDateMs && r.createdAt <= endDateMs);
        const expenses = rawExpenses.filter(e => e.date >= startDateMs && e.date <= endDateMs);

        // 1. Gross Profit from Sales
        const totalSalesProfit = sales.reduce((sum, sale) => sum + (parseFloat(sale.totalProfit) || 0), 0);
        const totalSalesAmount = sales.reduce((sum, sale) => sum + (parseFloat(sale.grandTotal) || 0), 0);

        // 2. Profit Reversed from Returns
        const totalReturnsProfitReversed = returns.reduce((sum, r) => sum + (parseFloat(r.totalProfitReversed) || 0), 0);
        const totalReturnsAmount = returns.reduce((sum, r) => sum + (parseFloat(r.grandTotal) || 0), 0);

        // 3. Gross Profit
        const grossProfit = totalSalesProfit - totalReturnsProfitReversed;

        // 4. Expenses
        const totalExpenses = expenses.reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);

        // 5. Net Profit
        const netProfit = grossProfit - totalExpenses;

        return {
            success: true,
            data: {
                totalSalesAmount,
                totalReturnsAmount,
                totalSalesProfit,
                totalReturnsProfitReversed,
                grossProfit,
                totalExpenses,
                netProfit,
                counts: {
                    sales: sales.length,
                    returns: returns.length,
                    expenses: expenses.length
                }
            }
        };
    } catch (error) {
        console.error("Profit Report calculation error:", error);
        return {
            success: false,
            errors: ["حدث خطأ أثناء حساب تقرير الأرباح"]
        };
    }
}
