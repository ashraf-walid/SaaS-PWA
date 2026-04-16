// src/app/core/services/profit.service.js

import { getSales } from "./sale.service";
import { getSaleReturns } from "./saleReturn.service";
import { getExpenses } from "./expense.service";
import { getReconciliationHistory } from "./reconciliation.service";

/**
 * Get profit report details for a specific date range
 * @param {number} startDateMs - Start of period in milliseconds
 * @param {number} endDateMs - End of period in milliseconds
 */
export async function getProfitReport(startDateMs, endDateMs) {
    try {
        const [rawSales, rawReturns, rawExpenses, rawReconciliations] = await Promise.all([
            getSales(),
            getSaleReturns(),
            getExpenses(),
            getReconciliationHistory()
        ]);

        // Filter by Date
        const sales = rawSales.filter(s => s.createdAt >= startDateMs && s.createdAt <= endDateMs);
        const returns = rawReturns.filter(r => r.createdAt >= startDateMs && r.createdAt <= endDateMs);
        const expenses = rawExpenses.filter(e => e.date >= startDateMs && e.date <= endDateMs);
        const reconciliations = rawReconciliations.filter(r => r.createdAt >= startDateMs && r.createdAt <= endDateMs);

        // 1. Gross Profit from Sales
        const totalSalesProfit = sales.reduce((sum, sale) => sum + (parseFloat(sale.totalProfit) || 0), 0);
        const totalSalesAmount = sales.reduce((sum, sale) => sum + (parseFloat(sale.grandTotal) || 0), 0);

        // 2. Profit Reversed from Returns
        const totalReturnsProfitReversed = returns.reduce((sum, r) => sum + (parseFloat(r.totalProfitReversed) || 0), 0);
        const totalReturnsAmount = returns.reduce((sum, r) => sum + (parseFloat(r.grandTotal) || 0), 0);

        // 3. Gross Profit
        const grossProfit = totalSalesProfit - totalReturnsProfitReversed;

        // 4. Reconciliation Impact
        // Losses: negative difference = stock shrinkage (cost is a loss)
        const reconciliationLosses = reconciliations
            .filter(r => r.difference < 0)
            .reduce((sum, r) => sum + (parseFloat(r.totalValue) || 0), 0);
        // Gains: positive difference = stock surplus (cost value added back)
        const reconciliationGains = reconciliations
            .filter(r => r.difference > 0)
            .reduce((sum, r) => sum + (parseFloat(r.totalValue) || 0), 0);
        // Net: gains - losses (negative = net loss, positive = net gain)
        const reconciliationNetImpact = reconciliationGains - reconciliationLosses;

        // 5. Expenses
        const totalExpenses = expenses.reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);

        // 6. Net Profit
        const netProfit = grossProfit + reconciliationNetImpact - totalExpenses;

        return {
            success: true,
            data: {
                totalSalesAmount,
                totalReturnsAmount,
                totalSalesProfit,
                totalReturnsProfitReversed,
                grossProfit,
                reconciliationLosses,
                reconciliationGains,
                reconciliationNetImpact,
                totalExpenses,
                netProfit,
                counts: {
                    sales: sales.length,
                    returns: returns.length,
                    expenses: expenses.length,
                    reconciliations: reconciliations.length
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
