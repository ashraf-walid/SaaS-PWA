/**
 * Auto-generated routes list for precaching
 * Generated on: 2026-02-14T19:06:02.428Z
 * Total routes: 35
 * 
 * DO NOT EDIT MANUALLY - Run 'node scripts/generateRoutes.js' to regenerate
 */

export const ROUTES = [
    // Main Dashboard (2)
    "/[locale]/dashboard", 
    "/[locale]/waiting-approval",

    // Customers (5)
    "/[locale]/customers",
    "/[locale]/customers/[id]",
    "/[locale]/customers/add",
    "/[locale]/customers/[id]/edit",
    "/[locale]/dashboard/customers/[id]/payment", // ######################################################################

    // Purchases (5)
    "/[locale]/dashboard/purchases",
    "/[locale]/dashboard/purchases/[id]",
    "/[locale]/dashboard/purchases/new",
    "/[locale]/dashboard/purchases/payment",
    "/[locale]/dashboard/purchases/return",

    // Sales (6)
    "/[locale]/dashboard/sales",
    "/[locale]/dashboard/sales/[id]",
    "/[locale]/dashboard/sales/collection", // ######################################################################
    "/[locale]/dashboard/sales/new",
    "/[locale]/dashboard/sales/return",
    "/[locale]/dashboard/sales/return/[id]",

    // Suppliers (5)
    "/[locale]/suppliers",
    "/[locale]/suppliers/[id]",
    "/[locale]/suppliers/add",
    "/[locale]/suppliers/[id]/edit",
    "/[locale]/dashboard/suppliers/[id]/payment",

    // Items (5)
    "/[locale]/items",
    "/[locale]/items/[id]",
    "/[locale]/items/add",
    "/[locale]/items/import",
    "/[locale]/items/[id]/edit",

    // Locations (2)
    "/[locale]/locations",
    "/[locale]/locations/[id]/inventory",

    // Other (5)
    "/[locale]",
    "/[locale]/expenses",
    "/[locale]/settings",
    "/[locale]/treasury",
    "/[locale]/inventory/transfer",
];
